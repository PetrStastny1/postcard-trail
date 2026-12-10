import { appearanceItem, type RewardGoal } from '../game/logic/appearances.ts'
import type { CoinBreakdown } from '../game/logic/rewards.ts'
import { playIcon, playIconButton, type PlayIcon } from '../game/render/playIcons.ts'
import { helpTitleId, helpWaitWindow } from '../game/render/helpDialogs.ts'
import { plural, t, type MessageKey } from '../i18n/index.ts'
import { element } from './element.ts'

/** The numbers run up over this long (FEEL § Odměny). */
const countMs = 600

/** What the card shows, and changes when the player doubles the coins. */
export interface CoinCardState {
  coins: CoinBreakdown
  /** The balance read from the save; it includes the coins of this game. */
  balance: number
  /** `null` when everything is bought. */
  goal: RewardGoal | null
}

export interface CoinCardOptions extends CoinCardState {
  /** The coins a rewarded video would add; 0 leaves the button out and keeps no empty place for it. */
  doubleBonus: number
  /** A scene for the thumbnail of a frame appearance. */
  sceneSrc: string
  /** The numbers run up from zero after this many ms; `null` shows the final state at once. */
  runUp: { delayMs: number } | null
  onDouble(): void
  /** With it the goal row is a button to the shop; without it the row only informs. */
  onShop?(itemId: string): void
}

export interface CoinCard {
  element: HTMLElement
  /** The doubling went through: the numbers run up to the new ones, the button turns into "Doubled". */
  showDoubled(state: CoinCardState, animate: boolean): void
  /** Stops numbers still running, for a card that leaves the screen. */
  stopNumbers(): void
}

const markerIcons: Record<string, PlayIcon> = { train: 'train', yacht: 'yacht', 'cable-car': 'cableCar' }

const earnedText = (count: number) => plural('summary.earned', count)

/** The coins of the answers and stars, which a video doubles, and the parts it never doubles. */
function breakdownText(coins: CoinBreakdown): string {
  const answersAndStars = (coins.answers + coins.stars) * (coins.doubled ? 2 : 1)
  const parts: [MessageKey, number][] = [
    ['summary.breakdown.answers', answersAndStars],
    ['summary.breakdown.pieces', coins.pieces],
    ['summary.breakdown.unlock', coins.unlock],
  ]
  return parts
    .filter(([, count]) => count > 0)
    .map(([key, count]) => t(key, { count }))
    .join(' · ')
}

/** The thumbnail of an appearance: the frame around a scene, the marker of the route or the motif of the card. */
function rewardThumb(itemId: string, sceneSrc: string): HTMLElement {
  const { slot } = appearanceItem(itemId)
  const thumb = element('span', { class: 'reward-thumb', 'data-slot': slot, 'data-item': itemId, 'aria-hidden': 'true' })
  if (slot === 'frame') thumb.append(element('img', { src: sceneSrc, alt: '' }))
  else if (slot === 'marker') thumb.append(playIcon(markerIcons[itemId] ?? 'plane'))
  return thumb
}

/**
 * STYLE § Odměny: the coins of this game, the balance, the video that doubles them and the row toward the next reward.
 * The visible numbers run up for the eye; a screen reader gets the final ones, and the change after a doubling.
 */
export function coinCard(options: CoinCardOptions): CoinCard {
  const { sceneSrc, runUp, onDouble, onShop } = options
  let { coins, balance, goal } = options

  const earnedNumber = element('span', { class: 'coins-earned', 'aria-hidden': 'true' })
  const balanceNumber = element('small', { class: 'coins-balance', 'aria-hidden': 'true' })
  const spoken = element('span', { class: 'visually-hidden' })
  const why = element('p', { class: 'coins-why' })
  const announcer = element('span', { class: 'visually-hidden', role: 'status' })
  const action = element('span', { class: 'coins-action' })
  const bar = element('span', { class: 'reward-bar', 'aria-hidden': 'true' }, element('i'))
  const rewardName = element('b')
  const rewardNote = element('small')
  const reward =
    goal === null
      ? null
      : element(
          onShop ? 'button' : 'div',
          { class: 'reward-row', ...(onShop ? { type: 'button', 'data-focus-id': 'summary-shop' } : {}) },
          rewardThumb(goal.itemId, sceneSrc),
          element('span', { class: 'reward-text' }, rewardName, rewardNote),
          bar,
        )
  if (reward && onShop && goal) {
    const itemId = goal.itemId
    reward.addEventListener('click', () => onShop(itemId))
    reward.append(playIcon('arrowRight', 'reward-go'))
  }

  const card = element(
    'section',
    { class: 'summary-coins', 'aria-label': t('summary.coinsCaption') },
    element('div', { class: 'coins-row' }, playIcon('coin', 'coin coins-badge'), element('div', { class: 'coins-sum' }, element('b', {}, earnedNumber), balanceNumber, spoken), action),
    why,
    ...(reward ? [reward] : []),
    announcer,
  )

  const fractionOf = (): number => (goal ? Math.min(1, (goal.price - goal.remainingCoins) / goal.price) : 0)

  function drawAction(bonus: number): void {
    if (coins.doubled) return action.replaceChildren(element('span', { class: 'coins-doubled' }, playIcon('check'), t('summary.doubled')))
    if (bonus === 0) return action.replaceChildren()
    const button = element('button', { class: 'summary-button coins-double', type: 'button', 'data-focus-id': 'summary-double' }, playIcon('clapperboard'), t('summary.double', { count: bonus }))
    button.addEventListener('click', onDouble)
    action.replaceChildren(button)
  }

  function drawGoal(): void {
    if (!reward || !goal) return
    const ready = goal.remainingCoins === 0
    const item = t(`appearance.${goal.itemId}` as MessageKey)
    rewardName.textContent = item
    rewardNote.textContent = ready ? t('summary.reward.ready') : plural('summary.reward.remaining', goal.remainingCoins)
    reward.toggleAttribute('data-ready', ready)
    if (onShop) reward.setAttribute('aria-label', t('summary.reward.toShop') + t('summary.reward.label', { item, coins: Math.min(balance, goal.price), price: goal.price }))
  }

  // What the eye sees now, so a doubling that comes while the numbers run goes on from there.
  let shown = { earned: 0, balance: 0 }
  let barTimer: ReturnType<typeof setTimeout> | undefined
  let frame = 0

  function stopNumbers(): void {
    clearTimeout(barTimer)
    cancelAnimationFrame(frame)
  }

  function drawNumbers(earned: number, shownBalance: number): void {
    shown = { earned, balance: shownBalance }
    earnedNumber.textContent = earnedText(earned)
    balanceNumber.textContent = t('summary.balance', { coins: shownBalance })
  }

  const setFill = (fraction: number) => bar.style.setProperty('--fill', `${Math.round(fraction * 100)}%`)

  function drawFinal(): void {
    stopNumbers()
    drawNumbers(coins.total, balance)
    spoken.textContent = `${earnedText(coins.total)}, ${plural('summary.balanceSpoken', balance)}`
    why.textContent = breakdownText(coins)
    card.dataset.doubled = String(coins.doubled)
    drawGoal()
    setFill(fractionOf())
  }

  /** The numbers and the bar run from the old values to the final ones. */
  function runNumbers(from: { earned: number; balance: number; fraction: number }, delayMs: number): void {
    const to = { earned: coins.total, balance, fraction: fractionOf() }
    drawNumbers(from.earned, from.balance)
    setFill(from.fraction)
    // The bar moves by a CSS transition, so the old width must be laid out before the new one is set.
    void bar.offsetWidth
    barTimer = setTimeout(() => setFill(to.fraction), delayMs)
    const start = performance.now() + delayMs
    const step = (now: number): void => {
      const progress = Math.min(1, Math.max(0, (now - start) / countMs))
      // An ease-out curve like --ease, written out because a script cannot read a timing function.
      const eased = 1 - (1 - progress) ** 3
      drawNumbers(Math.round(from.earned + (to.earned - from.earned) * eased), Math.round(from.balance + (to.balance - from.balance) * eased))
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  drawFinal()
  drawAction(options.doubleBonus)
  if (runUp) {
    const before = Math.max(0, balance - coins.total)
    runNumbers({ earned: 0, balance: before, fraction: goal ? Math.min(1, before / goal.price) : 0 }, runUp.delayMs)
  }

  return {
    element: card,
    showDoubled(next, animate) {
      const previous = { ...shown, fraction: fractionOf() }
      ;({ coins, balance, goal } = next)
      drawFinal()
      drawAction(0)
      card.classList.toggle('is-doubling', animate)
      announcer.textContent = `${t('summary.doubled')}. ${spoken.textContent}`
      if (animate) runNumbers(previous, 0)
    },
    stopNumbers,
  }
}

/** The wait for the video. A spot that never answers gets the way back, which here leads to the summary, not to a game. */
export function doubleWaitWindow({ hung, onBack }: { hung: boolean; onBack(): void }): HTMLElement[] {
  const content = helpWaitWindow({ hung, onBack })
  for (const part of content) {
    const back = part.querySelector<HTMLElement>('[data-focus-id="help-back"]')
    if (back) back.textContent = t('help.unavailable.back')
  }
  return content
}

/**
 * A video that was cancelled or not available: nothing was added and the offer stays on the summary below. The window
 * is built like the help window's (STYLE § Pomoc v nouzi), with its own text.
 */
export function doubleUnavailableWindow({ onBack }: { onBack(): void }): HTMLElement[] {
  const close = playIconButton('close', t('help.unavailable.back'), { class: 'play-icon-button sheet-close', 'data-focus-id': 'window-close' })
  close.addEventListener('click', onBack)
  const back = element('button', { class: 'play-button primary', type: 'button', autofocus: true, 'data-focus-id': 'help-back' }, t('help.unavailable.back'))
  back.addEventListener('click', onBack)
  return [
    element('header', { class: 'sheet-head' }, element('h2', { id: helpTitleId, class: 'sheet-title' }, t('help.unavailable.title')), close),
    element('div', { class: 'sheet-body' }, element('p', { class: 'sheet-text', role: 'status' }, t('summary.unavailable.text')), back),
  ]
}
