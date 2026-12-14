import type { RewardGoal } from '../game/logic/appearances.ts'
import type { CoinBreakdown } from '../game/logic/rewards.ts'
import { playIcon } from '../game/render/playIcons.ts'
import { plural, t, type MessageKey } from '../i18n/index.ts'
import { appearanceThumb } from './appearanceThumb.ts'
import { countUp } from './countUp.ts'
import { element, icons } from './element.ts'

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
  /** The portal stopped offering videos: the button goes. */
  withdrawDouble(): void
  /** Stops numbers still running, for a card that leaves the screen. */
  stopNumbers(): void
}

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
  // Another tab may buy the goal while the summary shows, so everything in the row is drawn from the current `goal`.
  const reward = element(
    onShop ? 'button' : 'div',
    { class: 'reward-row', ...(onShop ? { type: 'button', 'data-focus-id': 'summary-shop' } : {}) },
    ...(goal ? [appearanceThumb(goal.itemId, sceneSrc)] : []),
    element('span', { class: 'reward-text' }, rewardName, rewardNote),
    bar,
  )
  if (onShop) {
    reward.addEventListener('click', () => {
      if (goal) onShop(goal.itemId)
    })
    const go = element('span', { class: 'play-icon reward-go' })
    go.innerHTML = icons.chevronRight
    reward.append(go)
  }

  const card = element(
    'section',
    { class: 'summary-coins', 'aria-label': t('summary.coinsCaption') },
    element('div', { class: 'coins-row' }, playIcon('coin', 'coin coins-badge'), element('div', { class: 'coins-sum' }, element('b', {}, earnedNumber), balanceNumber, spoken), action),
    why,
    reward,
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
    if (!goal) return reward.remove()
    reward.firstElementChild?.replaceWith(appearanceThumb(goal.itemId, sceneSrc))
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
  let stopCount = (): void => undefined

  function stopNumbers(): void {
    clearTimeout(barTimer)
    stopCount()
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
    stopCount = countUp([from.earned, from.balance], [to.earned, to.balance], { delayMs }, ([earned, shownBalance]) => drawNumbers(earned, shownBalance))
  }

  drawFinal()
  drawAction(options.doubleBonus)
  if (runUp) {
    // The coin bursts out with rays as its numbers start to run (FEEL § Oslavy).
    card.classList.add('is-running-up')
    card.style.setProperty('--coins-run-up-delay', `${runUp.delayMs}ms`)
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
    withdrawDouble: () => drawAction(0),
    stopNumbers,
  }
}
