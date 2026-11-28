import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createFeedback, type FeedbackCue } from './index.ts'

// Fakes stand in only for the browser APIs AudioContext, fetch and navigator.vibrate.

interface ParamEvent {
  kind: 'set' | 'ramp' | 'cancel'
  value: number
  time: number
}

class FakeParam {
  events: ParamEvent[] = []
  // The fake has no clock, so `value` reads as if every ramp had already finished.
  value = 1
  setValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'set', value, time })
    this.value = value
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'ramp', value, time })
    this.value = value
  }
  cancelScheduledValues(time: number) {
    this.events.push({ kind: 'cancel', value: Number.NaN, time })
  }
  lastValue(): number | undefined {
    return this.events.filter((event) => event.kind !== 'cancel').at(-1)?.value
  }
}

class FakeGain {
  gain = new FakeParam()
  target: unknown
  connect(target: unknown) {
    this.target = target
  }
}

class FakeOscillator {
  type = 'sine'
  frequency = new FakeParam()
  target: FakeGain | undefined
  startTime: number | undefined
  stopTime: number | undefined
  connect(target: FakeGain) {
    this.target = target
  }
  start(time: number) {
    this.startTime = time
  }
  stop(time: number) {
    this.stopTime = time
  }
}

class FakeAudioBuffer {
  readonly url: string
  readonly duration: number
  constructor(url: string, duration: number) {
    this.url = url
    this.duration = duration
  }
}

class FakeBufferSource {
  buffer: FakeAudioBuffer | null = null
  loop = false
  loopStart = 0
  loopEnd = 0
  target: FakeGain | undefined
  startTime: number | undefined
  stopTime: number | undefined
  connect(target: FakeGain) {
    this.target = target
  }
  start(time: number) {
    this.startTime = time
  }
  stop(time: number) {
    this.stopTime = time
  }
}

const trackDurations: Readonly<Record<string, number>> = { 'music/menu.mp3': 143, 'music/game.mp3': 109 }
/** Which URL the fake fetch answered each body for, so the fake decoder knows the track. */
const bodyUrls = new WeakMap<ArrayBuffer, string>()

class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  // Per the Web Audio spec a new context is 'suspended' and reaches 'running' only asynchronously.
  static initialState: 'suspended' | 'running' = 'suspended'
  static constructorError: Error | undefined
  static resumeRejects = false
  // Chrome keeps resume() pending without user activation; a touch pointerdown does not count as one.
  static resumeNeverSettles = false
  static decodeRejects = false
  state: 'suspended' | 'running' | 'closed' | 'interrupted' = FakeAudioContext.initialState
  currentTime = 10
  destination = { kind: 'destination' }
  resumeCalls = 0
  gains: FakeGain[] = []
  oscillators: FakeOscillator[] = []
  sources: FakeBufferSource[] = []
  constructor() {
    if (FakeAudioContext.constructorError) throw FakeAudioContext.constructorError
    FakeAudioContext.instances.push(this)
  }
  createGain() {
    const gain = new FakeGain()
    this.gains.push(gain)
    return gain
  }
  createOscillator() {
    const oscillator = new FakeOscillator()
    this.oscillators.push(oscillator)
    return oscillator
  }
  createBufferSource() {
    const source = new FakeBufferSource()
    this.sources.push(source)
    return source
  }
  decodeAudioData(bytes: ArrayBuffer) {
    if (FakeAudioContext.decodeRejects) return Promise.reject(new Error('EncodingError'))
    const url = bodyUrls.get(bytes) ?? ''
    return Promise.resolve(new FakeAudioBuffer(url, trackDurations[url] ?? 1))
  }
  resume() {
    this.resumeCalls += 1
    if (FakeAudioContext.resumeRejects) return Promise.reject(new Error('NotAllowedError'))
    if (FakeAudioContext.resumeNeverSettles) return new Promise<void>(() => undefined)
    return Promise.resolve().then(() => {
      this.state = 'running'
    })
  }
  master(): FakeGain {
    const master = this.gains.find((gain) => gain.target === this.destination)
    assert.ok(master, 'master gain is connected to the destination')
    return master
  }
  /** The music level, created right after the master and also connected to the destination. */
  musicLevel(): FakeGain {
    const levels = this.gains.filter((gain) => gain.target === this.destination)
    assert.equal(levels.length, 2, 'master and music levels feed the destination')
    const music = levels[1]
    assert.ok(music)
    return music
  }
}

/** A fetch the test answers itself, so the order and number of requests can be checked. */
interface FetchCall {
  url: string
  succeed(): void
  fail(status: number): void
  drop(): void
}

let fetchCalls: FetchCall[] = []
const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch')

function installFetch() {
  const fakeFetch = (url: string) =>
    new Promise((resolve, reject) => {
      fetchCalls.push({
        url,
        succeed: () => {
          const body = new ArrayBuffer(8)
          bodyUrls.set(body, url)
          resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(body) })
        },
        fail: (status) => resolve({ ok: false, status, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }),
        drop: () => reject(new TypeError('Failed to fetch')),
      })
    })
  Object.defineProperty(globalThis, 'fetch', { value: fakeFetch, configurable: true, writable: true })
}

let vibrations: number[] = []
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')

function installAudioContext() {
  Object.defineProperty(globalThis, 'AudioContext', { value: FakeAudioContext, configurable: true, writable: true })
}

function installNavigator(withVibrate: boolean) {
  const fakeNavigator = withVibrate
    ? {
        vibrate(this: unknown, pattern: number) {
          assert.equal(this, fakeNavigator, 'vibrate is called as a navigator method')
          vibrations.push(pattern)
          return true
        },
      }
    : {}
  Object.defineProperty(globalThis, 'navigator', { value: fakeNavigator, configurable: true, writable: true })
}

function settle() {
  return new Promise((resolve) => setImmediate(resolve))
}

function onlyContext(): FakeAudioContext {
  assert.equal(FakeAudioContext.instances.length, 1)
  const context = FakeAudioContext.instances[0]
  assert.ok(context)
  return context
}

beforeEach(() => {
  FakeAudioContext.instances = []
  FakeAudioContext.initialState = 'suspended'
  FakeAudioContext.constructorError = undefined
  FakeAudioContext.resumeRejects = false
  FakeAudioContext.resumeNeverSettles = false
  FakeAudioContext.decodeRejects = false
  vibrations = []
  fetchCalls = []
  installFetch()
  installAudioContext()
  installNavigator(true)
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'AudioContext')
  if (originalFetch) Object.defineProperty(globalThis, 'fetch', originalFetch)
  else Reflect.deleteProperty(globalThis, 'fetch')
  if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator)
  else Reflect.deleteProperty(globalThis, 'navigator')
})

const allOn = { sound: true, music: true, vibration: true }
const musicUrls = { menu: 'music/menu.mp3', game: 'music/game.mp3' }

test('creating feedback touches no browser API', () => {
  Reflect.deleteProperty(globalThis, 'AudioContext')
  Reflect.deleteProperty(globalThis, 'navigator')
  assert.doesNotThrow(() => createFeedback(allOn, musicUrls))
})

test('S8.1 before unlock there is no audio context and play makes no sound', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.play('choice')
  feedback.play('postcard')
  assert.equal(FakeAudioContext.instances.length, 0)
})

test('S8.1 unlock creates one context with master volume 0.6', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.master().gain.lastValue(), 0.6)
  feedback.unlock()
  assert.equal(FakeAudioContext.instances.length, 1)
})

test('S8.1 unlock resumes a suspended context on every call until it runs', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.resumeCalls, 1)
  feedback.unlock()
  assert.equal(context.resumeCalls, 2, 'a context that is not running yet is asked again')
  await settle()
  assert.equal(context.state, 'running')
  feedback.unlock()
  assert.equal(context.resumeCalls, 2, 'a running context is not resumed again')
  context.state = 'suspended'
  feedback.unlock()
  assert.equal(context.resumeCalls, 3)
  assert.equal(FakeAudioContext.instances.length, 1)
})

test('S8.1 a resume that never finishes is requested again by the next unlock', async () => {
  FakeAudioContext.resumeNeverSettles = true
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  await settle()
  assert.equal(context.state, 'suspended')
  feedback.unlock()
  assert.equal(context.resumeCalls, 2)
  await settle()
  feedback.unlock()
  assert.equal(context.resumeCalls, 3)
})

test('S8.1 a context that starts running is not resumed', () => {
  FakeAudioContext.initialState = 'running'
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  assert.equal(onlyContext().resumeCalls, 0)
})

test('S8.1 unlock resumes an interrupted context but not a closed one', async () => {
  FakeAudioContext.initialState = 'running'
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  context.state = 'interrupted'
  feedback.unlock()
  assert.equal(context.resumeCalls, 1)
  await settle()
  context.state = 'closed'
  feedback.unlock()
  assert.equal(context.resumeCalls, 1, 'a closed context cannot be resumed')
  assert.equal(FakeAudioContext.instances.length, 1)
})

test('S8.1 S9.2 without Web Audio unlock and play do not throw and vibration still works', () => {
  Reflect.deleteProperty(globalThis, 'AudioContext')
  const feedback = createFeedback(allOn, musicUrls)
  assert.doesNotThrow(() => feedback.unlock())
  assert.doesNotThrow(() => feedback.play('correct'))
  assert.doesNotThrow(() => feedback.setSoundEnabled(false))
  assert.doesNotThrow(() => feedback.muteForAd())
  assert.doesNotThrow(() => feedback.restoreAfterAd())
  feedback.play('postcard')
  assert.deepEqual(vibrations, [25, 35])
})

test('S8.1 a rejected resume leaves no unhandled rejection and the next unlock tries again', async () => {
  const unhandled: unknown[] = []
  const onUnhandled = (reason: unknown) => unhandled.push(reason)
  process.on('unhandledRejection', onUnhandled)
  try {
    FakeAudioContext.resumeRejects = true
    const feedback = createFeedback(allOn, musicUrls)
    feedback.unlock()
    const context = onlyContext()
    await settle()
    assert.deepEqual(unhandled, [])
    assert.equal(context.state, 'suspended')
    feedback.play('choice')
    assert.equal(context.oscillators.length, 0, 'a refused resume plays nothing')

    FakeAudioContext.resumeRejects = false
    feedback.unlock()
    assert.equal(context.resumeCalls, 2)
    await settle()
    assert.equal(context.state, 'running')
  } finally {
    process.off('unhandledRejection', onUnhandled)
  }
})

test('S8.1 S9.2 a context constructor that throws leaves the game without sound and vibration works', () => {
  FakeAudioContext.constructorError = new Error('NotSupportedError')
  const feedback = createFeedback(allOn, musicUrls)
  assert.doesNotThrow(() => feedback.unlock())
  FakeAudioContext.constructorError = undefined
  assert.doesNotThrow(() => feedback.unlock())
  assert.equal(FakeAudioContext.instances.length, 0, 'a failed context is not retried')
  assert.doesNotThrow(() => feedback.play('correct'))
  assert.doesNotThrow(() => feedback.setSoundEnabled(false))
  assert.doesNotThrow(() => feedback.muteForAd())
  assert.doesNotThrow(() => feedback.restoreAfterAd())
  assert.deepEqual(vibrations, [25])
})

test('S8.2 a cue played in the same handler as unlock sounds on a fresh context', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  feedback.play('choice')
  const context = onlyContext()
  assert.equal(context.state, 'suspended', 'the fake context is still starting')
  assert.equal(context.oscillators.length, 1)
})

test('S8.2 a cue played in a later task than unlock on a suspended context makes no sound but vibrates', async () => {
  FakeAudioContext.resumeNeverSettles = true
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  await Promise.resolve()
  feedback.play('correct')
  await settle()
  feedback.play('postcard')
  assert.equal(context.state, 'suspended')
  assert.equal(context.oscillators.length, 0, 'tones from a long pause must not pile up for the resume')
  assert.deepEqual(vibrations, [25, 35])

  feedback.unlock()
  feedback.play('choice')
  assert.equal(context.oscillators.length, 1, 'the next unlock lets a cue in the same handler sound again')
})

test('S8.2 once the context runs, cues are scheduled without unlock', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  await settle()
  assert.equal(context.state, 'running')
  feedback.play('correct')
  await settle()
  feedback.play('choice')
  assert.equal(context.oscillators.length, 3)
})

test('S8.2 a cue played in the same handler as unlock sounds on a context being resumed', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  await settle()
  for (const halted of ['suspended', 'interrupted'] as const) {
    context.state = halted
    feedback.unlock()
    feedback.play('choice')
    assert.equal(context.state, halted, 'the fake context is still resuming')
    await settle()
  }
  assert.equal(context.oscillators.length, 2)
})

test('S8.2 S9.2 a context halted after unlock schedules no tones but still vibrates', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  await settle()
  for (const halted of ['suspended', 'interrupted', 'closed'] as const) {
    context.state = halted
    feedback.play('correct')
    feedback.play('postcard')
  }
  assert.equal(context.oscillators.length, 0)
  assert.deepEqual(vibrations, [25, 35, 25, 35, 25, 35])

  context.state = 'suspended'
  feedback.unlock()
  await settle()
  feedback.play('choice')
  assert.equal(context.oscillators.length, 1, 'tones play again once the context runs')
})

function playedTones(cue: FeedbackCue) {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.play(cue)
  return { context, oscillators: context.oscillators }
}

function assertSilentEnvelope(context: FakeAudioContext, oscillator: FakeOscillator) {
  const envelope = oscillator.target
  assert.ok(envelope, 'oscillator goes through an envelope gain')
  assert.equal(envelope.target, context.master(), 'envelope feeds the master gain')
  const first = envelope.gain.events[0]
  const last = envelope.gain.events.at(-1)
  assert.deepEqual(first, { kind: 'set', value: 0, time: oscillator.startTime })
  assert.deepEqual(last, { kind: 'ramp', value: 0, time: oscillator.stopTime })
  assert.ok(envelope.gain.events.some((event) => event.value > 0), 'envelope rises above zero')
}

function durationOf(oscillator: FakeOscillator): number {
  assert.ok(oscillator.startTime !== undefined && oscillator.stopTime !== undefined)
  return oscillator.stopTime - oscillator.startTime
}

function frequencyOf(oscillator: FakeOscillator): number {
  const frequency = oscillator.frequency.lastValue()
  assert.ok(frequency !== undefined)
  return frequency
}

test('S8.2 choice is one tone of at most 40 ms', () => {
  const { context, oscillators } = playedTones('choice')
  assert.equal(oscillators.length, 1)
  const [click] = oscillators
  assert.ok(click)
  assert.equal(click.startTime, context.currentTime)
  assert.ok(durationOf(click) <= 0.04)
  assertSilentEnvelope(context, click)
})

test('S8.2 correct is two rising tones one after another', () => {
  const { context, oscillators } = playedTones('correct')
  assert.equal(oscillators.length, 2)
  const [low, high] = oscillators
  assert.ok(low && high && low.stopTime !== undefined && high.startTime !== undefined)
  assert.ok(frequencyOf(high) > frequencyOf(low))
  assert.ok(high.startTime >= low.stopTime, 'second tone starts after the first ends')
  for (const tone of oscillators) assertSilentEnvelope(context, tone)
})

test('S8.2 wrong is one low tone', () => {
  const { context, oscillators } = playedTones('wrong')
  assert.equal(oscillators.length, 1)
  const [tone] = oscillators
  assert.ok(tone)
  assert.ok(frequencyOf(tone) < 300)
  assertSilentEnvelope(context, tone)
})

test('S8.2 postcard is three simultaneous tones within 600 ms', () => {
  const { context, oscillators } = playedTones('postcard')
  assert.equal(oscillators.length, 3)
  const frequencies = new Set(oscillators.map(frequencyOf))
  assert.equal(frequencies.size, 3)
  for (const tone of oscillators) {
    assert.equal(tone.startTime, context.currentTime)
    assert.ok(durationOf(tone) <= 0.6)
    assertSilentEnvelope(context, tone)
  }
})

test('S8.3 turning sound off mutes at the current time and stops new tones', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.play('postcard')
  context.currentTime = 10.2
  feedback.setSoundEnabled(false)
  const masterEvents = context.master().gain.events
  assert.deepEqual(masterEvents.slice(-2), [
    { kind: 'cancel', value: Number.NaN, time: 10.2 },
    { kind: 'set', value: 0, time: 10.2 },
  ])
  const before = context.oscillators.length
  feedback.play('choice')
  feedback.play('correct')
  assert.equal(context.oscillators.length, before)

  feedback.setSoundEnabled(true)
  assert.equal(context.master().gain.lastValue(), 0.6)
  feedback.play('choice')
  assert.equal(context.oscillators.length, before + 1)
})

test('S8.3 sound off before unlock starts the context silent', () => {
  const feedback = createFeedback({ sound: false, music: true, vibration: true }, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.master().gain.lastValue(), 0)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 0)
})

test('S8.4 S9.2 an ad mutes at once and play makes no sound or vibration', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  context.currentTime = 12
  feedback.muteForAd()
  assert.deepEqual(context.master().gain.events.at(-1), { kind: 'set', value: 0, time: 12 })
  feedback.play('correct')
  feedback.play('postcard')
  assert.equal(context.oscillators.length, 0)
  assert.deepEqual(vibrations, [])

  feedback.restoreAfterAd()
  assert.equal(context.master().gain.lastValue(), 0.6)
  feedback.play('correct')
  assert.equal(context.oscillators.length, 2)
  assert.deepEqual(vibrations, [25])
})

test('S8.4 restoring after an ad keeps silence when sound is off', () => {
  const feedback = createFeedback({ sound: false, music: true, vibration: true }, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.muteForAd()
  feedback.restoreAfterAd()
  assert.equal(context.master().gain.lastValue(), 0)
})

test('S8.4 turning sound on during an ad takes effect only after restore', () => {
  const feedback = createFeedback({ sound: false, music: true, vibration: true }, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.muteForAd()
  feedback.setSoundEnabled(true)
  assert.equal(context.master().gain.lastValue(), 0)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 0)
  feedback.restoreAfterAd()
  assert.equal(context.master().gain.lastValue(), 0.6)
})

test('S8.4 turning sound off during an ad keeps silence after restore', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.muteForAd()
  feedback.setSoundEnabled(false)
  feedback.restoreAfterAd()
  assert.equal(context.master().gain.lastValue(), 0)
})

test('S9.1 S9.2 correct vibrates 25 ms and postcard 35 ms without sound or unlock', () => {
  const feedback = createFeedback({ sound: false, music: true, vibration: true }, musicUrls)
  feedback.play('choice')
  feedback.play('correct')
  feedback.play('wrong')
  feedback.play('postcard')
  assert.deepEqual(vibrations, [25, 35])
  assert.equal(FakeAudioContext.instances.length, 0)
})

test('S9.3 vibration off means no vibrate call', () => {
  const feedback = createFeedback({ sound: true, music: true, vibration: false }, musicUrls)
  feedback.play('correct')
  feedback.setVibrationEnabled(true)
  feedback.play('postcard')
  feedback.setVibrationEnabled(false)
  feedback.play('correct')
  assert.deepEqual(vibrations, [35])
})

test('S9.3 without navigator.vibrate nothing throws', () => {
  installNavigator(false)
  const feedback = createFeedback(allOn, musicUrls)
  assert.doesNotThrow(() => feedback.play('correct'))
  Reflect.deleteProperty(globalThis, 'navigator')
  assert.doesNotThrow(() => feedback.play('postcard'))
})

test('S8.5 S9.2 portal mute silences at once, stops new tones and keeps vibration', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  context.currentTime = 11
  feedback.setPortalMuted(true)
  assert.deepEqual(context.master().gain.events.slice(-2), [
    { kind: 'cancel', value: Number.NaN, time: 11 },
    { kind: 'set', value: 0, time: 11 },
  ])
  feedback.play('correct')
  feedback.play('postcard')
  assert.equal(context.oscillators.length, 0)
  assert.deepEqual(vibrations, [25, 35])

  feedback.setVibrationEnabled(false)
  feedback.play('correct')
  assert.deepEqual(vibrations, [25, 35], 'vibration still follows its own setting')
})

for (const sound of [true, false]) {
  test(`S8.5 lifting the portal mute restores ${sound ? '0.6' : 'silence'} with sound ${sound ? 'on' : 'off'}`, () => {
    const feedback = createFeedback({ sound, music: true, vibration: true }, musicUrls)
    feedback.unlock()
    const context = onlyContext()
    feedback.setPortalMuted(true)
    feedback.setPortalMuted(false)
    assert.equal(context.master().gain.lastValue(), sound ? 0.6 : 0)
    feedback.play('choice')
    assert.equal(context.oscillators.length, sound ? 1 : 0)
  })
}

test('S8.5 turning sound on during the portal mute keeps silence until the mute is lifted', () => {
  const feedback = createFeedback({ sound: false, music: true, vibration: true }, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.setPortalMuted(true)
  feedback.setSoundEnabled(true)
  assert.equal(context.master().gain.lastValue(), 0)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 0)

  feedback.setPortalMuted(false)
  assert.equal(context.master().gain.lastValue(), 0.6)
})

test('S8.5 turning sound off during the portal mute keeps silence after it is lifted', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.setPortalMuted(true)
  feedback.setSoundEnabled(false)
  feedback.setPortalMuted(false)
  assert.equal(context.master().gain.lastValue(), 0)
})

test('S8.5 restoring after an ad keeps the portal mute, lifting it then restores the level', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.setPortalMuted(true)
  feedback.muteForAd()
  feedback.restoreAfterAd()
  assert.equal(context.master().gain.lastValue(), 0)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 0)

  feedback.setPortalMuted(false)
  assert.equal(context.master().gain.lastValue(), 0.6)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 1)
})

test('S8.5 lifting the portal mute during an ad takes effect only after restore', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  const context = onlyContext()
  feedback.setPortalMuted(true)
  feedback.muteForAd()
  feedback.setPortalMuted(false)
  assert.equal(context.master().gain.lastValue(), 0)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 0)
  assert.deepEqual(vibrations, [])

  feedback.restoreAfterAd()
  assert.equal(context.master().gain.lastValue(), 0.6)
})

test('S8.5 a portal mute set before unlock starts the new context silent', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setPortalMuted(true)
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.master().gain.lastValue(), 0)
  feedback.play('choice')
  assert.equal(context.oscillators.length, 0)

  feedback.setPortalMuted(false)
  assert.equal(context.master().gain.lastValue(), 0.6)
})

test('S8.5 without Web Audio the portal mute does not throw', () => {
  Reflect.deleteProperty(globalThis, 'AudioContext')
  const feedback = createFeedback(allOn, musicUrls)
  feedback.unlock()
  assert.doesNotThrow(() => feedback.setPortalMuted(true))
  feedback.play('correct')
  assert.deepEqual(vibrations, [25])
})

const MENU_URL = musicUrls.menu
const GAME_URL = musicUrls.game

/** Answers the oldest open request and lets the download and the decode finish. */
async function answerFetch(answer: (call: FetchCall) => void = (call) => call.succeed()) {
  const call = fetchCalls.find((each) => !answered.has(each))
  assert.ok(call, 'a music request is open')
  answered.add(call)
  answer(call)
  await settle()
  return call
}
const answered = new WeakSet<FetchCall>()

function musicSourcesOf(context: FakeAudioContext, url: string) {
  return context.sources.filter((source) => source.buffer?.url === url)
}

function crossfadeOf(source: FakeBufferSource): FakeGain {
  const crossfade = source.target
  assert.ok(crossfade, 'a music source goes through its crossfade gain')
  return crossfade
}

/** Unlocks with the menu track on screen and loads both tracks. */
async function playingMenu(settings = allOn) {
  const feedback = createFeedback(settings, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  const context = onlyContext()
  await answerFetch()
  await answerFetch()
  return { feedback, context }
}

test('M1 before unlock nothing is downloaded, even with a track chosen or music switched on', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.setMusicEnabled(true)
  feedback.setPageHidden(false)
  await settle()
  assert.deepEqual(fetchCalls, [])
  assert.equal(FakeAudioContext.instances.length, 0)
})

test('M1 unlock downloads the track of the current screen first and the other one only after it', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('game')
  feedback.unlock()
  feedback.unlock()
  assert.deepEqual(fetchCalls.map((call) => call.url), [GAME_URL], 'one request at a time, the current track first')
  await answerFetch()
  assert.deepEqual(fetchCalls.map((call) => call.url), [GAME_URL, MENU_URL])
  await answerFetch()
  feedback.unlock()
  await settle()
  assert.equal(fetchCalls.length, 2, 'a loaded track is not downloaded again')
})

test('M1 the track chosen while the first download runs is downloaded next', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  feedback.setMusicTrack('game')
  await answerFetch()
  assert.deepEqual(fetchCalls.map((call) => call.url), [MENU_URL, GAME_URL])
})

test('M2 the decoded track loops whole through its own level, apart from the cue master', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.musicLevel().gain.lastValue(), 0.25)
  const musicVolume = context.musicLevel().gain.lastValue()
  const cueVolume = context.master().gain.lastValue()
  assert.ok(musicVolume !== undefined && cueVolume !== undefined && musicVolume <= cueVolume / 2, 'music is at most half the cue volume')
  await answerFetch()
  const [menu] = context.sources
  assert.equal(context.sources.length, 1)
  assert.ok(menu)
  assert.equal(menu.buffer?.url, MENU_URL)
  assert.equal(menu.loop, true)
  assert.equal(menu.loopStart, 0)
  assert.equal(menu.loopEnd, 143)
  assert.equal(menu.startTime, context.currentTime)
  assert.equal(menu.stopTime, undefined)
  const crossfade = crossfadeOf(menu)
  assert.equal(crossfade.target, context.musicLevel())
  assert.deepEqual(crossfade.gain.events, [
    { kind: 'set', value: 0, time: 10 },
    { kind: 'ramp', value: 1, time: 11 },
  ])
  assert.equal(context.oscillators.length, 0, 'music uses no oscillator')
})

test('M3 a new track crossfades in about a second and the same track plays on without a restart', async () => {
  const { feedback, context } = await playingMenu()
  const [menu] = context.sources
  assert.ok(menu)
  context.currentTime = 20
  feedback.setMusicTrack('menu')
  assert.equal(context.sources.length, 1, 'the same track is not restarted')

  feedback.setMusicTrack('game')
  const [game] = musicSourcesOf(context, GAME_URL)
  assert.ok(game)
  assert.equal(context.sources.length, 2)
  assert.equal(game.loopEnd, 109)
  assert.equal(game.startTime, 20)
  assert.deepEqual(crossfadeOf(game).gain.events, [
    { kind: 'set', value: 0, time: 20 },
    { kind: 'ramp', value: 1, time: 21 },
  ])
  assert.deepEqual(crossfadeOf(menu).gain.events.slice(-3), [
    { kind: 'cancel', value: Number.NaN, time: 20 },
    { kind: 'set', value: 1, time: 20 },
    { kind: 'ramp', value: 0, time: 21 },
  ])
  assert.equal(menu.stopTime, 21)

  feedback.setMusicTrack('game')
  context.currentTime = 30
  feedback.setMusicTrack('menu')
  assert.equal(context.sources.length, 3, 'going back starts the menu track again')
  assert.equal(game.stopTime, 31)
  assert.equal(context.sources.at(-1)?.buffer?.url, MENU_URL)
})

test('M3 leaving for a track that is still loading fades the old one out and starts the new one once loaded', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  const context = onlyContext()
  await answerFetch()
  const [menu] = context.sources
  assert.ok(menu)
  context.currentTime = 15
  feedback.setMusicTrack('game')
  assert.equal(menu.stopTime, 16, 'the menu track does not play on over the game')
  assert.equal(context.sources.length, 1)
  await answerFetch()
  const [game] = musicSourcesOf(context, GAME_URL)
  assert.equal(game?.startTime, 15)
})

test('M4 music and sound switch independently and the music level ramps instead of jumping', async () => {
  const { feedback, context } = await playingMenu()
  context.currentTime = 40
  feedback.setSoundEnabled(false)
  assert.equal(context.master().gain.lastValue(), 0)
  assert.equal(context.musicLevel().gain.lastValue(), 0.25, 'sound off keeps the music')

  feedback.setSoundEnabled(true)
  feedback.setMusicEnabled(false)
  assert.equal(context.master().gain.lastValue(), 0.6, 'music off keeps the sound')
  assert.deepEqual(context.musicLevel().gain.events.slice(-3), [
    { kind: 'cancel', value: Number.NaN, time: 40 },
    { kind: 'set', value: 0.25, time: 40 },
    { kind: 'ramp', value: 0, time: 40.2 },
  ])
  feedback.play('choice')
  assert.equal(context.oscillators.length, 1)

  feedback.setMusicEnabled(true)
  assert.deepEqual(context.musicLevel().gain.events.slice(-2), [
    { kind: 'set', value: 0, time: 40 },
    { kind: 'ramp', value: 0.25, time: 40.2 },
  ])
  assert.equal(context.sources.length, 1, 'the track plays on under the level')
})

test('M4 music saved off downloads nothing until it is switched on', async () => {
  const feedback = createFeedback({ sound: true, music: false, vibration: true }, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.musicLevel().gain.lastValue(), 0)
  feedback.unlock()
  await settle()
  assert.equal(fetchCalls.length, 0)

  feedback.setMusicEnabled(true)
  assert.deepEqual(fetchCalls.map((call) => call.url), [MENU_URL])
  assert.equal(context.musicLevel().gain.lastValue(), 0.25)
  await answerFetch()
  assert.equal(musicSourcesOf(context, MENU_URL).length, 1)
})

test('M5 an ad silences the music and restore brings it back', async () => {
  const { feedback, context } = await playingMenu()
  feedback.muteForAd()
  assert.equal(context.musicLevel().gain.lastValue(), 0)
  feedback.setMusicEnabled(true)
  assert.equal(context.musicLevel().gain.lastValue(), 0, 'switching music on during the ad waits for restore')
  feedback.restoreAfterAd()
  assert.equal(context.musicLevel().gain.lastValue(), 0.25)
})

test('M5 the portal mute silences the music without changing the music setting', async () => {
  const { feedback, context } = await playingMenu()
  feedback.setPortalMuted(true)
  assert.equal(context.musicLevel().gain.lastValue(), 0)
  feedback.restoreAfterAd()
  assert.equal(context.musicLevel().gain.lastValue(), 0, 'an ad restore keeps the portal mute')
  feedback.setPortalMuted(false)
  assert.equal(context.musicLevel().gain.lastValue(), 0.25, 'the saved music setting returns')

  feedback.setMusicEnabled(false)
  feedback.setPortalMuted(true)
  feedback.setPortalMuted(false)
  assert.equal(context.musicLevel().gain.lastValue(), 0, 'lifting the portal mute keeps music off')
})

test('M5 a portal mute or hidden page set before unlock starts the music level silent', () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setPortalMuted(true)
  feedback.unlock()
  assert.equal(onlyContext().musicLevel().gain.lastValue(), 0)

  FakeAudioContext.instances = []
  const hidden = createFeedback(allOn, musicUrls)
  hidden.setPageHidden(true)
  hidden.unlock()
  assert.equal(onlyContext().musicLevel().gain.lastValue(), 0)
})

test('M5 a hidden page silences the music and it plays on once the page is visible', async () => {
  const { feedback, context } = await playingMenu()
  feedback.setPageHidden(true)
  assert.equal(context.musicLevel().gain.lastValue(), 0)
  assert.equal(context.master().gain.lastValue(), 0.6, 'the hidden page leaves the cue master alone')
  feedback.setPageHidden(false)
  assert.equal(context.musicLevel().gain.lastValue(), 0.25)
  assert.equal(context.sources.length, 1, 'the track continues, not restarts')
  assert.equal(context.sources[0]?.stopTime, undefined)
})

for (const [failure, answer] of [
  ['a 404', (call: FetchCall) => call.fail(404)],
  ['a network error', (call: FetchCall) => call.drop()],
  ['a decode error', (call: FetchCall) => {
    FakeAudioContext.decodeRejects = true
    call.succeed()
  }],
] as const) {
  test(`M6 after ${failure} the game goes on without music and tries again only on the next input`, async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => unhandled.push(reason)
    process.on('unhandledRejection', onUnhandled)
    try {
      const feedback = createFeedback(allOn, musicUrls)
      feedback.setMusicTrack('menu')
      feedback.unlock()
      const context = onlyContext()
      await answerFetch(answer)
      await settle()
      assert.deepEqual(unhandled, [])
      assert.equal(context.sources.length, 0)
      assert.equal(fetchCalls.length, 1, 'no retry and no second track without an input')
      feedback.setMusicTrack('game')
      feedback.setMusicEnabled(true)
      await settle()
      assert.equal(fetchCalls.length, 1)
      feedback.play('choice')
      assert.equal(context.oscillators.length, 1, 'cues still sound')

      FakeAudioContext.decodeRejects = false
      feedback.unlock()
      feedback.unlock()
      assert.deepEqual(fetchCalls.map((call) => call.url), [MENU_URL, GAME_URL], 'the next input tries once, the current track first')
      await answerFetch()
      assert.equal(musicSourcesOf(context, GAME_URL).length, 1)
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })
}

test('M6 without Web Audio the music calls do not throw and nothing is downloaded', async () => {
  Reflect.deleteProperty(globalThis, 'AudioContext')
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  assert.doesNotThrow(() => feedback.setMusicTrack('game'))
  assert.doesNotThrow(() => feedback.setMusicEnabled(false))
  assert.doesNotThrow(() => feedback.setPageHidden(true))
  await settle()
  assert.deepEqual(fetchCalls, [])
})
