import type { TitleTotals } from '../game/logic/collection.ts'
import type { TravellerId } from '../game/logic/travellers.ts'
import { createAvatar } from '../game/render/avatar.ts'
import { playIcon } from '../game/render/playIcons.ts'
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
  /** The balance on the Shop button. */
  coins: number
  onOpenShop(): void
  /** Less motion asked for: the title shows one still illustration. */
  still: boolean
  /** The chosen traveller in the medal. */
  traveller: TravellerId
}

// Same markup as the static logo in index.html, so the loading screen and the title show the same logo; keep them in sync.
const logoMarkup = `<span class="logo-line">Postcard</span> <span class="logo-line">Trail</span>`

/** The Shop button says the balance: "Shop · (coin) 120", and a screen reader hears it as a sentence. */
export function drawShopButton(button: HTMLElement, coins: number): void {
  button.setAttribute('aria-label', t('title.shopSpoken', { balance: plural('summary.balanceSpoken', coins) }))
  button.replaceChildren(
    t('title.shop'),
    element('span', { class: 'title-shop-dot', 'aria-hidden': 'true' }, ' · '),
    element('span', { class: 'title-shop-balance', 'aria-hidden': 'true' }, playIcon('coin'), String(coins)),
  )
}

/**
 * The title screen in the premium look (docs/design/approved-premium/): on the dark table the traveller's medal, the
 * logo, the illustrations as a postcard with an airmail stamp, the one enamel Play or Continue, the ways to the other
 * screens as enamel tiles with their objects, and the progress on a brass plaque. Shop carries the balance.
 */
export function titleScreen({ totals, playText, onPlay, onOpenLevels, onOpenDaily, onOpenMap, onOpenCollection, onOpenSettings, coins, onOpenShop, still, traveller }: TitleOptions): HTMLElement {
  // The heading keeps its words for a screen reader and the measures of the logo face; the picture shows the logo.
  const logo = element('h1', { class: 'logo' })
  logo.innerHTML = logoMarkup
  logo.prepend(element('img', { class: 'title-logo-art', src: `${import.meta.env.BASE_URL}premium/small/logo.webp`, alt: '', draggable: 'false' }))

  // The traveller tips the hat once when the title opens; a tap leads to the choice of the traveller in settings.
  const avatar = createAvatar({ playSlap: () => undefined, reducedMotion: () => still }, traveller)
  const avatarButton = element('button', { class: 'avatar-button title-avatar', type: 'button', 'data-focus-id': 'title-avatar', 'aria-label': t('play.avatar') }, avatar.element)
  avatarButton.addEventListener('click', onOpenSettings)
  requestAnimationFrame(() => avatar.react('gameEnd'))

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
    const tile = element('button', { class: 'secondary title-tile', type: 'button', 'data-focus-id': focusId }, t(label))
    tile.addEventListener('click', open)
    return tile
  })

  const shop = element('button', { class: 'secondary title-tile title-shop', type: 'button', 'data-focus-id': 'title-shop' })
  drawShopButton(shop, coins)
  shop.addEventListener('click', onOpenShop)
  tiles.push(shop)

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
  const postcard = element('div', { class: 'title-postcard' }, element('div', { class: 'title-postcard-frame' }, titleScene({ still }), element('span', { class: 'title-stamp', 'aria-hidden': 'true' })))
  const panel = element('div', { class: 'title-panel' }, logo, route, play, element('div', { class: 'title-menu' }, ...tiles), progress)
  markMoreContent(panel)

  return element('main', { class: 'title' }, avatarButton, postcard, panel)
}
