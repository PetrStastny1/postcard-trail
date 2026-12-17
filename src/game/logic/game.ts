import type { Catalog, Difficulty, Stop } from '../../content/types.ts'
import { shuffledChoiceIds, type RandomSource } from './choiceOrder.ts'
import { earnedPieces, type EarnedPiece } from './collection.ts'
import type { LevelDeal } from './levelRounds.ts'
import type { PlayerProgress } from './playerProgress.ts'
import { initialPlayState, type DailyRunInfo, type PlayState, type PlayStop } from './run.ts'

/** A game is ten questions of one level, or the daily challenge of five; both are played by `reduceRun`. */
export type GameKind = 'level' | 'daily'

export interface GameQuestion extends PlayStop {
  cityId: string
  level: Difficulty
  /** The level round the question was dealt from; `null` in the daily challenge, which has its own schedule. */
  levelRoundNumber: number | null
  /** A flag question (`Stop.hidesCityBeforeAnswer`): nothing may name or place the city before the result. */
  hidesCityBeforeAnswer: boolean
}

/** What the player had when the game started, so the summary shows what this game added even after a reload. */
export interface ProgressAtStart {
  /** In catalog order and piece order, as `earnedPieces` returns them. */
  pieces: EarnedPiece[]
  unlockedLevels: Difficulty[]
}

interface GameStateBase extends PlayState {
  gameId: string
  /** Epoch ms from the app; orders games for the last played city and level, since a new game replaces the previous one. */
  startedAtMs: number
  progressAtStart: ProgressAtStart
  stops: GameQuestion[]
}

export interface LevelGameState extends GameStateBase {
  kind: 'level'
  level: Difficulty
  daily: null
}

export interface DailyGameState extends GameStateBase {
  kind: 'daily'
  level: null
  daily: DailyRunInfo
}

export type GameState = LevelGameState | DailyGameState

const levelTimeLimitsMs: Record<Difficulty, number> = { easy: 25_000, hard: 20_000, expert: 18_000 }

export function levelTimeLimitMs(level: Difficulty): number {
  return levelTimeLimitsMs[level]
}

/**
 * Easy plays without a countdown (Petr, 17. 12. 2026): the app starts its games untimed, as the "Untimed" setting does,
 * so the timer and the +10 s help are hidden and the rewards stay the same. Hard and Expert keep their time.
 */
export function levelIsTimed(level: Difficulty): boolean {
  return level !== 'easy'
}

/**
 * Starts the dealt level game. `stops` hold at least the dealt questions (the routes of the ten cities, in any order).
 * Choice orders are shuffled from `random` and kept in the state, except B09.
 */
export function startLevelGame(options: {
  deal: LevelDeal
  stops: Stop[]
  gameId: string
  startedAtMs: number
  progress: PlayerProgress
  catalog: Catalog
  untimed: boolean
  random: RandomSource
}): LevelGameState {
  const { deal } = options
  const questions = deal.questions.map((dealt) => {
    const stop = findStop(options.stops, dealt.questionId)
    return gameQuestion(stop, dealt.cityId, deal.level, dealt.levelRoundNumber, shuffledChoiceIds(stop, options.random))
  })
  rejectEmptyIds(options.gameId, questions)
  return {
    gameId: options.gameId,
    startedAtMs: options.startedAtMs,
    progressAtStart: progressAtStart(options.progress, options.catalog),
    kind: 'level',
    level: deal.level,
    daily: null,
    ...initialPlayState(questions, options.untimed),
  }
}

export function progressAtStart(progress: PlayerProgress, catalog: Catalog): ProgressAtStart {
  return { pieces: earnedPieces(progress, catalog), unlockedLevels: progress.unlockedLevels }
}

export function gameQuestion(
  stop: Stop,
  cityId: string,
  level: Difficulty,
  levelRoundNumber: number | null,
  choiceIds: string[],
): GameQuestion {
  return {
    stopId: stop.id,
    cityId,
    level,
    levelRoundNumber,
    hidesCityBeforeAnswer: stop.hidesCityBeforeAnswer === true,
    timeLimitMs: levelTimeLimitMs(level),
    choiceIds,
    correctChoiceId: stop.correctChoiceId,
  }
}

export function findStop(stops: Stop[], stopId: string): Stop {
  const stop = stops.find((candidate) => candidate.id === stopId)
  if (stop === undefined) throw new Error(`Stop ${stopId} was not passed to the game.`)
  return stop
}

/** The save rejects empty IDs, so a game with one could not be restored. */
export function rejectEmptyIds(gameId: string, questions: GameQuestion[]): void {
  const ids = [gameId, ...questions.flatMap((question) => [question.stopId, question.cityId, question.correctChoiceId, ...question.choiceIds])]
  if (ids.includes('')) throw new Error('Game, city, stop and choice IDs must not be empty.')
}
