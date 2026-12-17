import { element } from '../../ui/element.ts'
import { playIcon } from './playIcons.ts'

/**
 * The moments after an answer that need a free layer over the game screen (FEEL § Oslavy): confetti and coins flying
 * from the right tile, the "Correct!" ribbon on the scene, the red glow of a miss and the marker hopping on to the next
 * stop. Everything lies in one layer that takes no input and that a screen reader skips; each piece leaves the page
 * when its animation ends. Timings and easings are tokens of tokens.css. The caller plays none of it with less motion.
 */
export interface Celebration {
  element: HTMLElement
  /** The ribbon over the scene and confetti from the tile. */
  cheer(scene: Element, tile: Element, word: string): void
  /** Coins fly from the tile into the counter, which bumps when the last one lands; then `landed` runs. */
  flyCoins(tile: Element, counter: Element, count: number, landed: () => void): void
  /** The screen edge glows red once. */
  miss(): void
  /** The marker leaves the stop just answered for the next one; then `landed` runs. */
  hop(from: Element, to: Element, marker: HTMLElement, landed: () => void): void
  /** Takes every piece away, for a new question. */
  clear(): void
}

const confettiCount = 26
const confettiHues = 5

export function createCelebration(): Celebration {
  const layer = element('div', { class: 'celebration', 'aria-hidden': 'true' })
  let generation = 0

  const style = () => getComputedStyle(layer)
  /** A time token in ms. The production build minifies `760ms` to `.76s`, so both units are read. */
  const ms = (token: string) => {
    const value = style().getPropertyValue(token).trim()
    const amount = parseFloat(value)
    if (Number.isNaN(amount)) return 0
    return value.endsWith('ms') ? amount : amount * 1000
  }
  const easing = (token: string) => style().getPropertyValue(token).trim()
  /** The centre of a node in the layer's coordinates. */
  const centre = (node: Element) => {
    const box = node.getBoundingClientRect()
    const origin = layer.getBoundingClientRect()
    return { x: box.left + box.width / 2 - origin.left, y: box.top + box.height / 2 - origin.top }
  }
  const place = (node: HTMLElement, point: { x: number; y: number }) => {
    node.style.left = `${point.x}px`
    node.style.top = `${point.y}px`
    layer.append(node)
  }
  /** A piece runs its animation once and goes; a later question's `clear()` makes the callback a no-op. */
  const play = (node: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions, done?: () => void) => {
    const started = generation
    const animation = node.animate(keyframes, { fill: 'both', ...options })
    void animation.finished.then(() => {
      node.remove()
      if (started === generation) done?.()
    })
    return animation
  }

  function cheer(scene: Element, tile: Element, word: string): void {
    const ribbon = element('p', { class: 'cheer' }, element('span', {}, word))
    place(ribbon, centre(scene))
    const tilt = 'translate(-50%, -50%) rotate(-6deg)'
    play(
      ribbon,
      [
        { transform: `${tilt} scale(2.2)`, opacity: 0 },
        { transform: `${tilt} scale(0.92)`, opacity: 1, offset: 0.28 },
        { transform: `${tilt} scale(1)`, opacity: 1, offset: 0.38 },
        { transform: `${tilt} scale(1)`, opacity: 1, offset: 0.82 },
        { transform: `translate(-50%, -60%) rotate(-6deg) scale(1.04)`, opacity: 0 },
      ],
      { duration: ms('--duration-cheer'), delay: ms('--delay-cheer'), easing: 'ease-out' },
    )

    const from = centre(tile)
    for (let index = 0; index < confettiCount; index++) {
      const piece = element('i', { class: 'confetto', 'data-hue': String(index % confettiHues), ...(index % 3 === 0 ? { 'data-round': '' } : {}) })
      place(piece, from)
      // A fixed fan rather than chance: every burst looks the same and stays inside its frame.
      const angle = (index / confettiCount) * Math.PI * 2 + (index % 2 ? 0.2 : -0.15)
      const reach = 70 + ((index * 37) % 90)
      const rise = 60 + ((index * 53) % 70)
      const at = (share: number, fall: number) => `translate(calc(-50% + ${Math.cos(angle) * reach * share}px), calc(-50% + ${Math.sin(angle) * reach * share - rise + fall}px))`
      play(
        piece,
        [
          { transform: 'translate(-50%, -50%) scale(0.4) rotate(0deg)', opacity: 1 },
          { transform: `${at(0.7, 0)} scale(1) rotate(${200 + index * 40}deg)`, opacity: 1, offset: 0.45 },
          { transform: `${at(1, 120)} scale(0.8) rotate(${420 + index * 60}deg)`, opacity: 0 },
        ],
        { duration: ms('--duration-confetti'), delay: ms('--delay-confetti') + (index % 5) * 12, easing: easing('--ease-confetti') },
      )
    }
  }

  function flyCoins(tile: Element, counter: Element, count: number, landed: () => void): void {
    const box = tile.getBoundingClientRect()
    const origin = layer.getBoundingClientRect()
    const target = centre(counter.querySelector('.coin') ?? counter)
    // Read now: when the coins land the screen may already have left the page, where no token can be read.
    const bump = { duration: ms('--duration-coins-bump'), easing: easing('--ease') }
    let waiting = count
    const land = () => {
      if (--waiting > 0) return
      if (counter.isConnected) counter.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: 0.4 }, { transform: 'scale(1)' }], bump)
      landed()
    }
    for (let index = 0; index < count; index++) {
      const coin = playIcon('coin', 'flying-coin')
      const start = { x: box.left + box.width * (0.45 + index * 0.08) - origin.left, y: box.top + box.height / 2 - origin.top }
      place(coin, start)
      const dx = target.x - start.x
      const dy = target.y - start.y
      const at = (x: number, y: number) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
      play(
        coin,
        [
          { transform: `${at(0, 0)} scale(0.3)`, opacity: 0 },
          { transform: `${at(dx * 0.25 - 30 + index * 18, dy * 0.25 - 60)} scale(1.25)`, opacity: 1, offset: 0.3 },
          { transform: `${at(dx, dy)} scale(0.7)`, opacity: 1, offset: 0.95 },
          { transform: `${at(dx, dy)} scale(0.5)`, opacity: 0 },
        ],
        { duration: ms('--duration-coin-flight'), delay: ms('--delay-coin-flight') + index * ms('--delay-coin-gap'), easing: easing('--ease-coin-flight') },
        land,
      )
    }
  }

  function miss(): void {
    const glow = element('div', { class: 'miss-glow' })
    layer.append(glow)
    // One rise and fall, so the edge flashes once (WCAG 2.3.1 allows three a second).
    play(glow, [{ opacity: 0 }, { opacity: ms('--miss-glow-peak'), offset: 0.3 }, { opacity: 0 }], { duration: ms('--duration-miss-glow'), delay: ms('--delay-miss-glow'), easing: 'linear' })
  }

  function hop(from: Element, to: Element, marker: HTMLElement, landed: () => void): void {
    const disc = element('span', { class: 'marker-hop' }, marker)
    const start = centre(from)
    const end = centre(to)
    place(disc, start)
    const at = (x: number, y: number) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
    const dx = end.x - start.x
    const dy = end.y - start.y
    play(
      disc,
      [
        { transform: `${at(0, 0)} scale(0.6)`, opacity: 0 },
        { transform: `${at(0, 0)} scale(1)`, opacity: 1, offset: 0.12 },
        { transform: `${at(dx / 2, dy / 2 - 10)} rotate(-10deg)`, opacity: 1, offset: 0.5 },
        { transform: `${at(dx, dy)}`, opacity: 1 },
      ],
      { duration: ms('--duration-marker-hop'), delay: ms('--delay-marker-hop'), easing: easing('--ease-marker-hop') },
      landed,
    )
  }

  function clear(): void {
    generation += 1
    layer.replaceChildren()
  }

  return { element: layer, cheer, flyCoins, miss, hop, clear }
}
