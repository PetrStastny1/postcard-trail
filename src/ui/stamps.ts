import { collectionPieces, correctPerPiece, type CityCard, type CollectionPiece } from '../game/logic/collection.ts'
import { t } from '../i18n/index.ts'
import { element, icon } from './element.ts'

/** The postcard or a stamp as a round badge: filled once collected, dashed until then. Decorative; text carries the state. */
export function stampBadge(piece: CollectionPiece, earned: boolean): HTMLSpanElement {
  return icon(piece === 'postcard' ? 'mail' : 'award', { class: 'stamp', 'data-piece': piece, 'data-earned': String(earned), 'aria-hidden': 'true' })
}

/** What a city has, for a screen reader: "has: postcard, silver", or that it has nothing yet. */
export function piecesSpoken(card: CityCard): string {
  const owned = collectionPieces.filter((piece) => card.pieces[piece].earned).map((piece) => t(`piece.short.${piece}`))
  return owned.length === 0 ? t('stamps.none') : t('stamps.has', { pieces: owned.join(', ') })
}

/** The three badges of a city in a row for the eye, and as words for a screen reader. */
export function stampRow(card: CityCard): HTMLSpanElement {
  return element(
    'span',
    { class: 'stamp-row' },
    element('span', { class: 'stamp-row-icons', 'aria-hidden': 'true' }, ...collectionPieces.map((piece) => stampBadge(piece, card.pieces[piece].earned))),
    element('span', { class: 'visually-hidden' }, piecesSpoken(card)),
  )
}

/** The postcard and the two stamps with their condition and their state, "collected" or "x/2". */
export function stampLines(card: CityCard): HTMLUListElement {
  return element(
    'ul',
    { class: 'stamp-lines' },
    ...collectionPieces.map((piece) => {
      const progress = card.pieces[piece]
      return element(
        'li',
        { class: 'stamp-line', 'data-earned': String(progress.earned) },
        stampBadge(piece, progress.earned),
        element('span', { class: 'stamp-line-name' }, t(`piece.${piece}`)),
        element(
          'span',
          { class: 'stamp-line-count' },
          element('span', { class: 'visually-hidden' }, ', '),
          ...(progress.earned ? [icon('check', { 'aria-hidden': 'true' }), t('piece.earned')] : [t('result.outOf', { count: progress.correct, total: correctPerPiece })]),
        ),
        element('span', { class: 'stamp-line-condition' }, element('span', { class: 'visually-hidden' }, ', '), t(`stamps.condition.${piece}`)),
      )
    }),
  )
}

/** The dashed place of a postcard the player has not collected yet. */
export function missingPostcard(): HTMLSpanElement {
  return element('span', { class: 'postcard-blank-large' }, icon('mail', { class: 'postcard-blank-icon', 'aria-hidden': 'true' }), element('span', {}, t('city.postcardMissing')))
}
