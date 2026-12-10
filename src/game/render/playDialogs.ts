import { t } from '../../i18n/index.ts'
import { element } from '../../ui/element.ts'
import { windowBar } from '../../ui/windowBar.ts'
import { playIcon, playIconButton } from './playIcons.ts'

export const pauseTitleId = 'pause-title'
export const zoomTitleId = 'zoom-title'
export const elsewhereTitleId = 'elsewhere-title'

export interface PauseHandlers {
  /** Where the game stands, without the city: "Easy game · question 3 of 10". */
  position: string
  onContinue(): void
  onSettings(): void
  onHome(): void
  /** Present while the question can be skipped: from the third question, once per game. */
  onSkip: (() => void) | null
}

/** The sheet header of the pause and the other small windows: the title in the serif and × in a mist button. */
function sheetHeader(titleId: string, title: string, onClose: () => void, closeLabel: string): HTMLElement {
  const close = playIconButton('close', closeLabel, { class: 'play-icon-button sheet-close', 'data-focus-id': 'window-close' })
  close.addEventListener('click', onClose)
  return element('header', { class: 'sheet-head' }, element('h2', { id: titleId, class: 'sheet-title' }, title), close)
}

/** The pause window: × and Continue go back to the question, Home saves and leaves. */
export function pauseWindow({ position, onContinue, onSettings, onHome, onSkip }: PauseHandlers): HTMLElement[] {
  const resume = element('button', { class: 'play-button primary', type: 'button', autofocus: true, 'data-focus-id': 'pause-continue' }, t('pause.continue'))
  resume.addEventListener('click', onContinue)
  const settings = element('button', { class: 'play-button', type: 'button', 'data-focus-id': 'pause-settings' }, t('pause.settings'))
  settings.addEventListener('click', onSettings)
  const home = element('button', { class: 'play-button', type: 'button', 'data-focus-id': 'pause-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  const actions = [element('p', { class: 'sheet-sub' }, position), resume]
  if (onSkip) {
    const skip = element('button', { class: 'play-button pause-skip', type: 'button', 'data-focus-id': 'pause-skip' }, t('pause.skip'), playIcon('arrowRight'))
    skip.addEventListener('click', onSkip)
    actions.push(skip)
  }
  actions.push(element('div', { class: 'sheet-pair' }, settings, home))
  return [sheetHeader(pauseTitleId, t('pause.title'), onContinue, t('pause.continue')), element('div', { class: 'sheet-body' }, ...actions)]
}

/** The scene over the whole available area; × and Escape return to the same question, Home saves and leaves. */
export function zoomWindow({ image, caption, onClose, onHome }: { image: HTMLImageElement; caption: string | null; onClose(): void; onHome(): void }): HTMLElement[] {
  const enlarged = image.cloneNode() as HTMLImageElement
  enlarged.className = 'zoom-art'
  return [
    windowBar({ titleId: zoomTitleId, title: t('zoom.title'), onClose, onHome, glass: true }),
    element(
      'figure',
      { class: 'zoom-scene' },
      enlarged,
      ...(caption === null ? [] : [element('figcaption', { class: 'scene-caption', 'aria-hidden': 'true' }, caption)]),
    ),
  ]
}

/** Another tab resumed the run: this tab stops and only offers the way home. */
export function elsewhereWindow({ onHome }: { onHome(): void }): HTMLElement[] {
  const home = element('button', { class: 'play-button primary', type: 'button', autofocus: true, 'data-focus-id': 'elsewhere-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  return [
    sheetHeader(elsewhereTitleId, t('elsewhere.title'), onHome, t('window.home')),
    element('div', { class: 'sheet-body' }, element('p', { class: 'sheet-text' }, t('elsewhere.text')), home),
  ]
}
