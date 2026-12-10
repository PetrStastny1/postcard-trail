import { dailyRewardSeries, type DailyRewardOffer } from '../game/logic/rewards.ts'
import { playIcon, playIconButton } from '../game/render/playIcons.ts'
import { plural, t } from '../i18n/index.ts'
import { countUp } from './countUp.ts'
import { element } from './element.ts'

export const dailyRewardTitleId = 'daily-reward-title'

export interface DailyRewardOptions {
  offer: DailyRewardOffer
  balance: number
  /** The portal shows rewarded videos; without them the window offers only the base. */
  videoOffered: boolean
  /** "Claim" and × (Escape is the app's): the base of the day. */
  onClaim(): void
  onVideo(): void
}

/** What a claim paid (0 when another tab claimed the day first) and what the save now holds. */
export interface DailyClaimShown {
  day: number
  coins: number
  balance: number
}

export interface DailyRewardWindow {
  content: HTMLElement[]
  /** The day is claimed: its cell gets the tick, the balance runs up and the buttons stop. */
  showClaimed(claim: DailyClaimShown, animate: boolean): void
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
export function dailyRewardWindow({ offer, balance, videoOffered, onClaim, onVideo }: DailyRewardOptions): DailyRewardWindow {
  let stopCount = (): void => undefined
  const balanceAmount = element('span', { class: 'wallet-amount', 'aria-hidden': 'true' }, String(balance))
  const wallet = element('span', { class: 'wallet', role: 'img', 'aria-label': t('help.balance', { coins: balance }) }, playIcon('coin'), balanceAmount)
  const close = playIconButton('close', t('window.close'), { class: 'play-icon-button sheet-close', 'data-focus-id': 'window-close' })
  close.addEventListener('click', onClaim)

  const days = dailyRewardSeries.map((_coins, index) => element('li', { class: 'daily-day', 'data-day': String(index + 1) }))
  const dayContent = (cell: HTMLElement, state: DayState): void => {
    const day = Number(cell.dataset.day)
    const coins = dailyRewardSeries[day - 1]
    cell.dataset.state = state
    cell.setAttribute('role', 'img')
    cell.setAttribute('aria-label', t(state === 'claimed' ? 'dailyReward.dayClaimed' : state === 'today' ? 'dailyReward.dayToday' : 'dailyReward.dayFuture', { day, coins }))
    cell.replaceChildren(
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
  days.forEach((cell, index) => dayContent(cell, index + 1 < offer.day ? 'claimed' : index + 1 === offer.day ? 'today' : 'future'))

  const claim = element('button', { class: 'play-button primary pay daily-claim', type: 'button', autofocus: true, 'data-focus-id': 'daily-claim' }, t('dailyReward.claim'), playIcon('coin'), element('span', { class: 'pay-price' }, String(offer.coins)))
  claim.setAttribute('aria-label', t('dailyReward.claimLabel', { coins: offer.coins }))
  claim.addEventListener('click', onClaim)
  const video = videoOffered
    ? element('button', { class: 'play-button video daily-video', type: 'button', 'data-focus-id': 'daily-video' }, playIcon('clapperboard'), t('dailyReward.video', { coins: offer.videoCoins }))
    : null
  video?.addEventListener('click', onVideo)
  const announcer = element('p', { class: 'visually-hidden', role: 'status' })

  const content = [
    element('header', { class: 'sheet-head' }, element('h2', { id: dailyRewardTitleId, class: 'sheet-title' }, t('dailyReward.title')), wallet, close),
    element(
      'div',
      { class: 'sheet-body daily-body' },
      element('p', { class: 'sheet-sub daily-streak' }, t('dailyReward.streak', { day: offer.day, coins: offer.nextDayCoins })),
      element('ol', { class: 'daily-days' }, ...days),
      element('div', { class: 'daily-actions' }, claim, ...(video ? [video] : [])),
      announcer,
    ),
  ]

  return {
    content,
    showClaimed({ day, coins, balance: next }, animate) {
      const previous = Number(balanceAmount.textContent)
      for (const cell of days) {
        const cellDay = Number(cell.dataset.day)
        if (cellDay <= day) dayContent(cell, 'claimed')
        else dayContent(cell, 'future')
        cell.classList.toggle('is-claiming', animate && cellDay === day)
      }
      for (const button of [claim, video, close]) {
        button?.setAttribute('aria-disabled', 'true')
        button?.setAttribute('data-disabled', '')
      }
      wallet.setAttribute('aria-label', t('help.balance', { coins: next }))
      stopCount()
      if (animate && previous !== next) stopCount = countUp([previous], [next], {}, ([shown]) => (balanceAmount.textContent = String(shown)))
      else balanceAmount.textContent = String(next)
      // A day another tab claimed first adds nothing here; only the real balance is told.
      announcer.textContent = [coins > 0 ? t('dailyReward.claimed', { coins }) : '', plural('summary.balanceSpoken', next)].filter(Boolean).join(' ')
    },
    stopNumbers: () => stopCount(),
  }
}
