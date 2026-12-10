import { plural, t, type MessageKey } from '../../i18n/index.ts'
import { element } from '../../ui/element.ts'
import type { LifelineKind } from '../../platform/types.ts'
import { playIcon, playIconButton } from './playIcons.ts'

export const helpTitleId = 'help-title'

export interface HelpOfferHandlers {
  help: LifelineKind
  /** The wallet shown in the header, read from the save when the window opens. */
  balance: number
  price: number
  /** Present only when the portal offers rewarded videos. */
  onVideo: (() => void) | null
  onPay(): void
  /** × and Escape: back to the game, or to the pause for the skip. */
  onClose(): void
}

/** The sheet header every help window has: the name, the balance when it matters, and × in a mist button. */
function sheetHeader(title: string, onClose: () => void, closeLabel: string, balance?: number): HTMLElement {
  const close = playIconButton('close', closeLabel, { class: 'play-icon-button sheet-close', 'data-focus-id': 'window-close' })
  close.addEventListener('click', onClose)
  const wallet =
    balance === undefined
      ? []
      : [
          element(
            'span',
            { class: 'wallet', role: 'img', 'aria-label': t('help.balance', { coins: balance }) },
            playIcon('coin'),
            element('span', { class: 'wallet-amount', 'aria-hidden': 'true' }, String(balance)),
          ),
        ]
  return element('header', { class: 'sheet-head' }, element('h2', { id: helpTitleId, class: 'sheet-title' }, title), ...wallet, close)
}

/** The wallet number in an open offer window counts down to the new balance after a payment. */
export function setWalletAmount(dialog: ParentNode, coins: number): void {
  const amount = dialog.querySelector('.wallet-amount')
  if (amount) amount.textContent = String(coins)
}

/**
 * STYLE § Pomoc v nouzi: the sentence, the plain way for coins first and the video below it, which is left out where
 * the portal shows no ads. Without coins the main button is disabled and says how many are missing.
 */
export function helpOfferWindow({ help, balance, price, onVideo, onPay, onClose }: HelpOfferHandlers): HTMLElement[] {
  const missing = Math.max(0, price - balance)
  const pay = element('button', { class: 'play-button primary pay', type: 'button', 'data-focus-id': 'help-pay' })
  if (missing === 0) {
    pay.append(element('span', {}, t(`help.pay.${help === 'skipVideo' ? 'skip' : help}` as MessageKey)), playIcon('coin'), element('span', { class: 'pay-price' }, String(price)))
    pay.setAttribute('aria-label', t(`help.payLabel.${help === 'skipVideo' ? 'skip' : help}` as MessageKey, { price }))
    pay.autofocus = true
    pay.addEventListener('click', onPay)
  } else {
    pay.disabled = true
    pay.textContent = plural('help.missing', missing)
  }
  const kind = help === 'skipVideo' ? 'skip' : help
  const actions = [pay]
  if (onVideo) {
    const video = element('button', { class: 'play-button video', type: 'button', 'data-focus-id': 'help-video' }, playIcon('clapperboard'), t(`help.video.${kind}` as MessageKey))
    video.addEventListener('click', onVideo)
    actions.push(video)
  }
  return [
    sheetHeader(t(`help.${kind}.title` as MessageKey), onClose, help === 'skipVideo' ? t('help.backToPause') : t('help.back'), balance),
    element('div', { class: 'sheet-body' }, element('p', { class: 'sheet-text' }, t(`help.${kind}.text` as MessageKey)), ...actions),
  ]
}

/**
 * Input is blocked while the spot is requested and plays, so the window has neither × nor Escape: a glass chip over the
 * dimmed game says that the video loads. Only a spot that never answers gets the quiet way back (decision in LOG.md);
 * its row is kept empty until then, so the chip does not jump when it appears.
 */
export function helpWaitWindow({ hung, onBack }: { hung: boolean; onBack(): void }): HTMLElement[] {
  const status = element(
    'p',
    { class: 'help-wait-text', role: 'status', tabindex: '-1', 'data-focus-id': 'help-wait' },
    element('span', { class: 'help-wait-spinner', 'aria-hidden': 'true' }, playIcon('timer')),
    t('help.loading'),
  )
  const back = element('button', { class: 'play-button', type: 'button', 'data-focus-id': 'help-back' }, t('help.back'))
  back.addEventListener('click', onBack)
  return [
    element('h2', { id: helpTitleId, class: 'visually-hidden' }, t('help.loading')),
    element('div', { class: 'help-wait' }, status, element('div', { class: 'help-wait-actions' }, ...(hung ? [back] : []))),
  ]
}

/** A spot that was cancelled or not available: the question and the help stay, and nothing was taken. */
export function helpUnavailableWindow({ onBack }: { onBack(): void }): HTMLElement[] {
  const back = element('button', { class: 'play-button primary', type: 'button', autofocus: true, 'data-focus-id': 'help-back' }, t('help.unavailable.back'))
  back.addEventListener('click', onBack)
  return [
    sheetHeader(t('help.unavailable.title'), onBack, t('help.unavailable.back')),
    element('div', { class: 'sheet-body' }, element('p', { class: 'sheet-text', role: 'status' }, t('help.unavailable.text')), back),
  ]
}
