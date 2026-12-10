import type { TitleTotals } from '../game/logic/collection.ts'
import { plural, t } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { markMoreContent } from './moreContent.ts'
import { titleScene } from './titleScene.ts'

export interface TitleOptions {
  totals: TitleTotals
  /** "Play · Easy", or "Continue · Hard 4/10" with a saved game. */
  playText: string
  onPlay(): void
  onOpenLevels(): void
  onOpenDaily(): void
  onOpenMap(): void
  onOpenCollection(): void
  onOpenSettings(): void
  /** Less motion asked for: the title shows one still illustration. */
  still: boolean
}

// Same markup as the static logo in index.html, so the loading screen and the title show the same logo; keep them in sync.
const logoMarkup = `<span class="logo-line">Postcard</span> <span class="logo-line">Trail</span>`

/**
 * The title screen: the illustrations across the whole screen, and on a glass panel the logo, the one filled Play or
 * Continue, the ways to the other screens and the progress. The grid has room for a sixth button, Shop, in the last place.
 */
export function titleScreen({ totals, playText, onPlay, onOpenLevels, onOpenDaily, onOpenMap, onOpenCollection, onOpenSettings, still }: TitleOptions): HTMLElement {
  const logo = element('h1', { class: 'logo' })
  logo.innerHTML = logoMarkup

  const play = element('button', { class: 'primary title-play', type: 'button', 'data-focus-id': 'title-play' }, playText)
  play.addEventListener('click', onPlay)
  const tiles = (
    [
      ['title-levels', 'title.levels', onOpenLevels],
      ['title-daily', 'title.daily', onOpenDaily],
      ['title-map', 'title.map', onOpenMap],
      ['title-collection', 'title.collection', onOpenCollection],
      ['title-settings', 'title.settings', onOpenSettings],
    ] as const
  ).map(([focusId, label, open]) => {
    const tile = element('button', { class: 'secondary', type: 'button', 'data-focus-id': focusId }, t(label))
    tile.addEventListener('click', open)
    return tile
  })

  const fact = (shown: string | (Node | string)[], spoken: string) =>
    element('li', {}, element('span', { class: 'title-fact', 'aria-hidden': 'true' }, ...(typeof shown === 'string' ? [shown] : shown)), element('span', { class: 'visually-hidden' }, spoken))
  const progress = element(
    'ul',
    { class: 'title-progress', 'aria-label': t('title.progress') },
    fact(t('title.postcards', { count: totals.postcards, total: totals.cities }), t('title.postcardsSpoken', { count: totals.postcards, total: totals.cities })),
    fact(t('title.pieces', { count: totals.pieces, total: totals.maxPieces }), t('title.piecesSpoken', { count: totals.pieces, total: totals.maxPieces })),
    fact([icon('star', { class: 'title-star' }), t('title.stars', { stars: totals.stars })], plural('title.starsSpoken', totals.stars)),
    element('li', { class: 'title-streak' }, icon('flame', { class: 'title-flame' }), plural('title.streak', totals.dailyStreak)),
  )

  // The panel scrolls on its own when a short viewport cannot hold it.
  const route = element('span', { class: 'title-route', 'aria-hidden': 'true' }, icon('plane'))
  const panel = element('div', { class: 'title-panel' }, logo, route, play, element('div', { class: 'title-menu' }, ...tiles), progress)
  markMoreContent(panel)

  return element('main', { class: 'title' }, titleScene({ still }), panel)
}
