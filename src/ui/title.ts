import type { TitleTotals } from '../game/logic/collection.ts'
import { plural, t } from '../i18n/index.ts'
import { element } from './element.ts'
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
}

// Same markup as the static logo in index.html, so the loading screen and the title show the same logo; keep them in sync.
const logoMarkup = `<svg class="logo-arc" viewBox="0 0 240 60" aria-hidden="true"><path d="M12 56 Q120 -22 228 56" /></svg>
<span class="logo-line">Postcard</span> <span class="logo-line">Trail</span>`

/** The title screen: the one filled Play or Continue, the ways to the other screens and the progress in a grid. */
export function titleScreen({ totals, playText, onPlay, onOpenLevels, onOpenDaily, onOpenMap, onOpenCollection, onOpenSettings }: TitleOptions): HTMLElement {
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

  const fact = (shown: string, spoken: string) =>
    element('li', {}, element('span', { 'aria-hidden': 'true' }, shown), element('span', { class: 'visually-hidden' }, spoken))
  const progress = element(
    'ul',
    { class: 'title-progress', 'aria-label': t('title.progress') },
    fact(t('title.postcards', { count: totals.postcards, total: totals.cities }), t('title.postcardsSpoken', { count: totals.postcards, total: totals.cities })),
    fact(t('title.pieces', { count: totals.pieces, total: totals.maxPieces }), t('title.piecesSpoken', { count: totals.pieces, total: totals.maxPieces })),
    fact(t('title.stars', { stars: totals.stars }), plural('title.starsSpoken', totals.stars)),
    element('li', {}, plural('title.streak', totals.dailyStreak)),
  )

  // In landscape the panel scrolls on its own when a short viewport cannot hold it; the progress stays outside it, so
  // on a short landscape screen it can stand under the scene.
  const panel = element('div', { class: 'title-panel' }, play, element('div', { class: 'title-menu' }, ...tiles))
  markMoreContent(panel)

  return element('main', { class: 'title' }, logo, titleScene(), panel, progress)
}
