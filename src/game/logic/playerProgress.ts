import type { Catalog, Difficulty } from '../../content/types.ts'
import type { GameState } from './game.ts'
import { countLevelQuestion, firstGameOpenerIds, firstLevelRounds, levels, mergeLevelRounds, type LevelRounds } from './levelRounds.ts'

export type Stars = 0 | 1 | 2 | 3

/** A finished level game; its stars, the level's best result and game count are derived from it. */
export interface GameRecord {
  level: Difficulty
  /** 0–10 */
  correct: number
}

/**
 * The city of the last question whose result the player saw. Its time is the start of its game plus the question
 * number: a new game replaces the previous one, so games start in the order they are played, and applying an older
 * game again can never look newer.
 */
export interface LastPlayedCity {
  cityId: string
  gameStartedAtMs: number
  /** 1-based number of the question within its game. */
  questionNumber: number
}

/** The level of the last level game started; "Play" on the title opens it. */
export interface LastPlayedLevel {
  level: Difficulty
  gameStartedAtMs: number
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
  lastPlayedLevel: LastPlayedLevel | null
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

/**
 * The curated opener for the player's very first game: an Easy game before any finished level game and before the
 * player has seen any opener question. Otherwise an empty list, so the game is dealt as usual.
 */
export function firstGameOpener(progress: PlayerProgress, level: Difficulty): readonly string[] {
  if (level !== 'easy' || Object.keys(progress.games).length > 0) return []
  const played = new Set(progress.playedQuestionIds)
  return firstGameOpenerIds.some((questionId) => played.has(questionId)) ? [] : firstGameOpenerIds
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
    lastPlayedLevel: null,
  }
}

/**
 * Counts every result the game shows so far (correct, wrong, timeout and skip) and, once it reaches the summary, the
 * finished level game with its stars and unlocking. A level game also becomes the last played level, from its start on.
 * The app calls it when a game starts, after each result and at the summary with the active game. Applying the same
 * game again, or an older game, changes nothing, so a reload or a second tab cannot earn anything twice. An abandoned
 * game counts only the results the player saw, the rest stays in the round.
 */
export function applyGame(progress: PlayerProgress, game: GameState, catalog: Catalog): PlayerProgress {
  const started =
    game.kind === 'level'
      ? { ...progress, lastPlayedLevel: mergeLastPlayedLevel(progress.lastPlayedLevel, { level: game.level, gameStartedAtMs: game.startedAtMs }) }
      : progress
  if (game.results.length === 0) return started
  const resolved = game.results.map((result, index) => ({ result, question: game.stops[index] }))
  let levelRounds = progress.levelRounds
  for (const { question } of resolved) {
    if (question.levelRoundNumber === null) continue
    const counted = { questionId: question.stopId, levelRoundNumber: question.levelRoundNumber }
    levelRounds = { ...levelRounds, [question.level]: countLevelQuestion(levelRounds[question.level], counted, question.level, catalog) }
  }
  const lastQuestion = resolved[resolved.length - 1].question
  const applied: PlayerProgress = {
    ...started,
    correctQuestionIds: mergeIdSet(
      progress.correctQuestionIds,
      resolved.filter(({ result }) => result.outcome === 'correct').map(({ question }) => question.stopId),
    ),
    playedQuestionIds: mergeIdSet(progress.playedQuestionIds, resolved.map(({ question }) => question.stopId)),
    levelRounds,
    lastPlayedCity: mergeLastPlayedCity(progress.lastPlayedCity, {
      cityId: lastQuestion.cityId,
      gameStartedAtMs: game.startedAtMs,
      questionNumber: resolved.length,
    }),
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
    lastPlayedLevel: mergeLastPlayedLevel(a.lastPlayedLevel, b.lastPlayedLevel),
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

/** The later game and question wins; at the same position the greater city ID, so the merge stays commutative. */
export function mergeLastPlayedCity(a: LastPlayedCity | null, b: LastPlayedCity | null): LastPlayedCity | null {
  if (a === null || b === null) return a ?? b
  if (a.gameStartedAtMs !== b.gameStartedAtMs) return a.gameStartedAtMs > b.gameStartedAtMs ? a : b
  if (a.questionNumber !== b.questionNumber) return a.questionNumber > b.questionNumber ? a : b
  return a.cityId >= b.cityId ? a : b
}

/** The later game wins; for games started at the same time the higher level, so the merge stays commutative. */
export function mergeLastPlayedLevel(a: LastPlayedLevel | null, b: LastPlayedLevel | null): LastPlayedLevel | null {
  if (a === null || b === null) return a ?? b
  if (a.gameStartedAtMs !== b.gameStartedAtMs) return a.gameStartedAtMs > b.gameStartedAtMs ? a : b
  return levels.indexOf(a.level) >= levels.indexOf(b.level) ? a : b
}
