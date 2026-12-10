import { t } from '../i18n/index.ts'
import { element, iconButton } from './element.ts'
import { markMoreContent } from './moreContent.ts'

export interface WindowBarOptions {
  titleId: string
  title: string
  onClose(): void
  onHome(): void
  /** Every bar is glass now; the zoom window of the game still passes it, so it stays accepted until that call is cleaned up. */
  glass?: boolean
}

/** The glass bar of a screen or of the zoom over the game: × on the left, the name in a pill, Home on the right. */
export function windowBar({ titleId, title, onClose, onHome }: WindowBarOptions): HTMLElement {
  const close = iconButton('close', t('window.close'), { 'data-focus-id': 'window-close' })
  close.addEventListener('click', onClose)
  const home = element('button', { class: 'window-home', type: 'button', 'data-focus-id': 'window-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  return element('header', { class: 'window-bar window-bar-glass' }, close, element('h2', { id: titleId, class: 'window-title' }, title), home)
}

export interface SheetHeaderOptions extends Omit<WindowBarOptions, 'glass'> {
  /** A window that has Home in its body (pause, "Game paused") leaves it out of the head. */
  withHome?: boolean
  /** × takes the focus when the window opens, as the first control did before Home moved ahead of it. A window whose body has its own `autofocus` sets this to false. */
  focusClose?: boolean
}

/** The head of a window over a screen: the name in the serif, then Home and × in mist buttons. */
export function sheetHeader({ titleId, title, onClose, onHome, withHome = true, focusClose = true }: SheetHeaderOptions): HTMLElement {
  const close = iconButton('close', t('window.close'), { 'data-focus-id': 'window-close', autofocus: focusClose })
  close.addEventListener('click', onClose)
  const home = element('button', { class: 'window-home', type: 'button', 'data-focus-id': 'window-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  return element('header', { class: 'sheet-head' }, element('h2', { id: titleId, class: 'sheet-title' }, title), ...(withHome ? [home] : []), close)
}

export interface WindowScreenOptions extends WindowBarOptions {
  /** Extra class on the screen, e.g. for its own layout. */
  className: string
  content: HTMLElement[]
}

/** A screen over the blurred title picture: the bar stays at the top and the body scrolls under it. */
export function windowScreen({ className, content, ...bar }: WindowScreenOptions): HTMLElement {
  const body = element('div', { class: 'window-body' }, ...content)
  markMoreContent(body)
  return element('div', { class: `window-screen ${className}` }, windowBar(bar), body)
}
