import { dailyRewardSeries, type DailyRewardOffer } from '../game/logic/rewards.ts'
import { playIcon, playIconButton } from '../game/render/playIcons.ts'
import { t } from '../i18n/index.ts'
import { countUp } from './countUp.ts'
import { element } from './element.ts'

export const dailyRewardTitleId = 'daily-reward-title'

export interface DailyRewardOptions {
  offer: DailyRewardOffer
  balance: number
  /** The portal shows rewarded videos; without them the window offers only the base. */
  videoOffered: boolean
  /** "Claim": the base of the day. */
  onClaim(): void
  /** × (Escape is the app's): claims like the button, and leaves a window whose day is claimed. */
  onClose(): void
  onVideo(): void
}

/** What the claim of the day paid, in words, and the balance the save now holds. */
export interface DailyClaimShown {
  day: number
  balance: number
  message: string
}

export interface DailyRewardWindow {
  content: HTMLElement[]
  /** The day turned under the open window: the offer of the new one takes the place of the old. */
  showOffer(offer: DailyRewardOffer, balance: number): void
  /** The day is claimed: its cell gets the tick, the line says what was paid, the balance runs up and its two buttons stop. */
  showClaimed(claim: DailyClaimShown, animate: boolean): void
  /** The portal stopped offering videos: the button goes and the base stays. */
  withdrawVideo(): void
  stopNumbers(): void
}

/** Lucide `gift` (ISC), which the day of the 100 coins carries; the shared icon sets have none. */
function giftIcon(): HTMLSpanElement {
  const holder = element('span', { class: 'play-icon daily-gift', 'aria-hidden': 'true' })
  holder.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></svg>'
  return holder
}

type DayState = 'claimed' | 'today' | 'future'

/**
 * STYLE § Denní odměna: the seven days of the series with today's, the base on the main button and the video, which
 * pays double instead of the base. The window is built from the parts of the help window (sheet head, wallet, the
 * coin button), so the two read alike.
 */
export function dailyRewardWindow({ offer, balance, videoOffered, onClaim, onClose, onVideo }: DailyRewardOptions): DailyRewardWindow {
  let stopCount = (): void => undefined
  const balanceAmount = element('span', { class: 'wallet-amount', 'aria-hidden': 'true' }, String(balance))
  const wallet = element('span', { class: 'wallet', role: 'img', 'aria-label': t('help.balance', { coins: balance }) }, playIcon('coin'), balanceAmount)
  const close = playIconButton('close', t('window.close'), { class: 'play-icon-button sheet-close', 'data-focus-id': 'window-close' })
  close.addEventListener('click', onClose)

  const days = dailyRewardSeries.map((_coins, index) => element('li', { class: 'daily-day', 'data-day': String(index + 1) }))
  const dayContent = (cell: HTMLElement, state: DayState): void => {
    const day = Number(cell.dataset.day)
    const coins = dailyRewardSeries[day - 1]
    cell.dataset.state = state
    cell.replaceChildren(
      element('span', { class: 'visually-hidden' }, t(state === 'claimed' ? 'dailyReward.dayClaimed' : state === 'today' ? 'dailyReward.dayToday' : 'dailyReward.dayFuture', { day, coins })),
      ...(state === 'claimed' ? [element('span', { class: 'daily-tick', 'aria-hidden': 'true' }, playIcon('check'))] : []),
      ...(day === dailyRewardSeries.length ? [giftIcon()] : []),
      element(
        'span',
        { class: 'daily-day-body', 'aria-hidden': 'true' },
        element('small', {}, state === 'today' ? t('dailyReward.today') : t('dailyReward.day', { day })),
        element('b', {}, playIcon('coin'), String(coins)),
      ),
    )
  }

  const claimPrice = element('span', { class: 'pay-price' })
  const claim = element('button', { class: 'play-button primary pay daily-claim', type: 'button', autofocus: true, 'data-focus-id': 'daily-claim' }, t('dailyReward.claim'), playIcon('coin'), claimPrice)
  claim.addEventListener('click', onClaim)
  const videoText = element('span')
  const video = videoOffered
    ? element('button', { class: 'play-button video daily-video', type: 'button', 'data-focus-id': 'daily-video' }, playIcon('clapperboard'), videoText)
    : null
  video?.addEventListener('click', onVideo)
  // The line above the week: the series, then what the claim paid. A reader hears it change.
  const line = element('p', { class: 'sheet-sub daily-streak', role: 'status' })

  function showBalance(next: number, animate: boolean): void {
    const previous = Number(balanceAmount.textContent)
    wallet.setAttribute('aria-label', t('help.balance', { coins: next }))
    stopCount()
    if (animate && previous !== next) stopCount = countUp([previous], [next], {}, ([shown]) => (balanceAmount.textContent = String(shown)))
    else balanceAmount.textContent = String(next)
  }

  function drawOffer({ day, coins, videoCoins, nextDayCoins }: DailyRewardOffer): void {
    days.forEach((cell, index) => dayContent(cell, index + 1 < day ? 'claimed' : index + 1 === day ? 'today' : 'future'))
    line.textContent = t('dailyReward.streak', { day, coins: nextDayCoins })
    claimPrice.textContent = String(coins)
    claim.setAttribute('aria-label', t('dailyReward.claimAria', { coins }))
    videoText.textContent = t('dailyReward.video', { coins: videoCoins })
  }
  drawOffer(offer)

  const content = [
    element('header', { class: 'sheet-head' }, element('h2', { id: dailyRewardTitleId, class: 'sheet-title' }, t('dailyReward.title')), wallet, close),
    element(
      'div',
      { class: 'sheet-body daily-body' },
      line,
      element('ol', { class: 'daily-days' }, ...days),
      element('div', { class: 'daily-reward-actions' }, claim, ...(video ? [video] : [])),
    ),
  ]

  return {
    content,
    showOffer(next, balance) {
      drawOffer(next)
      showBalance(balance, false)
    },
    showClaimed({ day, balance, message }, animate) {
      for (const cell of days) {
        const cellDay = Number(cell.dataset.day)
        if (cellDay <= day) dayContent(cell, 'claimed')
        else dayContent(cell, 'future')
        cell.classList.toggle('is-claiming', animate && cellDay === day)
      }
      for (const button of [claim, video]) {
        button?.setAttribute('aria-disabled', 'true')
        button?.setAttribute('data-disabled', '')
      }
      showBalance(balance, animate)
      line.textContent = message
    },
    withdrawVideo: () => video?.remove(),
    stopNumbers: () => stopCount(),
  }
}
