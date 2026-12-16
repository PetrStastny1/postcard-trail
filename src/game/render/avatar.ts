import { travellers, type TravellerId } from '../logic/travellers.ts'
import { element } from '../../ui/element.ts'

/**
 * The player's traveller in the round gold medal of the bar. At rest it shows a still poster; a reaction plays a short
 * video clip that starts and ends in the same neutral pose, so the poster takes over again without a jump.
 */
export type AvatarReaction = 'idle' | 'correct' | 'wrong' | 'lastSeconds' | 'reward' | 'gameEnd'

/** The characters that have their clips; the choice of avatar lists these. */
export const avatarCharacters = travellers
export type AvatarCharacter = TravellerId

export interface AvatarClip {
  /** The file name in `public/avatars/<character>/clips/`, without its extension (`.webm` and `.mp4` are served). */
  name: string
  /** The facepalm lands at this time of the clip; its slap sounds through the game's feedback. */
  slapAtMs?: number
}

const clips: Record<Exclude<AvatarReaction, 'idle'>, AvatarClip> = {
  correct: { name: 'correct' },
  wrong: { name: 'facepalm', slapAtMs: 700 },
  reward: { name: 'reward' },
  lastSeconds: { name: 'last' },
  gameEnd: { name: 'hat' },
}

/** The clip of a reaction, `null` for rest, which shows the poster. */
export function clipFor(reaction: AvatarReaction): AvatarClip | null {
  return reaction === 'idle' ? null : clips[reaction]
}

export interface AvatarOptions {
  /** The impact of the facepalm, through the game's sound, so the settings and the portal mute it. */
  playSlap(): void
  /** Less motion is asked for: the avatar keeps its poster and plays no clip. */
  reducedMotion(): boolean
}

export interface Avatar {
  element: HTMLElement
  /** Plays the clip of the reaction from its start; a new reaction cuts the one before. */
  react(reaction: AvatarReaction): void
  /** Another traveller takes the medal at rest; a clip of the one before stops. */
  setCharacter(character: AvatarCharacter): void
}

function clipFolder(character: AvatarCharacter): string {
  return `${import.meta.env.BASE_URL}avatars/${character}/clips/`
}

/** The face of `character` at rest, also shown in the choice of avatar. */
export function avatarPoster(character: AvatarCharacter): string {
  return `${clipFolder(character)}poster.webp`
}

/** The clips a reaction in a game can play; the hat already played on the title. */
const gameClips = (['correct', 'wrong', 'reward', 'lastSeconds'] as const).map((reaction) => clips[reaction].name)

/**
 * Fetches the game clips of the chosen traveller ahead at low priority, in the one format this browser plays, so the
 * first reaction does not wait for its download. Only the chosen traveller: the others load when they are chosen.
 */
export function prefetchClips(character: AvatarCharacter): void {
  const extension = document.createElement('video').canPlayType('video/webm') === '' ? 'mp4' : 'webm'
  for (const name of gameClips) {
    const href = `${clipFolder(character)}${name}.${extension}`
    if (document.head.querySelector(`link[rel="prefetch"][href="${href}"]`)) continue
    document.head.append(element('link', { rel: 'prefetch', href, as: 'video', 'data-avatar-clip': character }))
  }
}

export function createAvatar({ playSlap, reducedMotion }: AvatarOptions, initial: AvatarCharacter = 'fotografka'): Avatar {
  let character = initial
  const poster = element('img', { class: 'avatar-poster', src: avatarPoster(character), alt: '', draggable: 'false' })
  const video = element('video', { class: 'avatar-clip-video', muted: true, playsinline: true, preload: 'auto', disablepictureinpicture: true })
  // The attribute alone does not mute a video made by script.
  video.muted = true
  const pencil = element('span', { class: 'avatar-pencil' })
  pencil.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>'
  const holder = element(
    'div',
    { class: 'avatar', 'aria-hidden': 'true', 'data-character': character, 'data-clip': 'none' },
    element('div', { class: 'avatar-medal' }, element('div', { class: 'avatar-clip' }, poster, video)),
    pencil,
  )

  let slap: ReturnType<typeof setTimeout> | undefined
  let played = 0
  const rest = () => {
    clearTimeout(slap)
    video.pause()
    holder.dataset.clip = 'none'
  }
  video.addEventListener('ended', rest)

  return {
    element: holder,
    react(reaction) {
      const clip = clipFor(reaction)
      rest()
      if (clip === null || reducedMotion()) return
      const folder = clipFolder(character)
      video.replaceChildren(
        element('source', { src: `${folder}${clip.name}.webm`, type: 'video/webm' }),
        element('source', { src: `${folder}${clip.name}.mp4`, type: 'video/mp4' }),
      )
      video.load()
      holder.dataset.clip = clip.name
      const turn = ++played
      // A browser that refuses to play keeps the poster; the reaction is a picture, nothing depends on it. A play cut
      // by the next reaction is refused too, and that one keeps playing.
      video.play().catch(() => {
        if (turn === played) rest()
      })
      if (clip.slapAtMs !== undefined) slap = setTimeout(playSlap, clip.slapAtMs)
    },
    setCharacter(next) {
      if (next === character) return
      character = next
      rest()
      video.removeAttribute('src')
      video.replaceChildren()
      holder.dataset.character = next
      poster.src = avatarPoster(next)
    },
  }
}
