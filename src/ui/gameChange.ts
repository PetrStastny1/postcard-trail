import type { GameMode } from '../platform/types.ts'
import { t } from '../i18n/index.ts'
import { element } from './element.ts'
import { windowBar } from './windowBar.ts'

/** The question in the body names the dialog; the bar keeps a short name that fits a narrow phone. */
export const gameChangeTitleId = 'game-change-title'

export interface GameChangeOptions {
  /** The saved game the player would discard: its level, or the daily challenge. */
  savedMode: GameMode
  onKeep(): void
  onDiscard(): void
  onHome(): void
}

/** One saved game per device. Keep and × return to the window the choice came from, Home keeps the game too. */
export function gameChangeWindow({ savedMode, onKeep, onDiscard, onHome }: GameChangeOptions): HTMLElement[] {
  const keep = element('button', { class: 'primary', type: 'button', autofocus: true, 'data-focus-id': 'change-keep' }, t('change.keep'))
  keep.addEventListener('click', onKeep)
  const discard = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'change-discard' }, t('change.discard'))
  discard.addEventListener('click', onDiscard)
  return [
    windowBar({ titleId: 'game-change-bar', title: t('change.bar'), onClose: onKeep, onHome }),
    element(
      'div',
      { class: 'window-body' },
      element(
        'div',
        { class: 'game-change' },
        element('h3', { id: gameChangeTitleId, class: 'game-change-title' }, t(`change.title.${savedMode}`)),
        element('p', { class: 'game-change-text' }, t('change.text')),
        element('div', { class: 'window-actions' }, keep, discard),
      ),
    ),
  ]
}
