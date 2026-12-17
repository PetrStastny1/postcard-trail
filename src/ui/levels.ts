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
  /** `null` for a level played without a countdown (Easy). */
  timeLimitSeconds: number | null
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

/** The ★ that ends a condition is an icon for the eye; the character stays in the text for a screen reader. */
function conditionWithStar(text: string): HTMLElement[] {
  const star = element('span', { class: 'star-mark' }, element('span', { class: 'visually-hidden' }, '★'), icon('star', { class: 'star-mark-icon', 'aria-hidden': 'true' }))
  return [element('span', {}, text.replace('★', '')), star]
}

/** Every level with its time, round and its progress, the best game and the number of games, or its unlock condition. */
export function levelsScreen({ levels, hasActiveGame, onPlay, onContinue, onClose, onHome }: LevelsOptions): HTMLElement {
  const highestUnlocked = levels.findLast((card) => card.unlocked)?.level
  const cards = levels.map((card) => {
    const name = t(`play.difficulty.${card.level}`)
    const focusId = `level-${card.level}`
    const facts = [
      card.timeLimitSeconds === null
        ? t('levels.factsUntimed', { round: card.round.number, played: card.round.played, total: card.round.total })
        : t('levels.facts', { seconds: card.timeLimitSeconds, round: card.round.number, played: card.round.played, total: card.round.total }),
      ...(card.stats.games > 0 ? [plural('levels.games', card.stats.games)] : []),
    ].join(' · ')
    const art = element('span', { class: 'level-art', 'data-level': card.level, 'aria-hidden': 'true' }, element('span', { class: 'level-picture' }), ...(card.unlocked ? [] : [icon('lock', { class: 'level-lock' })]))
    if (!card.unlocked) {
      return element(
        'li',
        { class: 'screen-card level-card', 'data-locked': 'true' },
        art,
        element('div', { class: 'level-main' }, element('h3', { class: 'level-name' }, name), element('p', { class: 'level-facts' }, facts)),
        element('p', { class: 'level-condition' }, icon('lock', { class: 'level-condition-lock' }), ...conditionWithStar(t(`levels.locked.${card.level === 'expert' ? 'expert' : 'hard'}`))),
      )
    }
    const best =
      card.stats.bestCorrect === null || card.bestStars === null
        ? element('span', { class: 'level-best' }, t('levels.notPlayed'))
        : element('span', { class: 'level-best' }, element('span', {}, t('levels.best', { correct: card.stats.bestCorrect })), starRating(card.bestStars))
    const continuing = card.continueQuestion !== null
    const label = card.continueQuestion !== null ? t('levels.continue', { question: card.continueQuestion, total: gameQuestionCount }) : t('levels.play')
    // One yellow action on the screen: Continue of the saved game, else Play of the highest open level when nothing is saved.
    const yellow = continuing || (!hasActiveGame && card.level === highestUnlocked)
    const action = element('button', { class: `${yellow ? 'primary' : 'secondary'} level-play`, type: 'button', 'data-focus-id': focusId }, label)
    action.addEventListener('click', () => (continuing ? onContinue() : onPlay(card.level, focusId)))
    return element(
      'li',
      { class: 'screen-card level-card', 'data-locked': 'false' },
      art,
      element('div', { class: 'level-main' }, element('h3', { class: 'level-name' }, name), element('p', { class: 'level-facts' }, facts), best),
      action,
    )
  })
  return windowScreen({
    className: 'levels-screen',
    titleId: levelsTitleId,
    title: t('levels.title'),
    onClose,
    onHome,
    content: [element('p', { class: 'screen-card levels-intro' }, t('levels.intro')), element('ol', { class: 'level-list' }, ...cards)],
  })
}
