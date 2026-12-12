import { helpTitleId, helpWaitWindow } from '../game/render/helpDialogs.ts'
import { playIconButton } from '../game/render/playIcons.ts'
import { t, type MessageKey } from '../i18n/index.ts'
import { element } from './element.ts'

/** The wait for a rewarded video. A spot that never answers gets the way back, which leads to the screen below. */
export function videoWaitWindow({ hung, onBack }: { hung: boolean; onBack(): void }): HTMLElement[] {
  const content = helpWaitWindow({ hung, onBack })
  for (const part of content) {
    const back = part.querySelector<HTMLElement>('[data-focus-id="help-back"]')
    if (back) back.textContent = t('help.unavailable.back')
  }
  return content
}

/**
 * A video that was cancelled or not available: nothing was added and the offer stays below. The window is built like
 * the help window's (STYLE § Pomoc v nouzi); `text` says what the screen below still offers.
 */
export function videoUnavailableWindow({ text, onBack }: { text: MessageKey; onBack(): void }): HTMLElement[] {
  const close = playIconButton('close', t('help.unavailable.back'), { class: 'play-icon-button sheet-close', 'data-focus-id': 'window-close' })
  close.addEventListener('click', onBack)
  const back = element('button', { class: 'play-button primary', type: 'button', autofocus: true, 'data-focus-id': 'help-back' }, t('help.unavailable.back'))
  back.addEventListener('click', onBack)
  return [
    element('header', { class: 'sheet-head' }, element('h2', { id: helpTitleId, class: 'sheet-title' }, t('help.unavailable.title')), close),
    element('div', { class: 'sheet-body' }, element('p', { class: 'sheet-text', role: 'status' }, t(text)), back),
  ]
}
