import type { Difficulty } from '../content/types.ts'
import { gameQuestionCount, type LevelRoundProgress } from '../game/logic/levelRounds.ts'
import type { LevelStats, Stars } from '../game/logic/playerProgress.ts'
import { plural, t } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { starRating } from './stars.ts'
import { windowScreen } from './windowBar.ts'

export interface LevelCard {
  level: Difficulty
  unlocked: boolean
  timeLimitSeconds: number
  round: LevelRoundProgress
  stats: LevelStats
  /** Stars of the best game, `null` before the first one. */
  bestStars: Stars | null
  /** The saved game is a game of this level: its next question number, else `null`. */
  continueQuestion: number | null
}

export interface LevelsOptions {
  levels: LevelCard[]
  /** A saved game of any kind exists, so Play of another level is a secondary button that asks first. */
  hasActiveGame: boolean
  /** `returnFocusId` is the button, where the discard confirmation returns. */
  onPlay(level: Difficulty, returnFocusId: string): void
  onContinue(): void
  onClose(): void
  onHome(): void
}

export const levelsTitleId = 'levels-title'

/** Every level with its time, round and its progress, the best game and the number of games, or its unlock condition. */
export function levelsScreen({ levels, hasActiveGame, onPlay, onContinue, onClose, onHome }: LevelsOptions): HTMLElement {
  const cards = levels.map((card) => {
    const name = t(`play.difficulty.${card.level}`)
    const focusId = `level-${card.level}`
    const facts = [
      t('levels.facts', { seconds: card.timeLimitSeconds, round: card.round.number, played: card.round.played, total: card.round.total }),
      ...(card.stats.games > 0 ? [plural('levels.games', card.stats.games)] : []),
    ].join(' · ')
    if (!card.unlocked) {
      return element(
        'li',
        { class: 'level-card', 'data-locked': 'true' },
        element('div', { class: 'level-head' }, element('h3', { class: 'level-name' }, icon('lock', { class: 'level-lock' }), name)),
        element('p', { class: 'level-facts' }, facts),
        element('p', { class: 'level-condition' }, t(`levels.locked.${card.level === 'expert' ? 'expert' : 'hard'}`)),
      )
    }
    const best =
      card.stats.bestCorrect === null || card.bestStars === null
        ? element('span', { class: 'level-best' }, t('levels.notPlayed'))
        : element('span', { class: 'level-best' }, element('span', {}, t('levels.best', { correct: card.stats.bestCorrect })), starRating(card.bestStars))
    const continuing = card.continueQuestion !== null
    const label = card.continueQuestion !== null ? t('levels.continue', { question: card.continueQuestion, total: gameQuestionCount }) : t('levels.play')
    const action = element(
      'button',
      { class: `${continuing || !hasActiveGame ? 'primary' : 'secondary'} level-play`, type: 'button', 'data-focus-id': focusId },
      label,
    )
    action.addEventListener('click', () => (continuing ? onContinue() : onPlay(card.level, focusId)))
    return element(
      'li',
      { class: 'level-card', 'data-locked': 'false' },
      element('div', { class: 'level-head' }, element('h3', { class: 'level-name' }, name), best),
      element('p', { class: 'level-facts' }, facts),
      action,
    )
  })
  return windowScreen({
    className: 'levels-screen',
    titleId: levelsTitleId,
    title: t('levels.title'),
    onClose,
    onHome,
    content: [element('div', { class: 'levels' }, element('p', { class: 'levels-intro' }, t('levels.intro')), element('ol', { class: 'level-list' }, ...cards))],
  })
}
