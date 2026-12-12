import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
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
  disconnect() {
    this.target = undefined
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
  #buffer: FakeAudioBuffer | null = null
  #bufferSet = false
  // Like the browser, a source takes one buffer; only null may follow, which lets the buffer go.
  get buffer(): FakeAudioBuffer | null {
    return this.#buffer
  }
  set buffer(buffer: FakeAudioBuffer | null) {
    if (buffer && this.#bufferSet) throw new Error('InvalidStateError: the buffer is already set')
    if (buffer) this.#bufferSet = true
    this.#buffer = buffer
  }
  loop = false
  loopStart = 0
  loopEnd = 0
  target: FakeGain | undefined
  startTime: number | undefined
  stopTimes: number[] = []
  connect(target: FakeGain) {
    this.target = target
  }
  disconnect() {
    this.target = undefined
  }
  start(time: number) {
    this.startTime = time
  }
  /** When the source was first asked to stop, i.e. the end of its fade. */
  get stopTime(): number | undefined {
    return this.stopTimes[0]
  }
  stop(time = 0) {
    assert.ok(this.startTime !== undefined, 'a source is stopped only after it started')
    this.stopTimes.push(time)
  }
}

const trackDurations: Readonly<Record<string, number>> = { 'music/menu.mp3': 143, 'music/game.mp3': 109 }

/** A decode the test may hold back, to change the track while it runs. */
interface DecodeCall {
  url: string
  finish(): void
  fail(): void
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  // Per the Web Audio spec a new context is 'suspended' and reaches 'running' only asynchronously.
  static initialState: 'suspended' | 'running' = 'suspended'
  static constructorError: Error | undefined
  static resumeRejects = false
  // Chrome keeps resume() pending without user activation; a touch pointerdown does not count as one.
  static resumeNeverSettles = false
  static decodeRejects = false
  static holdDecodes = false
  state: 'suspended' | 'running' | 'closed' | 'interrupted' = FakeAudioContext.initialState
  currentTime = 10
  destination = { kind: 'destination' }
  resumeCalls = 0
  gains: FakeGain[] = []
  oscillators: FakeOscillator[] = []
  sources: FakeBufferSource[] = []
  decodes: DecodeCall[] = []
  /** Every decoded buffer, held weakly, so a test can see which ones the feedback still keeps alive. */
  decodedBuffers: WeakRef<FakeAudioBuffer>[] = []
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
  /** Like the browser, decoding detaches the bytes it gets; the fake body holds the URL as text. */
  decodeAudioData(bytes: ArrayBuffer) {
    const url = new TextDecoder().decode(bytes)
    structuredClone(bytes, { transfer: [bytes] })
    return new Promise<FakeAudioBuffer>((resolve, reject) => {
      // Dropped once settled: a kept `resolve` would keep the fulfilled promise, and so its buffer, alive.
      let settlers: { resolve: typeof resolve; reject: typeof reject } | undefined = { resolve, reject }
      const call: DecodeCall = {
        url,
        finish: () => {
          const buffer = new FakeAudioBuffer(url, trackDurations[url] ?? 0)
          this.decodedBuffers.push(new WeakRef(buffer))
          settlers?.resolve(buffer)
          settlers = undefined
        },
        fail: () => {
          settlers?.reject(new Error('EncodingError'))
          settlers = undefined
        },
      }
      this.decodes.push(call)
      if (FakeAudioContext.holdDecodes) return
      if (FakeAudioContext.decodeRejects || !(url in trackDurations)) call.fail()
      else call.finish()
    })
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

/**
 * A fetch the test answers itself, so the order and number of requests can be checked. The body of a file is its URL
 * as text, which the fake decode turns back into the track, so bytes joined wrongly do not decode.
 */
interface FetchCall {
  url: string
  /** The `Range` header asked for, e.g. `bytes=0-`. */
  range: string | undefined
  ifRange: string | undefined
  signal: AbortSignal | undefined
  /** The headers, a failure or a network error has been sent. */
  answered: boolean
  /** Answers like a server that honours ranges (206 with `Content-Range`), the whole body at once. */
  succeed(): void
  /** Answers 200 with the whole body, as a server that ignores the range. */
  succeedIgnoringRange(body?: string): void
  /**
   * Sends the headers of a 206 answer; the body follows with `send` and `end`. The file is version `"v1"` of its size
   * unless the test names another size or validator headers.
   */
  startPartial(answer?: { size?: number; validators?: Record<string, string> }): void
  /** Sends the headers of a 200 answer; the body follows with `send` and `end`. */
  startWhole(): void
  send(byteCount: number): void
  end(): void
  fail(status: number): void
  drop(): void
}

let fetchCalls: FetchCall[] = []
const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch')

function abortError() {
  return new DOMException('The operation was aborted.', 'AbortError')
}

function installFetch() {
  const fakeFetch = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) =>
    new Promise((resolve, reject) => {
      const range = init?.headers?.Range
      const file = new TextEncoder().encode(url)
      const start = Number(/^bytes=(\d+)-$/.exec(range ?? '')?.[1] ?? 0)
      let body: ReadableStreamDefaultController<Uint8Array> | undefined
      let sent = 0
      let source: Uint8Array = file
      const respond = (status: number, headers: Record<string, string>, bytes: Uint8Array) => {
        if (init?.signal?.aborted) return
        call.answered = true
        source = bytes
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            body = controller
          },
        })
        init?.signal?.addEventListener('abort', () => body?.error(abortError()))
        resolve({ ok: true, status, headers: new Headers(headers), body: stream })
      }
      const partialHeaders = ({ size = file.byteLength, validators = { ETag: '"v1"' } }: { size?: number; validators?: Record<string, string> } = {}) => ({
        'Content-Range': `bytes ${start}-${size - 1}/${size}`,
        ...validators,
      })
      const call: FetchCall = {
        url,
        range,
        ifRange: init?.headers?.['If-Range'],
        signal: init?.signal,
        answered: false,
        succeed: () => {
          call.startPartial()
          call.send(source.byteLength)
          call.end()
        },
        succeedIgnoringRange: (text = url) => {
          call.startWhole()
          source = new TextEncoder().encode(text)
          call.send(source.byteLength)
          call.end()
        },
        startPartial: (answer) => respond(206, partialHeaders(answer), file.subarray(start)),
        startWhole: () => respond(200, {}, file),
        send: (byteCount) => {
          body?.enqueue(source.slice(sent, sent + byteCount))
          sent += byteCount
        },
        end: () => body?.close(),
        fail: (status) => {
          call.answered = true
          resolve({ ok: false, status, headers: new Headers(), body: null })
        },
        drop: () => {
          call.answered = true
          reject(new TypeError('Failed to fetch'))
        },
      }
      init?.signal?.addEventListener('abort', () => reject(abortError()))
      fetchCalls.push(call)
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
  FakeAudioContext.holdDecodes = false
  vibrations = []
  fetchCalls = []
  installFetch()
  installAudioContext()
  mock.timers.enable({ apis: ['setTimeout'] })
  installNavigator(true)
})

afterEach(() => {
  mock.timers.reset()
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

test('S8.2 coin is two short rising tones, the second after the first', () => {
  const { context, oscillators } = playedTones('coin')
  assert.equal(oscillators.length, 2)
  const [low, high] = oscillators
  assert.ok(low && high && low.stopTime !== undefined && high.startTime !== undefined)
  assert.ok(frequencyOf(high) > frequencyOf(low))
  assert.ok(high.startTime >= low.stopTime, 'second tone starts after the first ends')
  assert.ok(durationOf(low) + durationOf(high) <= 0.15)
  for (const tone of oscillators) assertSilentEnvelope(context, tone)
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

test('S9.1 S9.2 correct vibrates 25 ms, postcard 35 ms and coin 15 ms without sound or unlock', () => {
  const feedback = createFeedback({ sound: false, music: true, vibration: true }, musicUrls)
  feedback.play('choice')
  feedback.play('correct')
  feedback.play('wrong')
  feedback.play('postcard')
  feedback.play('coin')
  assert.deepEqual(vibrations, [25, 35, 15])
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

setFlagsFromString('--expose-gc')
const collectGarbage = runInNewContext('gc') as () => void

/** Lets `ms` of wall-clock time pass (timers are mocked) and every promise chain started by it settle. */
async function elapse(ms = 0) {
  mock.timers.tick(ms)
  for (let round = 0; round < 4; round++) {
    await settle()
    mock.timers.tick(0)
  }
}

/** Answers the oldest open request and lets the download and the decode finish. */
async function answerFetch(answer: (call: FetchCall) => void = (call) => call.succeed()) {
  const call = fetchCalls.find((each) => !each.answered && !each.signal?.aborted)
  assert.ok(call, 'a music request is open')
  answer(call)
  await elapse()
  return call
}

const requestedUrls = () => fetchCalls.map((call) => call.url)
const decodedUrls = (context: FakeAudioContext) => context.decodes.map((call) => call.url)
/** Tracks started and not asked to stop. */
const playingUrls = (context: FakeAudioContext) => context.sources.filter((source) => source.stopTime === undefined).map((source) => source.buffer?.url)

function lastSource(context: FakeAudioContext): FakeBufferSource {
  const source = context.sources.at(-1)
  assert.ok(source)
  return source
}

function crossfadeOf(source: FakeBufferSource): FakeGain {
  const crossfade = source.target
  assert.ok(crossfade instanceof FakeGain, 'a music source goes through its crossfade gain')
  return crossfade
}

/** Decoded buffers still reachable after a garbage collection; the fake context keeps every source it made. */
async function liveDecodedBuffers(context: FakeAudioContext): Promise<number> {
  await settle()
  collectGarbage()
  await settle()
  collectGarbage()
  return context.decodedBuffers.filter((buffer) => buffer.deref() !== undefined).length
}

/** A released source: stopped now, disconnected and without its buffer. */
function assertReleased(source: FakeBufferSource) {
  assert.equal(source.buffer, null, 'the source lets its buffer go')
  assert.equal(source.target, undefined, 'the source is disconnected')
  assert.equal(source.stopTimes.at(-1), 0, 'the source is stopped at once')
}

/** Unlocks with the menu track on screen: the menu plays and the game file waits compressed. */
async function playingMenu(settings = allOn) {
  const feedback = createFeedback(settings, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  const context = onlyContext()
  await elapse()
  await answerFetch()
  await answerFetch()
  return { feedback, context }
}

test('M1 before unlock nothing is downloaded, even with a track chosen or music switched on', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.setMusicEnabled(true)
  feedback.setPageHidden(false)
  await elapse()
  assert.equal(fetchCalls.length, 0)
  assert.equal(FakeAudioContext.instances.length, 0)
})

test('M1 the first download waits for the input handler, so it is the track of the screen the input leads to', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  assert.equal(fetchCalls.length, 0, 'unlock itself fetches nothing within the input')
  feedback.setMusicTrack('game')
  await elapse()
  assert.deepEqual(requestedUrls(), [GAME_URL], 'the menu is neither downloaded nor aborted')

  const title = createFeedback(allOn, musicUrls)
  title.setMusicTrack('menu')
  title.unlock()
  await elapse()
  assert.deepEqual(requestedUrls(), [GAME_URL, MENU_URL], 'an input that keeps the screen loads its track after the handler')
})

test('M1 unlock downloads the track of the current screen first and the other one only after it', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('game')
  feedback.unlock()
  feedback.unlock()
  await elapse()
  assert.deepEqual(requestedUrls(), [GAME_URL], 'one request at a time, the current track first')
  await answerFetch()
  assert.deepEqual(requestedUrls(), [GAME_URL, MENU_URL])
  await answerFetch()
  feedback.unlock()
  feedback.setMusicTrack('menu')
  await elapse()
  assert.equal(fetchCalls.length, 2, 'a downloaded track is not downloaded again')
})

test('M1 the other track is only kept compressed: it is not decoded until it plays', async () => {
  const { context } = await playingMenu()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
  assert.deepEqual(decodedUrls(context), [MENU_URL])
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M1 a change of track fetches the current one at once beside the download of the other, which goes on', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  await elapse()
  const context = onlyContext()
  feedback.setMusicTrack('game')
  assert.equal(fetchCalls[0]?.signal?.aborted, false, 'a change of track does not stop the menu download')
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
  fetchCalls[1]?.succeed()
  await elapse()
  assert.deepEqual(playingUrls(context), [GAME_URL], 'the game track plays without waiting for the menu')
  await answerFetch()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL], 'the menu is not fetched again')
  assert.deepEqual(decodedUrls(context), [GAME_URL])
})

test('M1 the prefetch of the other track goes on when the player moves to it', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  await elapse()
  const context = onlyContext()
  await answerFetch()
  feedback.setMusicTrack('game')
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
  assert.equal(fetchCalls[1]?.signal?.aborted, false)
  await answerFetch()
  assert.deepEqual(playingUrls(context), [GAME_URL])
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
  await elapse()
  await answerFetch()
  assert.equal(context.sources.length, 1)
  const menu = lastSource(context)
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

test('M3 the playing track goes on unchanged until the new one is decoded, then both fade together for a second', async () => {
  const { feedback, context } = await playingMenu()
  const menu = lastSource(context)
  FakeAudioContext.holdDecodes = true
  context.currentTime = 20
  feedback.setMusicTrack('menu')
  assert.equal(context.decodes.length, 1, 'the same track is not decoded or restarted')

  feedback.setMusicTrack('game')
  await elapse(500)
  context.currentTime = 20.5
  assert.equal(menu.stopTime, undefined, 'the menu does not fade while the game track decodes')
  assert.equal(crossfadeOf(menu).gain.events.length, 2)
  context.decodes.at(-1)?.finish()
  await elapse()
  assert.deepEqual(crossfadeOf(menu).gain.events.slice(-3), [
    { kind: 'cancel', value: Number.NaN, time: 20.5 },
    { kind: 'set', value: 1, time: 20.5 },
    { kind: 'ramp', value: 0, time: 21.5 },
  ])
  assert.equal(menu.stopTime, 21.5)
  const game = lastSource(context)
  assert.equal(game.buffer?.url, GAME_URL)
  assert.equal(game.loopEnd, 109)
  assert.equal(game.startTime, 20.5)
  assert.deepEqual(crossfadeOf(game).gain.events, [
    { kind: 'set', value: 0, time: 20.5 },
    { kind: 'ramp', value: 1, time: 21.5 },
  ])
  assert.equal(fetchCalls.length, 2, 'the change needs no network')

  await elapse(1099)
  assert.equal(menu.buffer?.url, MENU_URL, 'the menu plays out its fade')
  await elapse(1)
  assertReleased(menu)
})

test('M3 going back to the playing track while the new one decodes keeps it playing and decodes nothing more', async () => {
  const { feedback, context } = await playingMenu()
  FakeAudioContext.holdDecodes = true
  feedback.setMusicTrack('game')
  feedback.setMusicTrack('menu')
  feedback.setMusicTrack('game')
  feedback.setMusicTrack('menu')
  assert.deepEqual(decodedUrls(context), [MENU_URL, GAME_URL], 'a track the player left is not decoded again')
  context.decodes.at(-1)?.finish()
  await elapse(2000)
  assert.deepEqual(playingUrls(context), [MENU_URL])
  assert.equal(context.sources.length, 1, 'the menu is not restarted')
  assert.equal(await liveDecodedBuffers(context), 1, 'the dropped game decode is let go')
})

test('M3 leaving for a track that has not downloaded yet silences the old one at once and starts the new one once loaded', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  await elapse()
  const context = onlyContext()
  await answerFetch()
  const menu = lastSource(context)
  context.currentTime = 15
  feedback.setMusicTrack('game')
  assert.equal(menu.stopTime, 16, 'the menu track does not play on over the game')
  await answerFetch()
  assert.deepEqual(playingUrls(context), [GAME_URL])
  assert.equal(lastSource(context).startTime, 15)
})

for (const clock of ['running', 'suspended with a frozen clock'] as const) {
  test(`M7 with the context ${clock}, trips leave at most two decoded tracks during a crossfade and one after`, async () => {
    if (clock === 'running') FakeAudioContext.initialState = 'running'
    else FakeAudioContext.resumeNeverSettles = true
    const { feedback, context } = await playingMenu()
    for (const track of ['game', 'menu', 'game', 'menu', 'game', 'menu'] as const) {
      feedback.setMusicTrack(track)
      await elapse()
      if (clock === 'running') context.currentTime += 0.5
      assert.ok((await liveDecodedBuffers(context)) <= 2, `at most two decoded tracks while ${track} fades in`)
      await elapse(1100)
      if (clock === 'running') context.currentTime += 1.1
      assert.equal(await liveDecodedBuffers(context), 1, `only ${track} is left decoded`)
    }
    assert.equal(context.state, clock === 'running' ? 'running' : 'suspended')
    assert.deepEqual(playingUrls(context), [MENU_URL])
    for (const source of context.sources.slice(0, -1)) assertReleased(source)
    assert.equal(fetchCalls.length, 2)
  })
}

test('M7 four changes within a second release the earlier fades at once and never hold more than two decoded tracks', async () => {
  const { feedback, context } = await playingMenu()
  let peak = 0
  for (const track of ['game', 'menu', 'game', 'menu'] as const) {
    feedback.setMusicTrack(track)
    await elapse(200)
    peak = Math.max(peak, await liveDecodedBuffers(context))
  }
  assert.ok(peak <= 2, `peak ${peak}`)
  assert.deepEqual(context.sources.map((source) => source.stopTimes), [[11, 0], [11, 0], [11, 0], [11], []], 'a fade still running at the next change is released at once, and only once')
  for (const cut of context.sources.slice(0, 3)) assertReleased(cut)
  await elapse(1100)
  assert.equal(await liveDecodedBuffers(context), 1)
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M7 a quick return during a crossfade releases the fading track before the next decode starts', async () => {
  const { feedback, context } = await playingMenu()
  FakeAudioContext.holdDecodes = true
  feedback.setMusicTrack('game')
  context.decodes.at(-1)?.finish()
  await elapse(100)
  const [menu, game] = context.sources
  assert.ok(menu && game)
  assert.equal(menu.stopTime, 11, 'the menu fades out')
  assert.equal(await liveDecodedBuffers(context), 2)

  feedback.setMusicTrack('menu')
  assertReleased(menu)
  assert.deepEqual(decodedUrls(context), [MENU_URL, GAME_URL, MENU_URL])
  context.decodes.at(-1)?.finish()
  await elapse()
  assert.equal(await liveDecodedBuffers(context), 2, 'the decoded menu and the fading game, never three')
  await elapse(1100)
  assert.equal(await liveDecodedBuffers(context), 1)
  assertReleased(game)
  assert.deepEqual(game.stopTimes, [11, 0], 'the game track is stopped once at the end of its fade and released once')
})

test('M3 a new track that does not decode lets the old one fall silent and waits for the next input', async () => {
  const { feedback, context } = await playingMenu()
  const menu = lastSource(context)
  FakeAudioContext.decodeRejects = true
  feedback.setMusicTrack('game')
  await elapse()
  assert.equal(menu.stopTime, 11, 'the menu does not play on over the game screen')
  await elapse(1100)
  assertReleased(menu)
  assert.equal(fetchCalls.length, 2, 'no retry without an input')
  FakeAudioContext.decodeRejects = false
  feedback.unlock()
  await elapse()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL, GAME_URL])
  await answerFetch()
  assert.deepEqual(playingUrls(context), [GAME_URL])
})

test('M1 a prefetched track downloads first and changes nothing that plays until it is chosen', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  feedback.prefetchMusicTrack('game')
  await elapse()
  const context = onlyContext()
  assert.deepEqual(requestedUrls(), [GAME_URL])
  await answerFetch()
  assert.deepEqual(decodedUrls(context), [], 'the prefetched track is not decoded')
  await answerFetch()
  assert.deepEqual(playingUrls(context), [MENU_URL], 'the menu plays while the next screen loads')

  feedback.prefetchMusicTrack('game')
  await elapse(2000)
  assert.equal(lastSource(context).stopTime, undefined, 'prefetching a track already there leaves the menu alone')
  feedback.setMusicTrack('game')
  await elapse()
  assert.deepEqual(playingUrls(context), [GAME_URL])
})

test('M4 music and sound switch independently and the music level ramps instead of jumping', async () => {
  const { feedback, context } = await playingMenu()
  context.currentTime = 40
  feedback.setSoundEnabled(false)
  assert.equal(context.master().gain.lastValue(), 0)
  assert.equal(context.musicLevel().gain.lastValue(), 0.25, 'sound off keeps the music')
  assert.deepEqual(playingUrls(context), [MENU_URL])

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
})

test('M4 music off fades the track out and lets its decoded audio go; on decodes it again without the network', async () => {
  const { feedback, context } = await playingMenu()
  context.currentTime = 50
  feedback.setMusicEnabled(false)
  assert.equal(context.sources[0]?.stopTime, 51)
  await elapse(1100)
  assert.equal(await liveDecodedBuffers(context), 0)
  feedback.setMusicTrack('game')
  feedback.unlock()
  await elapse()
  assert.deepEqual(playingUrls(context), [], 'nothing plays or decodes while music is off')
  assert.deepEqual(decodedUrls(context), [MENU_URL])

  feedback.setMusicEnabled(true)
  await elapse()
  assert.deepEqual(playingUrls(context), [GAME_URL])
  assert.equal(fetchCalls.length, 2)
  assert.equal(await liveDecodedBuffers(context), 1)
})

test('M4 music saved off downloads nothing until it is switched on, and switching it off lets a download finish once', async () => {
  const feedback = createFeedback({ sound: true, music: false, vibration: true }, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  const context = onlyContext()
  assert.equal(context.musicLevel().gain.lastValue(), 0)
  feedback.unlock()
  await elapse()
  assert.equal(fetchCalls.length, 0)

  feedback.setMusicEnabled(true)
  assert.deepEqual(requestedUrls(), [MENU_URL])
  assert.equal(context.musicLevel().gain.lastValue(), 0.25)
  feedback.setMusicEnabled(false)
  assert.equal(fetchCalls[0]?.signal?.aborted, false, 'music off does not stop the download')
  await answerFetch()
  assert.deepEqual(playingUrls(context), [], 'a track downloaded with music off does not play')
  assert.deepEqual(requestedUrls(), [MENU_URL], 'music off starts no further download')
  feedback.setMusicEnabled(true)
  await elapse()
  assert.deepEqual(playingUrls(context), [MENU_URL])
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL], 'the kept menu is not fetched again')
})

test('M5 an ad silences the music and restore brings it back', async () => {
  const { feedback, context } = await playingMenu()
  feedback.muteForAd()
  assert.equal(context.musicLevel().gain.lastValue(), 0)
  feedback.setMusicEnabled(true)
  assert.equal(context.musicLevel().gain.lastValue(), 0, 'switching music on during the ad waits for restore')
  feedback.restoreAfterAd()
  assert.equal(context.musicLevel().gain.lastValue(), 0.25)
  assert.deepEqual(playingUrls(context), [MENU_URL], 'the track plays on under the ad')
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
      await elapse()
      const context = onlyContext()
      await answerFetch(answer)
      assert.deepEqual(unhandled, [])
      assert.equal(context.sources.length, 0)
      // A failed download stops all loading; bytes that would not decode had already started the other file.
      const afterFailure = failure === 'a decode error' ? [MENU_URL, GAME_URL] : [MENU_URL]
      assert.deepEqual(requestedUrls(), afterFailure, 'no retry without an input')
      feedback.setMusicTrack('game')
      feedback.setMusicEnabled(true)
      await elapse()
      assert.deepEqual(requestedUrls(), afterFailure)
      feedback.play('choice')
      assert.equal(context.oscillators.length, 1, 'cues still sound')

      FakeAudioContext.decodeRejects = false
      feedback.unlock()
      feedback.unlock()
      await elapse()
      assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL], 'the next input tries once, the current track first')
      await answerFetch()
      assert.deepEqual(playingUrls(context), [GAME_URL])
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
  await elapse()
  assert.equal(fetchCalls.length, 0)
})

const requestedRanges = () => fetchCalls.map((call) => call.range)
const MENU_BYTES = new TextEncoder().encode(MENU_URL).byteLength

/** Unlocked on the title with the menu download open and nothing answered yet. */
async function downloadingMenu() {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  feedback.unlock()
  await elapse()
  const context = onlyContext()
  const menu = fetchCalls[0]
  assert.ok(menu)
  return { feedback, context, menu }
}

test('M8 every track is first asked for from its first byte, so the server can say it answers ranges', async () => {
  await playingMenu()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
  assert.deepEqual(requestedRanges(), ['bytes=0-', 'bytes=0-'])
})

test('M8 while a hold lasts no music download starts; after the last release they start in the usual order', async () => {
  const feedback = createFeedback(allOn, musicUrls)
  feedback.setMusicTrack('menu')
  const releaseRoute = feedback.holdMusicDownloads()
  feedback.unlock()
  feedback.prefetchMusicTrack('game')
  const releaseScene = feedback.holdMusicDownloads()
  feedback.setMusicTrack('game')
  await elapse()
  assert.equal(fetchCalls.length, 0)
  releaseRoute()
  releaseRoute()
  await elapse()
  assert.equal(fetchCalls.length, 0, 'a release called twice does not end the other hold')
  releaseScene()
  assert.deepEqual(requestedUrls(), [GAME_URL], 'the track of the game screen first')
  await answerFetch()
  assert.deepEqual(requestedUrls(), [GAME_URL, MENU_URL])
})

test('M8 a hold stops a resumable download at once and the release asks only for the bytes it lacks', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(5)
  await elapse()
  const release = feedback.holdMusicDownloads()
  assert.equal(menu.signal?.aborted, true, 'the scene gets the connection')
  await elapse()
  assert.equal(fetchCalls.length, 1, 'nothing is asked for during the hold')
  release()
  await elapse()
  assert.deepEqual(requestedRanges(), ['bytes=0-', 'bytes=5-'])
  assert.deepEqual(fetchCalls.map((call) => call.ifRange), [undefined, '"v1"'], 'the rest is asked for only from the same version')
  await answerFetch()
  assert.deepEqual(playingUrls(context), [MENU_URL], 'the two parts join into the whole track')
  assert.deepEqual(decodedUrls(context), [MENU_URL])
  assert.deepEqual(requestedUrls(), [MENU_URL, MENU_URL, GAME_URL])
})

test('M8 a hold taken before the first answer stops the download as soon as the server answers 206', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  const release = feedback.holdMusicDownloads()
  assert.equal(menu.signal?.aborted, false, 'whether the server answers ranges is not known yet')
  menu.startPartial()
  await elapse()
  assert.equal(menu.signal?.aborted, true)
  release()
  await elapse()
  assert.deepEqual(requestedRanges(), ['bytes=0-', 'bytes=0-'], 'no byte had arrived')
  await answerFetch()
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 a download from a server that ignores the range is never stopped and never fetched again', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startWhole()
  menu.send(5)
  await elapse()
  const release = feedback.holdMusicDownloads()
  assert.equal(menu.signal?.aborted, false)
  menu.send(MENU_BYTES - 5)
  menu.end()
  await elapse()
  assert.deepEqual(playingUrls(context), [MENU_URL], 'the track plays although the hold lasts')
  assert.equal(fetchCalls.length, 1, 'the other track waits for the release')
  release()
  await elapse()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
})

test('M8 a request for the rest answered with the whole file uses that body alone and is not stopped again', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  const rest = fetchCalls[1]
  assert.equal(rest?.range, 'bytes=5-')
  rest.startWhole()
  rest.send(3)
  await elapse()
  const release = feedback.holdMusicDownloads()
  assert.equal(rest.signal?.aborted, false)
  rest.send(MENU_BYTES - 3)
  rest.end()
  await elapse()
  // Joined to the first five bytes, the body would read "music" twice and not decode.
  assert.deepEqual(playingUrls(context), [MENU_URL])
  release()
  await elapse()
  assert.deepEqual(requestedUrls(), [MENU_URL, MENU_URL, GAME_URL])
})

test('M8 a rest from a file of another size is not joined: the game goes on without music and the next input fetches it whole', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  fetchCalls[1]?.startPartial({ size: MENU_BYTES + 100 })
  await elapse()
  assert.deepEqual(context.decodes, [], 'nothing joined is decoded')
  assert.equal(fetchCalls.length, 2, 'no retry without an input')

  feedback.unlock()
  await elapse()
  const whole = fetchCalls[2]
  assert.equal(whole?.url, MENU_URL)
  assert.equal(whole.range, undefined, 'the file is asked for whole')
  whole.startWhole()
  const release = feedback.holdMusicDownloads()
  assert.equal(whole.signal?.aborted, false, 'and is not stopped again')
  whole.send(MENU_BYTES)
  whole.end()
  await elapse()
  assert.deepEqual(playingUrls(context), [MENU_URL])
  release()
})

test('M8 a resumable download cut by the network keeps its bytes and the next input asks only for the rest', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(4)
  menu.end()
  await elapse()
  assert.equal(fetchCalls.length, 1, 'a body that ends early waits for the next input')
  feedback.unlock()
  await elapse()
  assert.deepEqual(requestedRanges(), ['bytes=0-', 'bytes=4-'])
  await answerFetch()
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 a rest of a file of the same size but another version is not joined and the next input fetches it whole', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  fetchCalls[1]?.startPartial({ validators: { ETag: '"v2"' } })
  await elapse()
  assert.deepEqual(context.decodes, [], 'nothing joined is decoded')
  assert.equal(fetchCalls.length, 2, 'no retry without an input')
  feedback.unlock()
  await elapse()
  assert.equal(fetchCalls[2]?.range, undefined, 'the file is asked for whole')
  await answerFetch((call) => call.succeedIgnoringRange())
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 a 206 answer without a validator is never stopped, since no rest could be proven to belong to it', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial({ validators: {} })
  menu.send(5)
  await elapse()
  const release = feedback.holdMusicDownloads()
  assert.equal(menu.signal?.aborted, false)
  menu.send(MENU_BYTES - 5)
  menu.end()
  await elapse()
  assert.deepEqual(playingUrls(context), [MENU_URL])
  release()
  await elapse()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
})

test('M8 with only a weak ETag the rest is asked for with If-Range on Last-Modified', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  const lastModified = 'Sun, 29 Nov 2026 22:30:37 GMT'
  menu.startPartial({ validators: { ETag: 'W/"14-1"', 'Last-Modified': lastModified } })
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  assert.equal(fetchCalls[1]?.ifRange, lastModified)
  await answerFetch((call) => {
    call.startPartial({ validators: { ETag: 'W/"14-1"', 'Last-Modified': lastModified } })
    call.send(MENU_BYTES - 5)
    call.end()
  })
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 a hold after the last byte but before the stream reports its end plays the track from the bytes held', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(MENU_BYTES)
  await elapse()
  const release = feedback.holdMusicDownloads()
  await elapse()
  assert.deepEqual(playingUrls(context), [MENU_URL], 'no empty rest is asked for')
  release()
  await elapse()
  assert.deepEqual(requestedUrls(), [MENU_URL, GAME_URL])
})

test('M8 a hold while the request for the rest awaits its answer stops it and the release asks from the same byte again', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  const release = feedback.holdMusicDownloads()
  assert.equal(fetchCalls[1]?.signal?.aborted, true, 'a resumable rest stops before its answer')
  await elapse()
  assert.equal(fetchCalls.length, 2)
  release()
  await elapse()
  assert.deepEqual(requestedRanges(), ['bytes=0-', 'bytes=5-', 'bytes=5-'])
  await answerFetch()
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 an error such as 416 answering the request for the rest drops the bytes kept and the next input fetches the file whole', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial()
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  fetchCalls[1]?.fail(416)
  await elapse()
  assert.deepEqual(context.decodes, [])
  assert.equal(fetchCalls.length, 2, 'no retry without an input')
  feedback.unlock()
  await elapse()
  assert.equal(fetchCalls[2]?.range, undefined, 'the same range is not asked for again')
  await answerFetch((call) => call.succeedIgnoringRange())
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 with a weak ETag that changed under the same Last-Modified the rest is not joined', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  // Last-Modified counts whole seconds, so a file replaced within the same second keeps it; the weak ETag tells them apart.
  const lastModified = 'Sun, 29 Nov 2026 22:30:37 GMT'
  menu.startPartial({ validators: { ETag: 'W/"14-1"', 'Last-Modified': lastModified } })
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  assert.equal(fetchCalls[1]?.ifRange, lastModified, 'only Last-Modified goes into If-Range')
  fetchCalls[1]?.startPartial({ validators: { ETag: 'W/"14-2"', 'Last-Modified': lastModified } })
  await elapse()
  assert.deepEqual(context.decodes, [], 'nothing joined is decoded')
  feedback.unlock()
  await elapse()
  assert.equal(fetchCalls[2]?.range, undefined)
  await answerFetch((call) => call.succeedIgnoringRange())
  assert.deepEqual(playingUrls(context), [MENU_URL])
})

test('M8 a rest answered with the same strong ETag but no Last-Modified completes the track', async () => {
  const { feedback, context, menu } = await downloadingMenu()
  menu.startPartial({ validators: { ETag: '"v1"', 'Last-Modified': 'Sun, 29 Nov 2026 22:30:37 GMT' } })
  menu.send(5)
  await elapse()
  feedback.holdMusicDownloads()()
  await elapse()
  assert.equal(fetchCalls[1]?.ifRange, '"v1"')
  await answerFetch((call) => {
    call.startPartial({ validators: { ETag: '"v1"' } })
    call.send(MENU_BYTES - 5)
    call.end()
  })
  assert.deepEqual(playingUrls(context), [MENU_URL], 'the server need not repeat Last-Modified beside a strong ETag')
  assert.deepEqual(requestedUrls(), [MENU_URL, MENU_URL, GAME_URL])
})
