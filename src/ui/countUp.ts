/** The numbers run up over this long (FEEL § Odměny). */
export const countMs = 600

/**
 * Runs numbers from `from` to `to` after `delayMs`, easing out like `--ease` (written out because a script cannot read
 * a timing function), and draws each step. Returns what stops the run, for a screen that leaves meanwhile.
 *
 * The run starts on the first frame drawn after the delay, not at the moment the delay ends, and one frame moves it by
 * at most an eighth: when the page is busy (a summary drawing its scene and stars on a slow device), a run timed by the
 * clock alone was over by its next frame and the numbers jumped from zero straight to the final ones. A stalled run
 * takes longer instead and still shows its steps.
 */
const maxStep = 1 / 8

export function countUp(from: readonly number[], to: readonly number[], { delayMs = 0, durationMs = countMs }: { delayMs?: number; durationMs?: number }, draw: (values: number[]) => void): () => void {
  const notBefore = performance.now() + delayMs
  let start: number | undefined
  let progress = 0
  let frame = 0
  const step = (now: number): void => {
    if (now >= notBefore) start ??= now
    if (start !== undefined) progress = Math.min(1, progress + maxStep, (now - start) / durationMs)
    const eased = 1 - (1 - progress) ** 3
    draw(from.map((value, index) => Math.round(value + (to[index] - value) * eased)))
    if (progress < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}
