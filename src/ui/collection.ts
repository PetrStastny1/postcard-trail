import type { Catalog, CatalogCity, Locale } from '../content/types.ts'
import type { CityCard, TitleTotals } from '../game/logic/collection.ts'
import { t } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { markMoreContent } from './moreContent.ts'
import { missingPostcard, stampBadge, stampLines, stampRow } from './stamps.ts'
import { sheetHeader, windowScreen } from './windowBar.ts'

export interface CollectionOptions {
  catalog: Catalog
  /** One card per city in catalog order. */
  cards: CityCard[]
  totals: TitleTotals
  locale: Locale
  /** `returnFocusId` is the card that opened the detail. */
  onOpenCard(cityId: string, returnFocusId: string): void
  onClose(): void
  onHome(): void
}

export const collectionTitleId = 'collection-title'

const postcardSrc = (city: CatalogCity) => `${import.meta.env.BASE_URL}${city.postcard.sceneAsset}`

type CardState = 'missing' | 'postcard' | 'waiting' | 'complete'

function cardState(card: CityCard): CardState {
  if (card.awaitingPostcard) return 'waiting'
  if (!card.pieces.postcard.earned) return 'missing'
  return card.pieces.silver.earned && card.pieces.gold.earned ? 'complete' : 'postcard'
}

/**
 * One card per released city in catalog order: the postcard's illustration once collected (a dashed place until then),
 * the city and its three badges. A card with a stamp but no postcard yet, and a complete card, say so in words on the
 * card, so the state never rests on a symbol; the other states are spoken with the name.
 */
export function collectionScreen({ catalog, cards, totals, locale, onOpenCard, onClose, onHome }: CollectionOptions): HTMLElement {
  const slots = catalog.cities.map((city, index) => {
    const card = cards[index]
    const state = cardState(card)
    const focusId = `collection-card-${city.id}`
    const tagged = state === 'waiting' || state === 'complete'
    const button = element(
      'button',
      { class: 'postcard-card', type: 'button', 'data-focus-id': focusId, 'data-earned': String(card.pieces.postcard.earned), 'data-state': state },
      element(
        'span',
        { class: 'postcard-frame' },
        card.pieces.postcard.earned
          ? element('img', { class: 'postcard-art', src: postcardSrc(city), alt: '', loading: 'lazy' })
          : element('span', { class: 'postcard-blank', 'aria-hidden': 'true' }, icon('mail')),
      ),
      element('span', { class: 'postcard-name' }, city.name[locale]),
      element('span', { class: 'visually-hidden' }, ','),
      stampRow(card),
      // Last, so the name is read first; the card's corner holds it over the picture.
      element('span', { class: tagged ? 'card-tag' : 'visually-hidden', 'data-state': state }, element('span', { class: 'visually-hidden' }, ', '), ...(state === 'complete' ? [icon('check', { 'aria-hidden': 'true' })] : []), t(`collection.state.${state}`)),
    )
    button.addEventListener('click', () => onOpenCard(city.id, focusId))
    return element('li', { class: 'postcard-slot' }, button)
  })
  // The postcards scroll in their own panel under the count, so the screen itself never scrolls (Petr, 14. 12. 2026).
  const grid = element('ul', { class: 'postcard-grid' }, ...slots)
  markMoreContent(grid, { ring: false })
  return windowScreen({
    className: 'collection-screen',
    titleId: collectionTitleId,
    title: t('collection.title'),
    onClose,
    onHome,
    content: [
      element(
        'div',
        { class: 'screen-card collection-head' },
        element('p', { class: 'collection-count' }, t('collection.count', { postcards: totals.postcards, cities: totals.cities, pieces: totals.pieces, maxPieces: totals.maxPieces })),
        element(
          'p',
          { class: 'collection-rules' },
          stampBadge('postcard', true),
          ` ${t('collection.rulePostcard')} `,
          stampBadge('silver', true),
          ` ${t('collection.ruleSilver')} `,
          stampBadge('gold', true),
          ` ${t('collection.ruleGold')}`,
        ),
      ),
      grid,
    ],
  })
}

export const postcardTitleId = 'postcard-title'

export interface PostcardOptions {
  city: CatalogCity
  card: CityCard
  locale: Locale
  onClose(): void
  onHome(): void
}

/**
 * The card detail: the postcard's illustration with the sentence of its stop once that stop was played (it may be an
 * Expert question, whose sentence would give the answer away), and the postcard and stamps with their conditions.
 */
export function postcardWindow({ city, card, locale, onClose, onHome }: PostcardOptions): HTMLElement[] {
  const earned = card.pieces.postcard.earned
  const art = earned ? element('img', { class: 'postcard-art', src: postcardSrc(city), alt: city.name[locale] }) : missingPostcard()
  let sentence: HTMLElement[] = []
  if (earned) {
    sentence = [
      card.sentenceRevealed
        ? element('p', { class: 'postcard-sentence' }, city.postcard.sentence[locale])
        : element('p', { class: 'postcard-sentence is-waiting' }, t('collection.waiting')),
    ]
  } else if (card.awaitingPostcard) {
    sentence = [element('p', { class: 'postcard-sentence is-waiting' }, t('collection.awaitingPostcard'))]
  }
  const body = element('div', { class: 'window-body' }, element('div', { class: 'card-detail' }, element('div', { class: 'card-figure' }, art), element('div', { class: 'card-info' }, ...sentence, stampLines(card))))
  markMoreContent(body)
  return [sheetHeader({ titleId: postcardTitleId, title: city.name[locale], onClose, onHome }), body]
}
