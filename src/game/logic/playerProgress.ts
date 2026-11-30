import type { Catalog, Difficulty } from '../../content/types.ts'
import type { GameState } from './game.ts'
import { countLevelQuestion, firstLevelRounds, levels, mergeLevelRounds, type LevelRounds } from './levelRounds.ts'

export type Stars = 0 | 1 | 2 | 3

/** A finished level game; its stars, the level's best result and game count are derived from it. */
export interface GameRecord {
  level: Difficulty
  /** 0–10 */
  correct: number
}

export interface LastPlayedCity {
  cityId: string
  /** Epoch ms passed in by the app when the result was counted. */
  playedAtMs: number
}

/**
 * The player's progress in the mixed format. Each field is one save section of NAVRH-MIX "Ukládání a dvě karty" with
 * its own merge function. ID arrays are unique and sorted ascending (`unlockedLevels` in level order), and the keys
 * of `games` are sorted, so equal progress has one JSON form.
 */
export interface PlayerProgress {
  /** Questions answered correctly at least once, skips excluded, from every game and the daily challenge. */
  correctQuestionIds: string[]
  /** Questions whose result the player has seen at least once. */
  playedQuestionIds: string[]
  levelRounds: LevelRounds
  /** Game ID → finished level game. The daily challenge adds no stars, so it is not here. */
  games: Record<string, GameRecord>
  /** Sum of the route-era best stars, one entry "from the previous version". */
  legacyStars: number
  unlockedLevels: Difficulty[]
  /** Cities whose postcard the player earned in the route era; the postcard (bronze) counts as earned. */
  legacyPostcardCityIds: string[]
  lastPlayedCity: LastPlayedCity | null
}

export interface UnlockRule {
  /** The level whose finished game unlocks this one. */
  fromLevel: Difficulty
  minCorrect: number
  /** `starsFor(minCorrect)`, for the lock text "a Hard game with ★★". */
  minStars: number
}

export interface LevelStats {
  games: number
  /** Most correct answers in one finished game, `null` before the first. */
  bestCorrect: number | null
}

const unlockRules: Partial<Record<Difficulty, UnlockRule>> = {
  hard: { fromLevel: 'easy', minCorrect: 4, minStars: starsFor(4) },
  expert: { fromLevel: 'hard', minCorrect: 7, minStars: starsFor(7) },
}

export function firstPlayerProgress(catalog: Catalog): PlayerProgress {
  return {
    correctQuestionIds: [],
    playedQuestionIds: [],
    levelRounds: firstLevelRounds(catalog),
    games: {},
    legacyStars: 0,
    unlockedLevels: ['easy'],
    legacyPostcardCityIds: [],
    lastPlayedCity: null,
  }
}

/**
 * Counts every result the game shows so far (correct, wrong, timeout and skip) and, once it reaches the summary, the
 * finished level game with its stars and unlocking. The app calls it after each answer and at the summary with the
 * active game; applying the same game again only refreshes the time of the last played city, so a reload or a second
 * tab cannot earn anything twice. An abandoned game counts only the results the player saw, the rest stays in the round.
 */
export function applyGame(progress: PlayerProgress, game: GameState, catalog: Catalog, nowMs: number): PlayerProgress {
  if (game.results.length === 0) return progress
  const resolved = game.results.map((result, index) => ({ result, question: game.stops[index] }))
  let levelRounds = progress.levelRounds
  for (const { question } of resolved) {
    if (question.levelRoundNumber === null) continue
    const counted = { questionId: question.stopId, levelRoundNumber: question.levelRoundNumber }
    levelRounds = { ...levelRounds, [question.level]: countLevelQuestion(levelRounds[question.level], counted, question.level, catalog) }
  }
  const lastQuestion = resolved[resolved.length - 1].question
  const applied: PlayerProgress = {
    ...progress,
    correctQuestionIds: mergeIdSet(
      progress.correctQuestionIds,
      resolved.filter(({ result }) => result.outcome === 'correct').map(({ question }) => question.stopId),
    ),
    playedQuestionIds: mergeIdSet(progress.playedQuestionIds, resolved.map(({ question }) => question.stopId)),
    levelRounds,
    lastPlayedCity: mergeLastPlayedCity(progress.lastPlayedCity, { cityId: lastQuestion.cityId, playedAtMs: nowMs }),
  }
  if (game.kind !== 'level' || game.phase !== 'summary') return applied
  return {
    ...applied,
    games: mergeGames(applied.games, { [game.gameId]: { level: game.level, correct: game.correct } }),
    unlockedLevels: mergeUnlockedLevels(applied.unlockedLevels, levelsUnlockedBy(game.level, game.correct)),
  }
}

/** 0–3 correct = 0 ★, 4–6 = 1 ★, 7–8 = 2 ★, 9–10 = 3 ★. */
export function starsFor(correct: number): Stars {
  if (correct >= 9) return 3
  if (correct >= 7) return 2
  if (correct >= 4) return 1
  return 0
}

export function totalStars(progress: PlayerProgress): number {
  return Object.values(progress.games).reduce((sum, game) => sum + starsFor(game.correct), progress.legacyStars)
}

export function levelStats(progress: PlayerProgress, level: Difficulty): LevelStats {
  const scores = Object.values(progress.games)
    .filter((game) => game.level === level)
    .map((game) => game.correct)
  return { games: scores.length, bestCorrect: scores.length === 0 ? null : Math.max(...scores) }
}

export function isLevelUnlocked(progress: PlayerProgress, level: Difficulty): boolean {
  return level === 'easy' || progress.unlockedLevels.includes(level)
}

/** The condition shown on a locked level; `null` for Easy, which is always open. */
export function unlockRule(level: Difficulty): UnlockRule | null {
  return unlockRules[level] ?? null
}

/** Levels a finished game of `level` with `correct` answers unlocks. */
export function levelsUnlockedBy(level: Difficulty, correct: number): Difficulty[] {
  return levels.filter((candidate) => {
    const rule = unlockRules[candidate]
    return rule !== undefined && rule.fromLevel === level && correct >= rule.minCorrect
  })
}

/** Merges every section of two tabs' progress; commutative and idempotent. */
export function mergePlayerProgress(a: PlayerProgress, b: PlayerProgress): PlayerProgress {
  return {
    correctQuestionIds: mergeIdSet(a.correctQuestionIds, b.correctQuestionIds),
    playedQuestionIds: mergeIdSet(a.playedQuestionIds, b.playedQuestionIds),
    levelRounds: mergeLevelRounds(a.levelRounds, b.levelRounds),
    games: mergeGames(a.games, b.games),
    legacyStars: mergeLegacyStars(a.legacyStars, b.legacyStars),
    unlockedLevels: mergeUnlockedLevels(a.unlockedLevels, b.unlockedLevels),
    legacyPostcardCityIds: mergeIdSet(a.legacyPostcardCityIds, b.legacyPostcardCityIds),
    lastPlayedCity: mergeLastPlayedCity(a.lastPlayedCity, b.lastPlayedCity),
  }
}

/** Union, sorted: the question ID sets and `legacyPostcardCityIds`. */
export function mergeIdSet(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])].sort()
}

/** Union by game ID; the same game saved with two scores (not expected) keeps the higher, so the merge stays commutative. */
export function mergeGames(a: Record<string, GameRecord>, b: Record<string, GameRecord>): Record<string, GameRecord> {
  const merged: Record<string, GameRecord> = {}
  for (const gameId of mergeIdSet(Object.keys(a), Object.keys(b))) {
    const candidates = [a[gameId], b[gameId]].filter((game) => game !== undefined)
    const best = candidates.reduce((first, second) => (second.correct > first.correct ? second : first))
    merged[gameId] = { level: best.level, correct: best.correct }
  }
  return merged
}

/** Both tabs migrated the same route-era save, so the values agree; the higher one wins if they ever do not. */
export function mergeLegacyStars(a: number, b: number): number {
  return Math.max(a, b)
}

export function mergeUnlockedLevels(a: Difficulty[], b: Difficulty[]): Difficulty[] {
  return levels.filter((level) => a.includes(level) || b.includes(level))
}

/** The newer wins; at the same time the greater city ID, so the merge stays commutative. */
export function mergeLastPlayedCity(a: LastPlayedCity | null, b: LastPlayedCity | null): LastPlayedCity | null {
  if (a === null || b === null) return a ?? b
  if (a.playedAtMs !== b.playedAtMs) return a.playedAtMs > b.playedAtMs ? a : b
  return a.cityId >= b.cityId ? a : b
}
