import { t } from '../i18n/index.ts'
import { element, iconButton } from './element.ts'
import { markMoreContent } from './moreContent.ts'

export interface WindowBarOptions {
  titleId: string
  title: string
  onClose(): void
  onHome(): void
  /** The bar of a window over the game: glass buttons and a glass pill for the name (STYLE § Rozvržení, zoom). */
  glass?: boolean
}

/** The top bar every window except the title screen has: × on the left, the name, Home on the right. */
export function windowBar({ titleId, title, onClose, onHome, glass = false }: WindowBarOptions): HTMLElement {
  const close = iconButton('close', t('window.close'), { 'data-focus-id': 'window-close' })
  close.addEventListener('click', onClose)
  const home = element('button', { class: 'window-home', type: 'button', 'data-focus-id': 'window-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  return element('header', { class: glass ? 'window-bar window-bar-glass' : 'window-bar' }, close, element('h2', { id: titleId, class: 'window-title' }, title), home)
}

export interface WindowScreenOptions extends WindowBarOptions {
  /** Extra class on the screen, e.g. for its own layout. */
  className: string
  content: HTMLElement[]
}

/** A window that fills the screen slot: the bar stays at the top and the body scrolls under it. */
export function windowScreen({ className, content, ...bar }: WindowScreenOptions): HTMLElement {
  const body = element('div', { class: 'window-body' }, ...content)
  markMoreContent(body)
  return element('div', { class: `window-screen ${className}` }, windowBar(bar), body)
}
