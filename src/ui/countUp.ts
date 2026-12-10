/** The numbers run up over this long (FEEL § Odměny). */
export const countMs = 600

/**
 * Runs numbers from `from` to `to` after `delayMs`, easing out like `--ease` (written out because a script cannot read
 * a timing function), and draws each step. Returns what stops the run, for a screen that leaves meanwhile.
 */
export function countUp(from: readonly number[], to: readonly number[], { delayMs = 0, durationMs = countMs }: { delayMs?: number; durationMs?: number }, draw: (values: number[]) => void): () => void {
  const start = performance.now() + delayMs
  let frame = 0
  const step = (now: number): void => {
    const progress = Math.min(1, Math.max(0, (now - start) / durationMs))
    const eased = 1 - (1 - progress) ** 3
    draw(from.map((value, index) => Math.round(value + (to[index] - value) * eased)))
    if (progress < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}
