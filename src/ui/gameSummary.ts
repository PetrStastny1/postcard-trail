import type { Catalog, CatalogCity, Locale } from '../content/types.ts'
import type { CollectionGoal, GameSummary } from '../game/logic/collection.ts'
import { levelTimeLimitMs } from '../game/logic/game.ts'
import type { Stars } from '../game/logic/playerProgress.ts'
import { playIcon, playIconButton } from '../game/render/playIcons.ts'
import { t } from '../i18n/index.ts'
import { element } from './element.ts'
import { markMoreContent } from './moreContent.ts'

export interface GameSummaryOptions {
  summary: GameSummary
  catalog: Catalog
  /** Day streak, shown for the daily challenge only. */
  dailyStreak: number
  locale: Locale
  /** "Next game" of a level game, "Play · level" after the daily challenge. */
  nextText: string
  /** The coin card (`coinCard.ts`), which the app keeps to update it after a doubling. */
  coinCard: HTMLElement
  onNext(): void
  onLevels(): void
  onCollection(): void
  onClose(): void
}

export const gameSummaryTitleId = 'game-summary-title'

/** The screen fades in over this long, then the stars jump one after another (FEEL § Souhrn hry). */
const screenInMs = 480
const starJumpMs = 420
const starGapMs = 180

/** When the coin numbers start to run: after the last star has jumped. */
export function coinRunUpDelayMs(stars: Stars | null): number {
  return stars === null || stars === 0 ? screenInMs : screenInMs + (stars - 1) * starGapMs + starJumpMs
}

const sceneSrc = (stopId: string) => `${import.meta.env.BASE_URL}scenes/${stopId}.webp`

const postcardSrc = (city: CatalogCity) => `${import.meta.env.BASE_URL}${city.postcard.sceneAsset}`

/** The three stars of a level game, the middle one larger; each earned one has its place in the jump order. */
function starRow(stars: Stars): HTMLElement {
  const star = (index: number) => {
    const earned = index < stars
    const mark = element('span', { class: 'summary-star', 'data-earned': String(earned), ...(earned ? { 'data-order': String(index) } : {}) })
    mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>'
    return mark
  }
  return element('span', { class: 'summary-stars' }, element('span', { 'aria-hidden': 'true' }, star(0), star(1), star(2)), element('span', { class: 'visually-hidden' }, t('stars.spoken', { stars })))
}

/** Lucide `lock-open` (ISC); the game's icon set has no open lock. */
function unlockIcon(): HTMLElement {
  const holder = element('span', { class: 'play-icon' })
  holder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 9.9-1" /></svg>'
  return holder
}

/** A fact in a pill, long where there is room and short where there is not (the reader always gets the long one). */
function fact(symbol: HTMLElement, long: string, short: string, modifier = ''): HTMLElement {
  return element(
    'li',
    { class: modifier === '' ? 'summary-fact' : `summary-fact ${modifier}` },
    symbol,
    element('span', { class: 'fact-long' }, long),
    element('span', { class: 'fact-short', 'aria-hidden': 'true' }, short),
  )
}

/** Goals that ask for the same piece share a line: "Copenhagen and Lisbon · silver stamp 1/2". */
function goalLine(goals: CollectionGoal[], cityName: (cityId: string) => string, locale: Locale): string {
  const pieces = [...new Set(goals.map(({ piece }) => piece))]
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })
  const groups = pieces.map((piece) =>
    t('summary.goal', {
      city: list.format(goals.filter((goal) => goal.piece === piece).map(({ cityId }) => cityName(cityId))),
      piece: t(`piece.${piece}`).toLocaleLowerCase(locale),
    }),
  )
  return t('summary.nearest', { goals: groups.join('; ') })
}

/**
 * The summary after the last Next of a level game or the daily challenge (STYLE § Rozvržení "Souhrn"): a backdrop of
 * the game's scenes, the stars and the score, the cities right and wrong, the pieces this game added, the nearest
 * collection goal, the coin card and the one yellow "Next game".
 */
export function gameSummaryScreen(options: GameSummaryOptions): HTMLElement {
  const { summary, catalog, locale } = options
  const city = (cityId: string) => catalog.cities.find((candidate) => candidate.id === cityId) as CatalogCity
  const cityName = (cityId: string) => city(cityId).name[locale]
  const daily = summary.kind === 'daily'

  const close = playIconButton('close', t('window.close'), { 'data-focus-id': 'window-close' })
  close.addEventListener('click', options.onClose)
  const bar = element(
    'header',
    { class: 'summary-bar' },
    close,
    element('h2', { id: gameSummaryTitleId, class: 'summary-title' }, element('span', {}, t(daily ? 'dailySummary.title' : 'summary.title')), ...(summary.level === null ? [] : [element('span', { class: 'summary-level' }, t(`play.difficulty.${summary.level}`))])),
  )

  const scenes = summary.questions.map(({ questionId }) => sceneSrc(questionId))
  const backdrop = element('div', { class: 'summary-backdrop', 'aria-hidden': 'true' }, ...scenes.map((src) => element('img', { src, alt: '' })))

  const unlockedLevel = summary.newlyUnlockedLevel
  const unlocked =
    unlockedLevel === null
      ? []
      : [
          fact(
            unlockIcon(),
            t('summary.unlockedFact', { level: t(`play.difficulty.${unlockedLevel}`), seconds: levelTimeLimitMs(unlockedLevel) / 1000 }),
            t('summary.unlockedShort', { level: t(`play.difficulty.${unlockedLevel}`), seconds: levelTimeLimitMs(unlockedLevel) / 1000 }),
            'summary-unlocked',
          ),
        ]
  const streakCount = daily ? options.dailyStreak : summary.bestStreak
  const streak = fact(playIcon('flame'), t(daily ? 'summary.dayStreakFact' : 'summary.streakFact', { count: streakCount }), t('summary.streakShort', { count: streakCount }))
  const result = element(
    'section',
    { class: 'summary-result' },
    element(
      'div',
      { class: 'summary-top' },
      ...(summary.stars === null ? [] : [starRow(summary.stars)]),
      element('p', { class: 'summary-score' }, element('span', { class: 'summary-score-value' }, String(summary.correct), element('small', {}, `/${summary.questionCount}`))),
    ),
    element('ul', { class: 'summary-facts' }, streak, ...unlocked),
    ...(daily ? [element('p', { class: 'summary-note' }, t('summary.dailyNote'))] : []),
  )

  const wall = element(
    'ol',
    { class: 'summary-wall', 'aria-label': t(daily ? 'summary.dailyCities' : 'summary.wall') },
    ...summary.questions.map(({ cityId, questionId, outcome }) => {
      const right = outcome === 'correct'
      return element(
        'li',
        { class: 'summary-city', 'data-correct': String(right) },
        element('span', { class: 'summary-city-pic' }, element('img', { src: sceneSrc(questionId), alt: '' })),
        element('span', { class: 'summary-city-name' }, cityName(cityId)),
        element('span', { class: 'summary-city-mark', 'aria-hidden': 'true' }, playIcon(right ? 'check' : 'close')),
        element('span', { class: 'visually-hidden' }, t(right ? 'summary.correct' : 'summary.wrong')),
      )
    }),
  )

  // Petr, 14. 12. 2026: nothing new takes no room; new pieces show as a small ribbon of stickers.
  const news =
    summary.newPieces.length === 0
      ? []
      : [
          element(
          'ul',
          { class: 'summary-gains', 'aria-label': t('summary.news') },
          ...summary.newPieces.map(({ cityId, piece }) =>
            element(
              'li',
              { class: 'summary-gain', 'data-piece': piece },
              element('span', { class: 'summary-stamp', 'aria-hidden': 'true' }, element('img', { src: postcardSrc(city(cityId)), alt: '' })),
              element('span', { class: 'summary-gain-text' }, element('b', {}, cityName(cityId)), element('small', {}, t(`piece.${piece}`).toLocaleLowerCase(locale))),
            ),
          ),
          ...(summary.newPieces.length > 2 ? [element('li', { class: 'summary-gain-more', 'aria-hidden': 'true' }, `+${summary.newPieces.length - 2}`)] : []),
          ),
        ]
  const goal = summary.goals.length === 0 ? [] : [element('p', { class: 'summary-goal' }, goalLine(summary.goals, cityName, locale))]

  const next = element('button', { class: 'summary-button is-main', type: 'button', 'data-focus-id': 'summary-next' }, options.nextText)
  next.addEventListener('click', options.onNext)
  const levels = element('button', { class: 'summary-button', type: 'button', 'data-focus-id': 'summary-levels' }, t('summary.otherLevel'))
  levels.addEventListener('click', options.onLevels)
  const collection = element('button', { class: 'summary-button', type: 'button', 'data-focus-id': 'summary-collection' }, t('summary.collection'))
  collection.addEventListener('click', options.onCollection)

  const body = element(
    'main',
    { class: 'summary-body' },
    result,
    options.coinCard,
    wall,
    ...news,
    ...goal,
    element('div', { class: 'summary-actions' }, next, ...(daily ? [] : [levels]), collection),
  )
  // A frame too low for everything scrolls the body, which says so (the signal every scroller of the game gives).
  markMoreContent(body)
  return element('div', { class: 'summary-screen', 'data-kind': summary.kind }, backdrop, bar, body)
}
