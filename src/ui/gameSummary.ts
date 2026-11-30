import type { Catalog, CatalogCity, Locale } from '../content/types.ts'
import type { GameSummary } from '../game/logic/collection.ts'
import { levelTimeLimitMs } from '../game/logic/game.ts'
import { plural, t } from '../i18n/index.ts'
import { element, icon, icons } from './element.ts'
import { starRating } from './stars.ts'
import { windowScreen } from './windowBar.ts'

export interface GameSummaryOptions {
  summary: GameSummary
  catalog: Catalog
  /** Day streak, shown for the daily challenge only. */
  dailyStreak: number
  locale: Locale
  /** "Next game" of a level game, "Play · level" after the daily challenge. */
  nextLabel: string
  onNext(): void
  onLevels(): void
  onCollection(): void
  onClose(): void
  onHome(): void
}

export const gameSummaryTitleId = 'game-summary-title'

const postcardSrc = (city: CatalogCity) => `${import.meta.env.BASE_URL}${city.postcard.sceneAsset}`

/**
 * The summary after the last Next of a level game or the daily challenge: the score and stars, the best answer streak,
 * the cities right and wrong in two columns, the pieces this game added, an unlocked level, the nearest collection goals
 * and the one filled "Next game" in a pinned row.
 */
export function gameSummaryScreen(options: GameSummaryOptions): HTMLElement {
  const { summary, catalog, locale } = options
  const cityName = (cityId: string) => (catalog.cities.find((city) => city.id === cityId) as CatalogCity).name[locale]
  const daily = summary.kind === 'daily'

  const score = element(
    'p',
    { class: 'summary-score' },
    element('span', { class: 'summary-score-value' }, t('result.outOf', { count: summary.correct, total: summary.questionCount })),
    ...(summary.stars === null ? [] : [' ', starRating(summary.stars)]),
  )
  const stat = (label: string, value: string) => element('div', {}, element('dt', {}, label), element('dd', {}, value))
  const stats = element(
    'dl',
    { class: 'summary-stats' },
    summary.level === null ? stat(t('daily.streak'), plural('daily.days', options.dailyStreak)) : stat(t('summary.level'), t(`play.difficulty.${summary.level}`)),
    stat(t('summary.bestStreak'), String(summary.bestStreak)),
  )
  const unlocked =
    summary.newlyUnlockedLevel === null
      ? []
      : [
          element(
            'p',
            { class: 'summary-unlocked' },
            element(
              'span',
              { class: 'summary-unlocked-text' },
              element('span', {}, icon('check', { class: 'summary-unlocked-icon' }), t('summary.unlocked', { level: t(`play.difficulty.${summary.newlyUnlockedLevel}`) })),
              ' ',
              element('span', {}, t('summary.unlockedTime', { seconds: levelTimeLimitMs(summary.newlyUnlockedLevel) / 1000 })),
            ),
          ),
        ]
  const note = daily ? [element('p', { class: 'summary-note' }, t('summary.dailyNote'))] : []

  const cities = element(
    'ol',
    { class: 'result-cities', 'aria-label': t(daily ? 'summary.dailyCities' : 'summary.cities') },
    ...summary.questions.map(({ cityId, outcome }) => {
      const right = outcome === 'correct'
      return element(
        'li',
        { class: 'result-city', 'data-correct': String(right) },
        icon(right ? 'check' : 'close', { class: 'result-city-icon' }),
        element('span', {}, cityName(cityId)),
        element('span', { class: 'visually-hidden' }, t(right ? 'summary.correct' : 'summary.wrong')),
      )
    }),
  )

  const news =
    summary.newPieces.length === 0
      ? element('p', { class: 'summary-nothing' }, t('summary.nothing'))
      : element(
          'ul',
          { class: 'new-items' },
          ...summary.newPieces.map(({ cityId, piece }) => {
            const city = catalog.cities.find((candidate) => candidate.id === cityId) as CatalogCity
            const art =
              piece === 'postcard'
                ? element('img', { class: 'postcard-art', src: postcardSrc(city), alt: '' })
                : element('span', { class: 'stamp', 'data-piece': piece, 'data-earned': 'true', 'aria-hidden': 'true' })
            if (piece !== 'postcard') art.innerHTML = icons.seal
            return element(
              'li',
              { class: 'new-item', 'data-piece': piece },
              art,
              element('span', { class: 'new-item-city' }, city.name[locale]),
              element('span', { class: 'new-item-kind' }, element('span', { 'aria-hidden': 'true' }, t(`piece.short.${piece}`)), element('span', { class: 'visually-hidden' }, t(`piece.new.${piece}`))),
            )
          }),
        )

  const goals =
    summary.goals.length === 0
      ? []
      : [
          element(
            'div',
            { class: 'summary-goals' },
            element('h3', { class: 'section-title' }, t('summary.goals')),
            element('ul', { class: 'goal-list' }, ...summary.goals.map(({ cityId, piece }) => element('li', {}, t('summary.goal', { city: cityName(cityId), piece: t(`piece.short.${piece}`) })))),
          ),
        ]

  const next = element('button', { class: 'primary', type: 'button', 'data-focus-id': 'summary-next' }, options.nextLabel)
  next.addEventListener('click', options.onNext)
  const levels = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'summary-levels' }, t('summary.otherLevel'))
  levels.addEventListener('click', options.onLevels)
  const collection = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'summary-collection' }, t('summary.collection'))
  collection.addEventListener('click', options.onCollection)

  return windowScreen({
    className: 'summary-screen',
    titleId: gameSummaryTitleId,
    title: t(daily ? 'dailySummary.title' : 'summary.title'),
    onClose: options.onClose,
    onHome: options.onHome,
    content: [
      element(
        'div',
        { class: 'summary' },
        element('div', { class: 'summary-result' }, score, stats, ...unlocked, ...note),
        cities,
        element('div', { class: 'summary-news' }, element('h3', { class: 'section-title' }, t('summary.news')), news),
        ...goals,
        element('div', { class: 'window-actions is-pinned' }, next, ...(daily ? [] : [levels]), collection),
      ),
    ],
  })
}
