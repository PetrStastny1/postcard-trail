export type FeedbackCue = 'choice' | 'correct' | 'wrong' | 'postcard'

/** `menu` plays on the title, map, collection, daily overview and summaries, `game` on the game screen. */
export type MusicTrack = 'menu' | 'game'

export interface FeedbackSettings {
  sound: boolean
  music: boolean
  vibration: boolean
}

export interface Feedback {
  /**
   * Call at the start of the handler of every activating player input (`click`, `keydown`), not only the first
   * and not from `pointerdown`: browsers allow audio to start only on an activating input, and a resume that was
   * refused, never finished, or was cut by an iOS interruption is retried only on the next call. Creates the audio
   * context if there is none and asks a halted one to resume; a cue played in the same listener before its first
   * `await` still sounds. Starts loading the music: the track of the current screen first, then the other one.
   */
  unlock(): void
  play(cue: FeedbackCue): void
  setSoundEnabled(enabled: boolean): void
  setMusicEnabled(enabled: boolean): void
  setVibrationEnabled(enabled: boolean): void
  /**
   * The track of the screen now shown. A different track crossfades in once it is loaded; the same track plays on
   * without a restart. Before `unlock()` it is only remembered.
   */
  setMusicTrack(track: MusicTrack): void
  /**
   * Downloads this track before any other, e.g. while the route of the game screen loads, without changing what plays.
   * Holds until the next `setMusicTrack`.
   */
  prefetchMusicTrack(track: MusicTrack): void
  /** `document.visibilityState === 'hidden'`; a hidden page has no music. */
  setPageHidden(hidden: boolean): void
  /** Call from `RewardedAdRequest.onStart`. */
  muteForAd(): void
  /** Call when the attempt has a result (or is abandoned). */
  restoreAfterAd(): void
  /** Portal mute (`PlatformAdapter.portalAudioMuted()`); call after `init()` and from `onPortalAudioMutedChange`. */
  setPortalMuted(muted: boolean): void
}

interface Tone {
  frequencyHz: number
  startSeconds: number
  durationSeconds: number
  peakGain: number
  waveform: OscillatorType
}

const MASTER_VOLUME = 0.6
// Music sits well under the cues so a choice or a verdict is always heard over it.
const MUSIC_VOLUME = 0.25
const MUSIC_CROSSFADE_SECONDS = 1
// Muting, unmuting and the music switch ramp the level instead of jumping, which would click.
const MUSIC_LEVEL_FADE_SECONDS = 0.2
// The release waits a little past the fade, so a running context has played the fade to silence first.
const MUSIC_RELEASE_MARGIN_MS = 100

// Short linear attack so every tone starts and ends at zero gain without a click.
const ATTACK_SECONDS = 0.004

const C5_HZ = 523.25
const E5_HZ = 659.25
const G5_HZ = 783.99

const CHOICE_CLICK: Tone = { frequencyHz: 660, startSeconds: 0, durationSeconds: 0.03, peakGain: 0.25, waveform: 'triangle' }
const CORRECT_LOW: Tone = { frequencyHz: C5_HZ, startSeconds: 0, durationSeconds: 0.09, peakGain: 0.3, waveform: 'sine' }
const CORRECT_HIGH: Tone = {
  frequencyHz: G5_HZ,
  startSeconds: CORRECT_LOW.startSeconds + CORRECT_LOW.durationSeconds,
  durationSeconds: 0.14,
  peakGain: 0.3,
  waveform: 'sine',
}
const WRONG_LOW: Tone = { frequencyHz: 196, startSeconds: 0, durationSeconds: 0.22, peakGain: 0.3, waveform: 'triangle' }
const POSTCARD_CHORD_SECONDS = 0.5
// Three voices sum below 1 so the chord does not clip at full master volume.
const POSTCARD_VOICE_GAIN = 0.18

const CUE_TONES: Readonly<Record<FeedbackCue, readonly Tone[]>> = {
  choice: [CHOICE_CLICK],
  correct: [CORRECT_LOW, CORRECT_HIGH],
  wrong: [WRONG_LOW],
  postcard: [C5_HZ, E5_HZ, G5_HZ].map((frequencyHz) => ({
    frequencyHz,
    startSeconds: 0,
    durationSeconds: POSTCARD_CHORD_SECONDS,
    peakGain: POSTCARD_VOICE_GAIN,
    waveform: 'sine' as const,
  })),
}

const CUE_VIBRATION_MS: Readonly<Partial<Record<FeedbackCue, number>>> = {
  correct: 25,
  postcard: 35,
}

interface PlayingMusic {
  track: MusicTrack
  source: AudioBufferSourceNode
  crossfade: GainNode
  releaseTimer: ReturnType<typeof setTimeout> | undefined
}

/** `musicUrls` are fetched only after `unlock()`, so the music is never part of the start payload. */
export function createFeedback(settings: FeedbackSettings, musicUrls: Readonly<Record<MusicTrack, string>>): Feedback {
  let soundEnabled = settings.sound
  let musicEnabled = settings.music
  let vibrationEnabled = settings.vibration
  let mutedForAd = false
  // Kept apart from `soundEnabled` and `musicEnabled` so the player's saved settings return once the portal lifts its mute.
  let portalMuted = false
  let pageHidden = false
  let audio: { context: AudioContext; master: GainNode; music: GainNode } | undefined
  let musicTrack: MusicTrack | undefined
  let prefetchTrack: MusicTrack | undefined
  let playingMusic: PlayingMusic | undefined
  let fadingMusic: PlayingMusic | undefined
  // Set while `unlock()` waits for the input handler to choose the track of the next screen.
  let musicUpdateScheduled = false
  // Compressed MP3 bytes (about 2 MB a track) stay, so a change of track never waits for the network; decoded audio
  // (about 50 MB a track) is held only for the track that plays.
  const compressedMusic: Partial<Record<MusicTrack, ArrayBuffer>> = {}
  // One download at a time, so the second track never competes with the first.
  let download: { track: MusicTrack; controller: AbortController } | undefined
  let decodingTrack: MusicTrack | undefined
  // A failed track is tried again only on the next player input, so a missing file or no network is not hammered.
  let musicLoadFailed = false
  let audioUnavailable = false
  // A new or resumed context reaches 'running' only asynchronously; a cue played in the same input handler must still sound.
  // The flag is cleared in a microtask, i.e. when the current listener returns or awaits, so a resume that never finishes
  // cannot keep scheduling tones.
  let resumeRequestedInThisTask = false

  function masterLevel(): number {
    return soundEnabled && !mutedForAd && !portalMuted ? MASTER_VOLUME : 0
  }

  function applyMasterLevel(): void {
    if (!audio) return
    const now = audio.context.currentTime
    audio.master.gain.cancelScheduledValues(now)
    audio.master.gain.setValueAtTime(masterLevel(), now)
  }

  function musicLevel(): number {
    return musicEnabled && !mutedForAd && !portalMuted && !pageHidden ? MUSIC_VOLUME : 0
  }

  function applyMusicLevel(): void {
    if (!audio) return
    const now = audio.context.currentTime
    const level = audio.music.gain
    level.cancelScheduledValues(now)
    level.setValueAtTime(level.value, now)
    level.linearRampToValueAtTime(musicLevel(), now + MUSIC_LEVEL_FADE_SECONDS)
  }

  function otherTrack(track: MusicTrack): MusicTrack {
    return track === 'menu' ? 'game' : 'menu'
  }

  function wantedTrack(): MusicTrack | undefined {
    return musicEnabled ? musicTrack : undefined
  }

  /**
   * Downloads the compressed files, one at a time and the current track first. A download of the other track is
   * aborted when the current one is still missing, so the player never waits for a track that does not play.
   */
  function loadMusic(): void {
    if (!audio || !musicEnabled || musicLoadFailed) return
    const current = prefetchTrack ?? musicTrack ?? 'menu'
    if (download) {
      if (download.track === current || compressedMusic[current]) return
      download.controller.abort()
      download = undefined
    }
    const track = [current, otherTrack(current)].find((candidate) => !compressedMusic[candidate])
    if (!track) return
    const controller = new AbortController()
    download = { track, controller }
    fetch(musicUrls[track], { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`${musicUrls[track]} answered ${response.status}`)
        return response.arrayBuffer()
      })
      .then(
        (bytes) => {
          if (download?.controller !== controller) return
          download = undefined
          compressedMusic[track] = bytes
          updateMusic()
        },
        () => {
          // A download this feedback aborted itself is no failure.
          if (download?.controller !== controller) return
          // Music is optional: a failed download leaves the game playing without it.
          download = undefined
          musicLoadFailed = true
        },
      )
  }

  /**
   * Decodes one track at a time from a copy of its compressed bytes (`decodeAudioData` detaches the buffer it gets).
   * A track still fading out is let go first, so the playing track and the decoding one are the only two alive.
   */
  function decodeMusic(track: MusicTrack, bytes: ArrayBuffer): void {
    if (!audio) return
    if (fadingMusic) releaseMusic(fadingMusic)
    decodingTrack = track
    audio.context.decodeAudioData(bytes.slice(0)).then(
      (buffer) => {
        decodingTrack = undefined
        // A track the player has left again while it decoded is dropped; the current state decides what comes next.
        if (wantedTrack() === track && playingMusic?.track !== track) crossfadeTo(track, buffer)
        else updateMusic()
      },
      () => {
        // Bytes that do not decode are downloaded again on the next player input; the track left behind falls silent.
        decodingTrack = undefined
        delete compressedMusic[track]
        musicLoadFailed = true
        updateMusic()
      },
    )
  }

  /**
   * Brings the playing track in line with the wanted one. The playing track goes on unchanged until the new one is
   * decoded and then crossfades with it; it falls silent at once only when nothing will replace it soon: music off, or
   * a new track that has not downloaded yet.
   */
  function updateMusic(): void {
    if (!audio) return
    const wanted = wantedTrack()
    if (!musicEnabled) {
      download?.controller.abort()
      download = undefined
    }
    if (playingMusic?.track === wanted) return loadMusic()
    const bytes = wanted && compressedMusic[wanted]
    if (playingMusic && !bytes) {
      retireMusic(playingMusic)
      playingMusic = undefined
    }
    if (wanted && bytes && !decodingTrack) decodeMusic(wanted, bytes)
    loadMusic()
  }

  /**
   * Fades the track out over a second and then releases it. The release runs on a timer rather than on `ended`,
   * because a suspended context never ends a source and would otherwise keep every left track decoded. A track still
   * fading from an earlier change is released at once.
   */
  function retireMusic(retiring: PlayingMusic): void {
    if (!audio) return
    if (fadingMusic) releaseMusic(fadingMusic)
    const now = audio.context.currentTime
    const gain = retiring.crossfade.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(gain.value, now)
    gain.linearRampToValueAtTime(0, now + MUSIC_CROSSFADE_SECONDS)
    retiring.source.stop(now + MUSIC_CROSSFADE_SECONDS)
    retiring.releaseTimer = setTimeout(() => releaseMusic(retiring), MUSIC_CROSSFADE_SECONDS * 1000 + MUSIC_RELEASE_MARGIN_MS)
    fadingMusic = retiring
  }

  /** Stopped, disconnected and without its buffer, so the decoded audio can be freed. */
  function releaseMusic(released: PlayingMusic): void {
    clearTimeout(released.releaseTimer)
    released.source.stop()
    released.source.disconnect()
    released.crossfade.disconnect()
    released.source.buffer = null
    if (fadingMusic === released) fadingMusic = undefined
  }

  function crossfadeTo(track: MusicTrack, buffer: AudioBuffer): void {
    if (!audio) return
    const { context, music } = audio
    if (playingMusic) retireMusic(playingMusic)
    const now = context.currentTime
    // The whole buffer loops: the v2 files are cut so their end flows into their start.
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = 0
    source.loopEnd = buffer.duration
    const crossfade = context.createGain()
    crossfade.gain.setValueAtTime(0, now)
    crossfade.gain.linearRampToValueAtTime(1, now + MUSIC_CROSSFADE_SECONDS)
    source.connect(crossfade)
    crossfade.connect(music)
    source.start(now)
    playingMusic = { track, source, crossfade, releaseTimer: undefined }
  }

  function playTone(context: AudioContext, master: GainNode, tone: Tone): void {
    const start = context.currentTime + tone.startSeconds
    const end = start + tone.durationSeconds
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(tone.peakGain, start + ATTACK_SECONDS)
    envelope.gain.linearRampToValueAtTime(0, end)
    envelope.connect(master)

    const oscillator = context.createOscillator()
    oscillator.type = tone.waveform
    oscillator.frequency.setValueAtTime(tone.frequencyHz, start)
    oscillator.connect(envelope)
    oscillator.start(start)
    oscillator.stop(end)
  }

  // iOS Safari reports 'interrupted' after a call or Siri, so anything short of running is resumed.
  function resumeIfHalted(context: AudioContext): void {
    if (context.state === 'running' || context.state === 'closed') return
    // A rejected resume only means the browser does not allow sound yet; the next player input tries again.
    context.resume().catch(() => undefined)
    if (resumeRequestedInThisTask) return
    resumeRequestedInThisTask = true
    queueMicrotask(() => {
      resumeRequestedInThisTask = false
    })
  }

  /**
   * `unlock()` runs in a capturing listener, before the handler of the same input shows the next screen and chooses
   * its track. Listeners of a real input each end in a microtask checkpoint, so only a new task comes after them;
   * the first download is then the track of the screen the input leads to.
   */
  function scheduleMusicUpdate(): void {
    if (musicUpdateScheduled) return
    musicUpdateScheduled = true
    setTimeout(() => {
      musicUpdateScheduled = false
      updateMusic()
    }, 0)
  }

  function vibrate(durationMs: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
    navigator.vibrate(durationMs)
  }

  return {
    unlock() {
      musicLoadFailed = false
      if (audio) {
        resumeIfHalted(audio.context)
        scheduleMusicUpdate()
        return
      }
      if (audioUnavailable || typeof AudioContext === 'undefined') return
      let context: AudioContext
      try {
        context = new AudioContext()
      } catch {
        // The API can exist and still refuse a context (NotSupportedError); the game then runs without sound.
        audioUnavailable = true
        return
      }
      const master = context.createGain()
      master.connect(context.destination)
      // Music has its own level beside the cues' master, so the two switches stay independent.
      const music = context.createGain()
      music.gain.setValueAtTime(musicLevel(), context.currentTime)
      music.connect(context.destination)
      audio = { context, master, music }
      applyMasterLevel()
      resumeIfHalted(context)
      scheduleMusicUpdate()
    },

    play(cue) {
      if (mutedForAd) return
      const vibrationMs = CUE_VIBRATION_MS[cue]
      if (vibrationEnabled && vibrationMs !== undefined) vibrate(vibrationMs)
      // A halted context keeps its clock still, so tones scheduled during a long pause would all sound at once on resume.
      if (!audio || !soundEnabled || portalMuted || (audio.context.state !== 'running' && !resumeRequestedInThisTask)) return
      for (const tone of CUE_TONES[cue]) playTone(audio.context, audio.master, tone)
    },

    setSoundEnabled(enabled) {
      soundEnabled = enabled
      applyMasterLevel()
    },

    setMusicEnabled(enabled) {
      musicEnabled = enabled
      applyMusicLevel()
      updateMusic()
    },

    setVibrationEnabled(enabled) {
      vibrationEnabled = enabled
    },

    setMusicTrack(track) {
      musicTrack = track
      prefetchTrack = undefined
      updateMusic()
    },

    prefetchMusicTrack(track) {
      prefetchTrack = track
      loadMusic()
    },

    setPageHidden(hidden) {
      pageHidden = hidden
      applyMusicLevel()
    },

    muteForAd() {
      mutedForAd = true
      applyMasterLevel()
      applyMusicLevel()
    },

    restoreAfterAd() {
      mutedForAd = false
      applyMasterLevel()
      applyMusicLevel()
    },

    setPortalMuted(muted) {
      portalMuted = muted
      applyMasterLevel()
      applyMusicLevel()
    },
  }
}
