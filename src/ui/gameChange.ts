import type { GameMode } from '../platform/types.ts'
import { t } from '../i18n/index.ts'
import { element } from './element.ts'
import { markMoreContent } from './moreContent.ts'
import { sheetHeader } from './windowBar.ts'

/** The question in the body names the dialog; the bar keeps a short name that fits a narrow phone. */
export const gameChangeTitleId = 'game-change-title'

export interface GameChangeOptions {
  /** The saved game the player would discard: its level, or the daily challenge. */
  savedMode: GameMode
  /** The question the saved game waits at, from 1, and its number of questions. */
  savedQuestion: number
  savedTotal: number
  /** The game the player wants to start instead. */
  newMode: GameMode
  onKeep(): void
  onDiscard(): void
  onHome(): void
}

/** One saved game per device. Keep and × return to the window the choice came from, Home keeps the game too. */
export function gameChangeWindow({ savedMode, savedQuestion, savedTotal, newMode, onKeep, onDiscard, onHome }: GameChangeOptions): HTMLElement[] {
  const keep = element('button', { class: 'primary', type: 'button', autofocus: true, 'data-focus-id': 'change-keep' }, t('change.keep'))
  keep.addEventListener('click', onKeep)
  const discard = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'change-discard' }, t(`change.start.${newMode}`))
  discard.addEventListener('click', onDiscard)
  const body = element(
    'div',
    { class: 'window-body' },
    element(
      'div',
      { class: 'game-change' },
      element('h3', { id: gameChangeTitleId, class: 'game-change-title' }, t(`change.title.${savedMode}`)),
      element('p', { class: 'game-change-text' }, t(`change.state.${savedMode}`, { question: savedQuestion, total: savedTotal }), ' ', t('change.text')),
      element('div', { class: 'window-actions' }, keep, discard),
    ),
  )
  markMoreContent(body)
  return [sheetHeader({ titleId: 'game-change-bar', title: t('change.bar'), onClose: onKeep, onHome, focusClose: false }), body]
}
