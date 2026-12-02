import type { Catalog, Difficulty, Stop } from '../../content/types.ts'
import { permutedChoiceIds, shuffled, type RandomSource } from './choiceOrder.ts'
import { catalogVersionFor, dayNumber, fnv1a32 } from './daily.ts'
import { findStop, gameQuestion, progressAtStart, rejectEmptyIds, type DailyGameState, type GameState } from './game.ts'
import type { PlayerProgress } from './playerProgress.ts'
import { initialPlayState, type StopOutcome } from './run.ts'

/** The level of each daily slot: Lehká, Lehká, Těžká, Těžká, Expert. */
export const dailySlotLevels: readonly Difficulty[] = ['easy', 'easy', 'hard', 'hard', 'expert']

export interface DailySlot {
  level: Difficulty
  cityId: string
  questionId: string
}

/** The same for every player on `utcDate` (NAVRH-MIX "Denní výzva"). */
export interface DailyChallenge {
  utcDate: string
  catalogEffectiveUtcDate: string
  /** R: the daily round, counted from the catalog version's effective date. */
  roundNumber: number
  /** k: the day within the round, 0 to 2n − 1. */
  dayInRound: number
  slots: DailySlot[]
}

/** How the question of a daily slot went, in slot order. */
export interface DailyQuestionResult {
  cityId: string
  questionId: string
  outcome: StopOutcome
}

export interface DailyScore {
  correct: number
  /** 3 for a result of the route-era daily challenge, 5 for the mixed one. */
  questionCount: 3 | 5
  /**
   * The five slot results of a mixed score, so the overview shows each city right or wrong. Missing from route-era
   * scores and from scores saved before the results were kept.
   */
  questions?: DailyQuestionResult[]
}

/** Keyed by the UTC date the game started on; keys are sorted ascending, so equal scores have one JSON form. */
export type DailyScores = Record<string, DailyScore>

const permutationCount = 24

export const emptyDailyScores: DailyScores = {}

/** mulberry32: 32-bit seed to a source of numbers in `[0, 1)`. */
export function mulberry32(seed: number): RandomSource {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}

/**
 * D days after the effective date of the version in force, n cities: round R = floor(D / 2n), day k = D mod 2n.
 * The city order C is a Fisher–Yates shuffle of `orderedCityIds` by mulberry32 seeded with FNV-1a of
 * `effectiveUtcDate:R`; slot j takes city C[(k + floor(j·n/5)) mod n] and its q-th question of the slot's level, with
 * t = floor(k / n), q = 2·(j mod 2) + t for the four easy and hard slots and q = t for the expert slot.
 * `null` before the first catalog version, when no daily challenge is offered.
 */
export function dailyChallenge(catalog: Catalog, utcDate: string): DailyChallenge | null {
  const version = catalogVersionFor(catalog, utcDate)
  if (version === null) return null
  const cityCount = version.orderedCityIds.length
  const roundLength = 2 * cityCount
  const daysSinceEffective = dayNumber(utcDate) - dayNumber(version.effectiveUtcDate)
  const roundNumber = Math.floor(daysSinceEffective / roundLength)
  const dayInRound = daysSinceEffective % roundLength
  const half = Math.floor(dayInRound / cityCount)
  const cityOrder = shuffled(version.orderedCityIds, mulberry32(fnv1a32(`${version.effectiveUtcDate}:${roundNumber}`)))
  const slots = dailySlotLevels.map((level, slotIndex) => {
    const cityId = cityOrder[(dayInRound + Math.floor((slotIndex * cityCount) / dailySlotLevels.length)) % cityCount]
    const questionNumber = level === 'expert' ? half : 2 * (slotIndex % 2) + half
    const city = catalog.cities.find((candidate) => candidate.id === cityId)
    if (city === undefined) throw new Error(`City ${cityId} of the catalog version is missing from the catalog.`)
    return { level, cityId, questionId: city.questionIds[level][questionNumber] }
  })
  return { utcDate, catalogEffectiveUtcDate: version.effectiveUtcDate, roundNumber, dayInRound, slots }
}

/**
 * `stops` hold at least the five slot questions. The game keeps the date and questions, so midnight or a new catalog
 * cannot change it. The choice order is permutation FNV-1a(`utcDate:cityId:stopId`) mod 24, B09 keeps its source order.
 */
export function startDailyGame(options: {
  challenge: DailyChallenge
  stops: Stop[]
  gameId: string
  startedAtMs: number
  progress: PlayerProgress
  catalog: Catalog
  untimed: boolean
}): DailyGameState {
  const { challenge } = options
  const questions = challenge.slots.map((slot) => {
    const stop = findStop(options.stops, slot.questionId)
    const permutation = fnv1a32(`${challenge.utcDate}:${slot.cityId}:${stop.id}`) % permutationCount
    return gameQuestion(stop, slot.cityId, slot.level, null, permutedChoiceIds(stop, permutation))
  })
  rejectEmptyIds(options.gameId, questions)
  return {
    gameId: options.gameId,
    startedAtMs: options.startedAtMs,
    progressAtStart: progressAtStart(options.progress, options.catalog),
    kind: 'daily',
    level: null,
    daily: { utcDate: challenge.utcDate, catalogEffectiveUtcDate: challenge.catalogEffectiveUtcDate },
    ...initialPlayState(questions, options.untimed),
  }
}

/** Records a finished daily game and its slot results under its start date; a date that already has a score keeps it. */
export function recordDailyGame(scores: DailyScores, game: GameState): DailyScores {
  if (game.kind !== 'daily' || game.phase !== 'summary') throw new Error('Only a finished daily game has a daily score.')
  const questions = game.results.map((result, index) => ({ cityId: game.stops[index].cityId, questionId: result.stopId, outcome: result.outcome }))
  return mergeDailyScores(scores, { [game.daily.utcDate]: { correct: game.correct, questionCount: 5, questions } })
}

/**
 * The stored score wins for each date whole, with its slot results or without them, so a second tab cannot replace the
 * first saved score.
 */
export function mergeDailyScores(stored: DailyScores, incoming: DailyScores): DailyScores {
  const merged: DailyScores = {}
  for (const utcDate of [...new Set([...Object.keys(stored), ...Object.keys(incoming)])].sort()) {
    const { correct, questionCount, questions } = stored[utcDate] ?? incoming[utcDate]
    merged[utcDate] =
      questions === undefined
        ? { correct, questionCount }
        : { correct, questionCount, questions: questions.map(({ cityId, questionId, outcome }) => ({ cityId, questionId, outcome })) }
  }
  return merged
}
