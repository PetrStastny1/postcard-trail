import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Difficulty } from '../../content/types.ts'
import { dailyChallenge, mulberry32, startDailyGame } from './dailyChallenge.ts'
import { startLevelGame, type LevelGameState } from './game.ts'
import { dealLevelGame, firstGameOpenerIds, levelRoundProgress } from './levelRounds.ts'
import { migrateRouteDailyResults, migrateRouteProgress, type DailyResults, type Progress } from './migration.ts'
import { cityId, mixedCatalog, mixedStops, nextStart, playOutcomes } from './mixedCatalog.test.ts'
import {
  applyGame,
  firstGameOpener,
  firstPlayerProgress,
  isLevelUnlocked,
  levelStats,
  levelsUnlockedBy,
  mergeGames,
  mergeIdSet,
  mergeLastPlayedCity,
  mergeLastPlayedLevel,
  mergeLegacyStars,
  mergePlayerProgress,
  mergeUnlockedLevels,
  totalStars,
  unlockRule,
  type PlayerProgress,
  starsFor,
} from './playerProgress.ts'
import type { StopOutcome } from './run.ts'

const catalog = mixedCatalog(20)
const stops = mixedStops(catalog)

const levelCode: Record<Difficulty, string> = { easy: 'E', hard: 'H', expert: 'X' }

/** A level game of cities c00–c09 (or from `firstCity`), question `number` of each, dealt from round 1. */
function levelGame(level: Difficulty, gameId: string, options: { number?: number; firstCity?: number; progress?: PlayerProgress } = {}): LevelGameState {
  const questions = Array.from({ length: 10 }, (_, index) => {
    const city = cityId((options.firstCity ?? 0) + index)
    return { questionId: `${city}${levelCode[level]}${options.number ?? 1}`, cityId: city, levelRoundNumber: 1 }
  })
  const progress = options.progress ?? firstPlayerProgress(catalog)
  return startLevelGame({ deal: { level, questions }, stops, gameId, startedAtMs: nextStart(), progress, catalog, untimed: false, random: mulberry32(1) })
}

function outcomes(correct: number, rest: StopOutcome = 'wrong'): StopOutcome[] {
  return Array.from({ length: 10 }, (_, index) => (index < correct ? 'correct' : rest))
}

function finish(progress: PlayerProgress, game: LevelGameState, correct: number): PlayerProgress {
  return applyGame(progress, playOutcomes(game, outcomes(correct)), catalog)
}

test('a question counts once its result is shown: correct, wrong, timeout and skip; the rest of an abandoned game stays in the round', () => {
  const start = firstPlayerProgress(catalog)
  const game = playOutcomes(levelGame('easy', 'g1'), ['correct', 'wrong', 'skipped', 'timeout'])
  const progress = applyGame(start, game, catalog)
  assert.deepEqual(progress.playedQuestionIds, ['c00E1', 'c01E1', 'c02E1', 'c03E1'])
  assert.deepEqual(progress.correctQuestionIds, ['c00E1'])
  assert.deepEqual(progress.levelRounds.easy.playedIds, ['c00E1', 'c01E1', 'c02E1', 'c03E1'])
  assert.deepEqual(levelRoundProgress(progress.levelRounds.easy, 'easy', catalog), { number: 1, played: 4, total: 80 })
  assert.deepEqual(progress.lastPlayedCity, { cityId: 'c03', gameStartedAtMs: game.startedAtMs, questionNumber: 4 })
  assert.deepEqual(progress.games, {})
  const unplayed = levelGame('easy', 'g0')
  assert.deepEqual(applyGame(start, unplayed, catalog), { ...start, lastPlayedLevel: { level: 'easy', gameStartedAtMs: unplayed.startedAtMs } })
})

test('applying the same game again, or an older game after a newer one, changes nothing', () => {
  const game = playOutcomes(levelGame('hard', 'g1'), outcomes(7))
  const once = applyGame(firstPlayerProgress(catalog), game, catalog)
  assert.deepEqual(applyGame(once, game, catalog), once)
  const challenge = dailyChallenge(catalog, '2026-12-05')
  assert.ok(challenge !== null)
  const daily = playOutcomes(startDailyGame({ challenge, stops, gameId: 'd', startedAtMs: nextStart(), progress: once, catalog, untimed: false }), outcomes(1).slice(0, 5))
  const afterDaily = applyGame(once, daily, catalog)
  assert.deepEqual(afterDaily.lastPlayedCity, { cityId: challenge.slots[4].cityId, gameStartedAtMs: daily.startedAtMs, questionNumber: 5 })
  assert.deepEqual(applyGame(afterDaily, game, catalog), afterDaily)
  assert.deepEqual(mergePlayerProgress(once, afterDaily).lastPlayedCity, afterDaily.lastPlayedCity)
})

test('K17: the last played level is the level of the latest level game from its start; the daily challenge does not change it', () => {
  const hard = levelGame('hard', 'h')
  const started = applyGame(firstPlayerProgress(catalog), hard, catalog)
  assert.deepEqual(started.lastPlayedLevel, { level: 'hard', gameStartedAtMs: hard.startedAtMs })
  const easy = levelGame('easy', 'e')
  const later = finish(started, easy, 2)
  assert.deepEqual(later.lastPlayedLevel, { level: 'easy', gameStartedAtMs: easy.startedAtMs })
  assert.deepEqual(applyGame(later, playOutcomes(hard, outcomes(3)), catalog).lastPlayedLevel, later.lastPlayedLevel)
  const challenge = dailyChallenge(catalog, '2026-12-06')
  assert.ok(challenge !== null)
  const daily = playOutcomes(startDailyGame({ challenge, stops, gameId: 'd', startedAtMs: nextStart(), progress: later, catalog, untimed: false }), outcomes(5).slice(0, 5))
  assert.deepEqual(applyGame(later, daily, catalog).lastPlayedLevel, later.lastPlayedLevel)
  assert.deepEqual(mergePlayerProgress(started, later).lastPlayedLevel, later.lastPlayedLevel)
  assert.deepEqual(mergeLastPlayedLevel(null, null), null)
  assert.deepEqual(
    mergeLastPlayedLevel({ level: 'easy', gameStartedAtMs: 5 }, { level: 'expert', gameStartedAtMs: 5 }),
    mergeLastPlayedLevel({ level: 'expert', gameStartedAtMs: 5 }, { level: 'easy', gameStartedAtMs: 5 }),
  )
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
  const daily = playOutcomes(startDailyGame({ challenge, stops, gameId: 'd1', startedAtMs: nextStart(), progress: firstPlayerProgress(catalog), catalog, untimed: false }), outcomes(5).slice(0, 5))
  const progress = applyGame(firstPlayerProgress(catalog), daily, catalog)
  assert.deepEqual(progress.games, {})
  assert.equal(totalStars(progress), 0)
  assert.deepEqual(progress.correctQuestionIds, challenge.slots.map((slot) => slot.questionId).sort())
  assert.deepEqual(progress.levelRounds, firstPlayerProgress(catalog).levelRounds)
  assert.deepEqual(progress.lastPlayedCity, { cityId: challenge.slots[4].cityId, gameStartedAtMs: daily.startedAtMs, questionNumber: 5 })
  assert.equal(progress.lastPlayedLevel, null)
})

test('K2: the next level game starts in another city than the last question of any game, the daily challenge included', () => {
  for (let day = 1; day <= 28; day++) {
    const challenge = dailyChallenge(catalog, `2026-12-${String(day).padStart(2, '0')}`)
    assert.ok(challenge !== null)
    const daily = playOutcomes(startDailyGame({ challenge, stops, gameId: `d${day}`, startedAtMs: nextStart(), progress: firstPlayerProgress(catalog), catalog, untimed: false }), outcomes(2).slice(0, 5))
    const progress = applyGame(firstPlayerProgress(catalog), daily, catalog)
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
  const abandoned = applyGame(firstPlayerProgress(catalog), playOutcomes(levelGame('easy', 'g'), outcomes(4).slice(0, 5)), catalog)
  assert.equal(isLevelUnlocked(abandoned, 'hard'), false)
  assert.equal(isLevelUnlocked(firstPlayerProgress(catalog), 'easy'), true)
  assert.equal(unlockRule('easy'), null)
  assert.deepEqual(unlockRule('hard'), { fromLevel: 'easy', minCorrect: 4, minStars: 1 })
  assert.deepEqual(unlockRule('expert'), { fromLevel: 'hard', minCorrect: 7, minStars: 2 })
})

test('merging two tabs follows NAVRH-MIX: unions, the higher round, the newer last city; commutative and idempotent', () => {
  const first = finish(firstPlayerProgress(catalog), levelGame('easy', 'a'), 4)
  const secondGame = levelGame('easy', 'b', { number: 2, firstCity: 5 })
  const second = finish(firstPlayerProgress(catalog), secondGame, 9)
  const merged = mergePlayerProgress(first, second)
  assert.deepEqual(merged, mergePlayerProgress(second, first))
  assert.deepEqual(mergePlayerProgress(merged, merged), merged)
  assert.deepEqual(merged.correctQuestionIds, mergeIdSet(first.correctQuestionIds, second.correctQuestionIds))
  assert.deepEqual(Object.keys(merged.games), ['a', 'b'])
  assert.equal(totalStars(merged), 1 + 3)
  assert.deepEqual(merged.unlockedLevels, ['easy', 'hard'])
  assert.deepEqual(merged.lastPlayedCity, { cityId: 'c14', gameStartedAtMs: secondGame.startedAtMs, questionNumber: 10 })
  assert.deepEqual(merged.lastPlayedLevel, { level: 'easy', gameStartedAtMs: secondGame.startedAtMs })
  assert.equal(merged.levelRounds.easy.playedIds.length, 20)

  assert.deepEqual(mergeIdSet(['b', 'a'], ['c', 'a']), ['a', 'b', 'c'])
  assert.deepEqual(mergeGames({ x: { level: 'easy', correct: 3 } }, { x: { level: 'easy', correct: 5 } }), { x: { level: 'easy', correct: 5 } })
  assert.equal(mergeLegacyStars(4, 6), 6)
  assert.deepEqual(mergeUnlockedLevels(['easy', 'expert'], ['hard', 'easy']), ['easy', 'hard', 'expert'])
  const at = (cityId: string, gameStartedAtMs: number, questionNumber: number) => ({ cityId, gameStartedAtMs, questionNumber })
  assert.deepEqual(mergeLastPlayedCity(null, at('c01', 1, 1)), at('c01', 1, 1))
  assert.deepEqual(mergeLastPlayedCity(at('c01', 5, 1), at('c09', 4, 10)), at('c01', 5, 1))
  assert.deepEqual(mergeLastPlayedCity(at('c01', 5, 2), at('c09', 5, 3)), at('c09', 5, 3))
  assert.deepEqual(mergeLastPlayedCity(at('c01', 5, 3), at('c09', 5, 3)), mergeLastPlayedCity(at('c09', 5, 3), at('c01', 5, 3)))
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
  assert.deepEqual(migrateRouteProgress({ completedCityIds: [], bestStars: {}, postcardCityIds: [] }, catalog), firstPlayerProgress(catalog))
})

test('migration: route-era daily results stay as x/3 scores', () => {
  const results: DailyResults = { '2026-11-30': { cityId: 'paris', correct: 2 }, '2026-11-29': { cityId: 'rome', correct: 3 } }
  const scores = migrateRouteDailyResults(results)
  assert.deepEqual(scores, { '2026-11-29': { correct: 3, questionCount: 3 }, '2026-11-30': { correct: 2, questionCount: 3 } })
  assert.deepEqual(Object.keys(scores), ['2026-11-29', '2026-11-30'])
  assert.deepEqual(migrateRouteDailyResults({}), {})
})

test('stars follow the correct-answer bands at every boundary', () => {
  const expected = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3]
  assert.deepEqual(
    expected.map((_stars, correct) => starsFor(correct)),
    expected,
  )
})

test('first game opener: only for the very first Easy game and only until an opener question was seen', () => {
  const catalog = mixedCatalog(20)
  const fresh = firstPlayerProgress(catalog)
  assert.deepEqual(firstGameOpener(fresh, 'easy'), firstGameOpenerIds)
  assert.deepEqual(firstGameOpener(fresh, 'hard'), [])
  assert.deepEqual(firstGameOpener({ ...fresh, playedQuestionIds: [firstGameOpenerIds[1]] }, 'easy'), [])
  const finished: PlayerProgress = { ...fresh, games: { g1: {} as PlayerProgress['games'][string] } }
  assert.deepEqual(firstGameOpener(finished, 'easy'), [])
})
