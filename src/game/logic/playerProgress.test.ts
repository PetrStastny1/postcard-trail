import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Difficulty } from '../../content/types.ts'
import { emptyDailyResults, type DailyResults } from './daily.ts'
import { dailyChallenge, mulberry32, startDailyGame } from './dailyChallenge.ts'
import { startLevelGame, type LevelGameState } from './game.ts'
import { dealLevelGame, levelRoundProgress } from './levelRounds.ts'
import { migrateRouteDailyResults, migrateRouteProgress } from './migration.ts'
import { cityId, mixedCatalog, mixedStops, playOutcomes } from './mixedCatalog.test.ts'
import {
  applyGame,
  firstPlayerProgress,
  isLevelUnlocked,
  levelStats,
  levelsUnlockedBy,
  mergeGames,
  mergeIdSet,
  mergeLastPlayedCity,
  mergeLegacyStars,
  mergePlayerProgress,
  mergeUnlockedLevels,
  totalStars,
  unlockRule,
  type PlayerProgress,
} from './playerProgress.ts'
import { emptyProgress, type Progress } from './progress.ts'
import type { StopOutcome } from './run.ts'

const catalog = mixedCatalog(20)
const stops = mixedStops(catalog)

const levelCode: Record<Difficulty, string> = { easy: 'E', hard: 'H', expert: 'X' }

/** A level game of cities c00–c09 (or from `firstCity`), question `number` of each, dealt from round 1. */
function levelGame(level: Difficulty, gameId: string, options: { number?: number; firstCity?: number } = {}): LevelGameState {
  const questions = Array.from({ length: 10 }, (_, index) => {
    const city = cityId((options.firstCity ?? 0) + index)
    return { questionId: `${city}${levelCode[level]}${options.number ?? 1}`, cityId: city, levelRoundNumber: 1 }
  })
  return startLevelGame({ deal: { level, questions }, stops, gameId, untimed: false, random: mulberry32(1) })
}

function outcomes(correct: number, rest: StopOutcome = 'wrong'): StopOutcome[] {
  return Array.from({ length: 10 }, (_, index) => (index < correct ? 'correct' : rest))
}

function finish(progress: PlayerProgress, game: LevelGameState, correct: number, nowMs = 1000): PlayerProgress {
  return applyGame(progress, playOutcomes(game, outcomes(correct)), catalog, nowMs)
}

test('a question counts once its result is shown: correct, wrong, timeout and skip; the rest of an abandoned game stays in the round', () => {
  const start = firstPlayerProgress(catalog)
  const game = playOutcomes(levelGame('easy', 'g1'), ['correct', 'wrong', 'skipped', 'timeout'])
  const progress = applyGame(start, game, catalog, 5000)
  assert.deepEqual(progress.playedQuestionIds, ['c00E1', 'c01E1', 'c02E1', 'c03E1'])
  assert.deepEqual(progress.correctQuestionIds, ['c00E1'])
  assert.deepEqual(progress.levelRounds.easy.playedIds, ['c00E1', 'c01E1', 'c02E1', 'c03E1'])
  assert.deepEqual(levelRoundProgress(progress.levelRounds.easy, 'easy', catalog), { number: 1, played: 4, total: 80 })
  assert.deepEqual(progress.lastPlayedCity, { cityId: 'c03', playedAtMs: 5000 })
  assert.deepEqual(progress.games, {})
  assert.equal(applyGame(start, levelGame('easy', 'g0'), catalog, 5000), start)
})

test('applying the same game again changes nothing but the time of the last played city', () => {
  const game = playOutcomes(levelGame('hard', 'g1'), outcomes(7))
  const once = applyGame(firstPlayerProgress(catalog), game, catalog, 1000)
  assert.deepEqual(applyGame(once, game, catalog, 1000), once)
  assert.deepEqual(applyGame(once, game, catalog, 2000), { ...once, lastPlayedCity: { cityId: 'c09', playedAtMs: 2000 } })
})

test('stars 0–3 / 4–6 / 7–8 / 9–10 → 0–3 ★, summed over the games plus the entry from the previous version', () => {
  let progress = { ...firstPlayerProgress(catalog), legacyStars: 5 }
  for (const [index, correct] of [3, 4, 6, 7, 8, 9, 10].entries()) progress = finish(progress, levelGame('easy', `g${index}`), correct)
  assert.equal(totalStars(progress), 5 + 0 + 1 + 1 + 2 + 2 + 3 + 3)
  assert.deepEqual(levelStats(progress, 'easy'), { games: 7, bestCorrect: 10 })
  assert.deepEqual(levelStats(progress, 'hard'), { games: 0, bestCorrect: null })
})

test('the daily challenge adds no stars and no game, but its answers count for the collection and the last city', () => {
  const challenge = dailyChallenge(catalog, '2026-12-05')
  assert.ok(challenge !== null)
  const daily = playOutcomes(startDailyGame({ challenge, stops, gameId: 'd1', untimed: false }), outcomes(5).slice(0, 5))
  const progress = applyGame(firstPlayerProgress(catalog), daily, catalog, 7000)
  assert.deepEqual(progress.games, {})
  assert.equal(totalStars(progress), 0)
  assert.deepEqual(progress.correctQuestionIds, challenge.slots.map((slot) => slot.questionId).sort())
  assert.deepEqual(progress.levelRounds, firstPlayerProgress(catalog).levelRounds)
  assert.deepEqual(progress.lastPlayedCity, { cityId: challenge.slots[4].cityId, playedAtMs: 7000 })
})

test('K2: the next level game starts in another city than the last question of any game, the daily challenge included', () => {
  for (let day = 1; day <= 28; day++) {
    const challenge = dailyChallenge(catalog, `2026-12-${String(day).padStart(2, '0')}`)
    assert.ok(challenge !== null)
    const daily = playOutcomes(startDailyGame({ challenge, stops, gameId: `d${day}`, untimed: false }), outcomes(2).slice(0, 5))
    const progress = applyGame(firstPlayerProgress(catalog), daily, catalog, day)
    const lastCity = progress.lastPlayedCity?.cityId ?? null
    for (let seed = 0; seed < 10; seed++) {
      const deal = dealLevelGame({ level: 'easy', round: progress.levelRounds.easy, catalog, lastPlayedCityId: lastCity, random: mulberry32(seed) })
      assert.notEqual(deal.questions[0].cityId, lastCity)
    }
  }
})

test('K6: an Easy game with 3 correct does not unlock Hard, with 4 it does', () => {
  assert.equal(isLevelUnlocked(finish(firstPlayerProgress(catalog), levelGame('easy', 'g'), 3), 'hard'), false)
  const unlocked = finish(firstPlayerProgress(catalog), levelGame('easy', 'g'), 4)
  assert.equal(isLevelUnlocked(unlocked, 'hard'), true)
  assert.equal(isLevelUnlocked(unlocked, 'expert'), false)
})

test('K6: a Hard game with 6 correct does not unlock Expert, with 7 it does; an Easy game never unlocks Expert', () => {
  const hard = finish(firstPlayerProgress(catalog), levelGame('easy', 'g'), 10)
  assert.equal(isLevelUnlocked(finish(hard, levelGame('hard', 'h'), 6), 'expert'), false)
  assert.equal(isLevelUnlocked(finish(hard, levelGame('hard', 'h'), 7), 'expert'), true)
  assert.equal(isLevelUnlocked(hard, 'expert'), false)
  assert.deepEqual(levelsUnlockedBy('easy', 10), ['hard'])
  assert.deepEqual(levelsUnlockedBy('expert', 10), [])
})

test('K6: an abandoned game with 4 correct unlocks nothing; Easy is always open; the lock shows its condition', () => {
  const abandoned = applyGame(firstPlayerProgress(catalog), playOutcomes(levelGame('easy', 'g'), outcomes(4).slice(0, 5)), catalog, 1)
  assert.equal(isLevelUnlocked(abandoned, 'hard'), false)
  assert.equal(isLevelUnlocked(firstPlayerProgress(catalog), 'easy'), true)
  assert.equal(unlockRule('easy'), null)
  assert.deepEqual(unlockRule('hard'), { fromLevel: 'easy', minCorrect: 4, minStars: 1 })
  assert.deepEqual(unlockRule('expert'), { fromLevel: 'hard', minCorrect: 7, minStars: 2 })
})

test('merging two tabs follows NAVRH-MIX: unions, the higher round, the newer last city; commutative and idempotent', () => {
  const first = finish(firstPlayerProgress(catalog), levelGame('easy', 'a'), 4, 1000)
  const second = finish(firstPlayerProgress(catalog), levelGame('easy', 'b', { number: 2, firstCity: 5 }), 9, 2000)
  const merged = mergePlayerProgress(first, second)
  assert.deepEqual(merged, mergePlayerProgress(second, first))
  assert.deepEqual(mergePlayerProgress(merged, merged), merged)
  assert.deepEqual(merged.correctQuestionIds, mergeIdSet(first.correctQuestionIds, second.correctQuestionIds))
  assert.deepEqual(Object.keys(merged.games), ['a', 'b'])
  assert.equal(totalStars(merged), 1 + 3)
  assert.deepEqual(merged.unlockedLevels, ['easy', 'hard'])
  assert.deepEqual(merged.lastPlayedCity, { cityId: 'c14', playedAtMs: 2000 })
  assert.equal(merged.levelRounds.easy.playedIds.length, 20)

  assert.deepEqual(mergeIdSet(['b', 'a'], ['c', 'a']), ['a', 'b', 'c'])
  assert.deepEqual(mergeGames({ x: { level: 'easy', correct: 3 } }, { x: { level: 'easy', correct: 5 } }), { x: { level: 'easy', correct: 5 } })
  assert.equal(mergeLegacyStars(4, 6), 6)
  assert.deepEqual(mergeUnlockedLevels(['easy', 'expert'], ['hard', 'easy']), ['easy', 'hard', 'expert'])
  assert.deepEqual(mergeLastPlayedCity(null, { cityId: 'c01', playedAtMs: 1 }), { cityId: 'c01', playedAtMs: 1 })
  assert.deepEqual(mergeLastPlayedCity({ cityId: 'c01', playedAtMs: 5 }, { cityId: 'c09', playedAtMs: 4 }), { cityId: 'c01', playedAtMs: 5 })
  assert.deepEqual(
    mergeLastPlayedCity({ cityId: 'c01', playedAtMs: 5 }, { cityId: 'c09', playedAtMs: 5 }),
    mergeLastPlayedCity({ cityId: 'c09', playedAtMs: 5 }, { cityId: 'c01', playedAtMs: 5 }),
  )
})

test('migration: postcards stay as bronze, the star sum becomes one entry, completed cities unlock levels', () => {
  const routeProgress: Progress = {
    completedCityIds: ['c00', 'c01'],
    bestStars: { c00: 1, c01: 3 },
    postcardCityIds: ['c00', 'c01'],
  }
  const migrated = migrateRouteProgress(routeProgress, catalog)
  assert.deepEqual(migrated, {
    ...firstPlayerProgress(catalog),
    legacyStars: 4,
    unlockedLevels: ['easy', 'hard', 'expert'],
    legacyPostcardCityIds: ['c00', 'c01'],
  })
  assert.equal(totalStars(migrated), 4)

  const oneStar = migrateRouteProgress({ completedCityIds: ['c00'], bestStars: { c00: 1 }, postcardCityIds: ['c00'] }, catalog)
  assert.deepEqual(oneStar.unlockedLevels, ['easy', 'hard'])
  const zeroStars = migrateRouteProgress({ completedCityIds: ['c00'], bestStars: { c00: 0 }, postcardCityIds: ['c00'] }, catalog)
  assert.deepEqual(zeroStars.unlockedLevels, ['easy', 'hard'])
  assert.deepEqual(migrateRouteProgress(emptyProgress, catalog), firstPlayerProgress(catalog))
})

test('migration: route-era daily results stay as x/3 scores', () => {
  const results: DailyResults = { '2026-11-30': { cityId: 'paris', correct: 2 }, '2026-11-29': { cityId: 'rome', correct: 3 } }
  const scores = migrateRouteDailyResults(results)
  assert.deepEqual(scores, { '2026-11-29': { correct: 3, questionCount: 3 }, '2026-11-30': { correct: 2, questionCount: 3 } })
  assert.deepEqual(Object.keys(scores), ['2026-11-29', '2026-11-30'])
  assert.deepEqual(migrateRouteDailyResults(emptyDailyResults), {})
})
