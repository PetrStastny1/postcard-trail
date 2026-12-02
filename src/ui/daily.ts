import type { Locale } from '../content/types.ts'
import { dailySlotLevels } from '../game/logic/dailyChallenge.ts'
import { levelTimeLimitMs } from '../game/logic/game.ts'
import { plural, t } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { windowScreen } from './windowBar.ts'

/** A city of today's challenge and whether its question was answered right today, `null` when that is not known. */
export interface DailyCity {
  name: string
  correct: boolean | null
}

/**
 * `notOffered` before the first catalog version is effective, `inProgress` while a daily game is saved (whatever its
 * date, since a result belongs to the day it started), `done` once today has a result, else `available`. A done day
 * lists its cities only for a five-question result; a result kept from the previous format has none.
 */
export type DailyOverviewState =
  | { status: 'notOffered'; firstUtcDate: string }
  | { status: 'available' }
  | { status: 'inProgress'; question: number }
  | { status: 'done'; correct: number; questionCount: number; cities: DailyCity[] | null }

export interface DailyOverviewOptions {
  utcDate: string
  state: DailyOverviewState
  streak: number
  locale: Locale
  /** "Play · level" or "Continue · …": the next game once today is done. */
  playText: string
  onStart(): void
  onContinue(): void
  onPlay(): void
  onClose(): void
  onHome(): void
}

export const dailyTitleId = 'daily-title'
const dailyQuestionCount = dailySlotLevels.length

/** A `YYYY-MM-DD` UTC date in the player's language, never shifted by the local time zone. */
function formatUtcDate(utcDate: string, locale: Locale, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(Date.parse(`${utcDate}T00:00:00Z`))
}

/** Today's score and the day streak. */
function dailyStats(state: DailyOverviewState, streak: number): HTMLElement {
  return element(
    'dl',
    { class: 'summary-stats' },
    element(
      'div',
      {},
      element('dt', {}, t('daily.score')),
      element(
        'dd',
        {},
        state.status === 'done'
          ? t('result.outOf', { count: state.correct, total: state.questionCount })
          : t(state.status === 'inProgress' ? 'daily.scoreInProgress' : 'daily.notPlayed'),
      ),
    ),
    element('div', {}, element('dt', {}, t('daily.streak')), element('dd', {}, plural('daily.days', streak))),
  )
}

/** The five questions in order with their level and time, so the player knows what comes before Start. */
function dailySlots(): HTMLElement {
  return element(
    'ol',
    { class: 'daily-slots', 'aria-label': t('daily.slots') },
    ...dailySlotLevels.map((level, index) =>
      element(
        'li',
        {},
        element('span', { class: 'slot-number', 'aria-hidden': 'true' }, String(index + 1)),
        element('span', { class: 'slot-level' }, t(`play.difficulty.${level}`)),
        element('span', { class: 'slot-time' }, t('play.seconds', { seconds: levelTimeLimitMs(level) / 1000 })),
      ),
    ),
  )
}

/** Today's cities right and wrong; a city without a verdict says so, and a note under the list tells why. */
function dailyCities(cities: DailyCity[]): HTMLElement[] {
  const spoken = (correct: boolean | null) => (correct === null ? 'daily.unknown' : correct ? 'summary.correct' : 'summary.wrong')
  const list = element(
    'ol',
    { class: 'result-cities', 'aria-label': t('summary.dailyCities') },
    ...cities.map(({ name, correct }) =>
      element(
        'li',
        { class: 'result-city', 'data-correct': correct === null ? 'unknown' : String(correct) },
        correct === null ? element('span', { class: 'result-city-icon', 'aria-hidden': 'true' }) : icon(correct ? 'check' : 'close', { class: 'result-city-icon' }),
        element('span', {}, name),
        element('span', { class: 'visually-hidden' }, t(spoken(correct))),
      ),
    ),
  )
  return cities.some(({ correct }) => correct === null) ? [list, element('p', { class: 'daily-unknown-note' }, t('daily.unknownNote'))] : [list]
}

/**
 * The daily overview: today's date as a label, five questions from five cities as the heading, the five slots with
 * their level and time (or, once played, today's cities right and wrong), the state, today's score and the day streak,
 * and one filled action pinned in view: Start, Continue, or the next game once today is done.
 */
export function dailyScreen({ utcDate, state, streak, locale, playText, onStart, onContinue, onPlay, onClose, onHome }: DailyOverviewOptions): HTMLElement {
  const heading = state.status === 'notOffered' ? t('daily.notOfferedTitle') : t('daily.heading', { count: dailyQuestionCount })
  const content: HTMLElement[] = [
    element(
      'div',
      { class: 'daily-head' },
      element('p', { class: 'daily-date' }, t('daily.today', { date: formatUtcDate(utcDate, locale, { day: 'numeric', month: 'long' }) })),
      element('h3', { class: 'daily-heading' }, heading),
    ),
  ]
  if (state.status === 'notOffered') {
    content.push(element('p', { class: 'daily-state' }, t('daily.notOffered', { date: formatUtcDate(state.firstUtcDate, locale, { dateStyle: 'long' }) })))
  } else {
    if (state.status === 'done') {
      if (state.cities) content.push(...dailyCities(state.cities))
    } else content.push(dailySlots())
    const message = t(state.status === 'available' ? 'daily.available' : state.status === 'inProgress' ? 'daily.inProgress' : 'daily.done')
    content.push(element('p', { class: 'daily-state' }, message), dailyStats(state, streak))
    const [label, action] =
      state.status === 'available'
        ? [t('daily.start'), onStart]
        : state.status === 'inProgress'
          ? [t('daily.continue', { question: state.question, total: dailyQuestionCount }), onContinue]
          : [playText, onPlay]
    const button = element('button', { class: 'primary', type: 'button', 'data-focus-id': state.status === 'done' ? 'daily-play' : 'daily-start' }, label)
    button.addEventListener('click', action)
    content.push(element('div', { class: 'window-actions is-pinned' }, button))
  }
  return windowScreen({
    className: 'daily-screen',
    titleId: dailyTitleId,
    title: t('daily.title'),
    onClose,
    onHome,
    content: [element('div', { class: 'daily' }, ...content)],
  })
}
