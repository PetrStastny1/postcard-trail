import type { Locale } from '../content/types.ts'
import { plural, t } from '../i18n/index.ts'
import { element } from './element.ts'
import { windowScreen } from './windowBar.ts'

/**
 * `notOffered` before the first catalog version is effective, `inProgress` while a daily game is saved (whatever its
 * date, since a result belongs to the day it started), `done` once today has a result, else `available`.
 */
export type DailyOverviewState =
  | { status: 'notOffered'; firstUtcDate: string }
  | { status: 'available' }
  | { status: 'inProgress'; question: number }
  | { status: 'done'; correct: number; questionCount: number }

export interface DailyOverviewOptions {
  utcDate: string
  state: DailyOverviewState
  streak: number
  locale: Locale
  onStart(): void
  onContinue(): void
  onClose(): void
  onHome(): void
}

export const dailyTitleId = 'daily-title'
const dailyQuestionCount = 5

/** A `YYYY-MM-DD` UTC date in the player's language, never shifted by the local time zone. */
function formatUtcDate(utcDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(Date.parse(`${utcDate}T00:00:00Z`))
}

/** Today's score: `null` before any answer, `inProgress` while the game is saved. */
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

/**
 * The daily overview: the UTC date as a label, five questions from five cities as the heading, the state, today's
 * score and the day streak, with Start or Continue.
 */
export function dailyScreen({ utcDate, state, streak, locale, onStart, onContinue, onClose, onHome }: DailyOverviewOptions): HTMLElement {
  const heading = state.status === 'notOffered' ? t('daily.notOfferedTitle') : t('daily.heading', { count: dailyQuestionCount })
  const content: HTMLElement[] = [
    element(
      'div',
      { class: 'daily-head' },
      element('p', { class: 'daily-date' }, t('daily.date', { date: formatUtcDate(utcDate, locale) })),
      element('h3', { class: 'daily-heading' }, heading),
    ),
  ]
  if (state.status === 'notOffered') {
    content.push(element('p', { class: 'daily-state' }, t('daily.notOffered', { date: formatUtcDate(state.firstUtcDate, locale) })))
  } else {
    const message = t(state.status === 'available' ? 'daily.available' : state.status === 'inProgress' ? 'daily.inProgress' : 'daily.done')
    content.push(element('p', { class: 'daily-state' }, message), dailyStats(state, streak))
    if (state.status === 'available' || state.status === 'inProgress') {
      const start = state.status === 'available'
      const label = start ? t('daily.start') : t('daily.continue', { question: state.question, total: dailyQuestionCount })
      const action = element('button', { class: 'primary', type: 'button', 'data-focus-id': 'daily-start' }, label)
      action.addEventListener('click', start ? onStart : onContinue)
      content.push(element('div', { class: 'window-actions' }, action))
    }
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
