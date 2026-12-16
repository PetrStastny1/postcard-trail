import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { countUp } from './countUp.ts'

/** Frames drawn only when the test says so, at the time it gives. */
function frames() {
  let pending: ((now: number) => void) | null = null
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    pending = callback
    return 1
  }
  globalThis.cancelAnimationFrame = () => {
    pending = null
  }
  return (now: number) => {
    const callback = pending
    pending = null
    callback?.(now)
  }
}

const realFrame = globalThis.requestAnimationFrame
const realCancel = globalThis.cancelAnimationFrame
afterEach(() => {
  globalThis.requestAnimationFrame = realFrame
  globalThis.cancelAnimationFrame = realCancel
})

test('a run whose first frame after the delay comes late still runs its whole length from that frame', () => {
  const frame = frames()
  const drawn: number[] = []
  const begin = performance.now()
  countUp([0], [100], { delayMs: 200, durationMs: 600 }, ([value]) => drawn.push(value))
  frame(begin + 100)
  // The page was busy past the end the delay alone would give (200 + 600 ms).
  frame(begin + 1_000)
  for (let now = 1_016; now <= 1_600; now += 16) frame(begin + now)
  assert.equal(drawn[0], 0)
  assert.equal(drawn[1], 0)
  assert.equal(drawn.at(-1), 100)
  assert.ok(drawn.length > 30, `${drawn.length} frames`)
})

test('a stalled frame moves the numbers by at most an eighth, so the run still shows its steps', () => {
  const frame = frames()
  const drawn: number[] = []
  const begin = performance.now()
  countUp([0], [80], { durationMs: 600 }, ([value]) => drawn.push(value))
  // The first frame after the call starts the run; every later one comes a whole second after the one before.
  frame(begin + 10)
  for (let index = 1; index <= 9; index++) frame(begin + 10 + index * 1_000)
  const fractions = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((eighths) => Math.round(80 * (1 - (1 - eighths / 8) ** 3)))
  assert.deepEqual(drawn, fractions)
})

test('the run stops when asked', () => {
  const frame = frames()
  const drawn: number[] = []
  const begin = performance.now()
  const stop = countUp([0], [10], {}, ([value]) => drawn.push(value))
  stop()
  frame(begin + 1_000)
  assert.deepEqual(drawn, [])
})
