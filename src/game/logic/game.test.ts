import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mulberry32 } from './dailyChallenge.ts'
import { levelTimeLimitMs, startLevelGame, type LevelGameState } from './game.ts'
import { dealLevelGame, firstLevelRound, type LevelDeal } from './levelRounds.ts'
import { firstPlayerProgress } from './playerProgress.ts'
import { mixedCatalog, mixedStop, mixedStops } from './mixedCatalog.test.ts'
import { canUseSkip, currentStop, reduceRun, restoreRun, visibleChoiceIds } from './run.ts'

const catalog = mixedCatalog(20)
const started = { startedAtMs: 1000, progress: firstPlayerProgress(catalog), catalog }

function deal(level: 'easy' | 'hard' | 'expert', seed = 1): LevelDeal {
  return dealLevelGame({ level, round: firstLevelRound(catalog), catalog, lastPlayedCityId: null, random: mulberry32(seed) })
}

function start(level: 'easy' | 'hard' | 'expert', options: { untimed?: boolean; flagStopIds?: string[] } = {}): LevelGameState {
  return startLevelGame({
    deal: deal(level),
    stops: mixedStops(catalog, options.flagStopIds),
    gameId: 'game-1',
    startedAtMs: 1000,
    progress: firstPlayerProgress(catalog),
    catalog,
    untimed: options.untimed ?? false,
    random: mulberry32(9),
  })
}

/** Loads the scene and answers the current question; `correct` picks the right or a wrong choice. */
function answer(game: LevelGameState, correct: boolean): LevelGameState {
  const ready = reduceRun(game, { type: 'sceneReady', round: game.round })
  const question = currentStop(ready)
  const choiceId = correct ? question.correctChoiceId : question.choiceIds.find((id) => id !== question.correctChoiceId)!
  return reduceRun(ready, { type: 'choose', round: ready.round, choiceId, elapsedMs: 1000 })
}

function next(game: LevelGameState): LevelGameState {
  return reduceRun(game, { type: 'next', round: game.round })
}

test('a level game has the 10 dealt questions with the level time: Easy 25 s, Hard 20 s, Expert 18 s', () => {
  for (const [level, ms] of [['easy', 25_000], ['hard', 20_000], ['expert', 18_000]] as const) {
    const game = start(level)
    assert.equal(levelTimeLimitMs(level), ms)
    assert.equal(game.kind, 'level')
    assert.equal(game.level, level)
    assert.equal(game.daily, null)
    assert.deepEqual(
      game.stops.map((question) => [question.stopId, question.cityId, question.levelRoundNumber]),
      deal(level).questions.map((question) => [question.questionId, question.cityId, question.levelRoundNumber]),
    )
    assert.ok(game.stops.every((question) => question.timeLimitMs === ms && question.level === level))
    assert.equal(game.remainingMs, ms)
    assert.equal(game.phase, 'loading')
  }
})

test('choice orders are shuffled at the start, kept in the state and the same for the same random source', () => {
  const game = start('easy')
  for (const question of game.stops) assert.deepEqual([...question.choiceIds].sort(), ['a', 'b', 'c', 'd'].map((suffix) => `${question.stopId}-${suffix}`))
  assert.ok(game.stops.some((question) => question.choiceIds.join() !== ['a', 'b', 'c', 'd'].map((suffix) => `${question.stopId}-${suffix}`).join()))
  assert.deepEqual(start('easy'), game)
  assert.deepEqual(JSON.parse(JSON.stringify(game)), game)
})

test('B09 keeps its source choice order in a level game', () => {
  const dealt: LevelDeal = { level: 'easy', questions: [{ questionId: 'B09', cityId: 'budapest', levelRoundNumber: 1 }, ...deal('easy').questions.slice(1)] }
  const game = startLevelGame({ deal: dealt, stops: [mixedStop('B09', 'easy'), ...mixedStops(catalog)], gameId: 'g', ...started, untimed: false, random: mulberry32(2) })
  assert.deepEqual(game.stops[0].choiceIds, ['B09-a', 'B09-b', 'B09-c', 'B09-d'])
})

test('a flag question carries hidesCityBeforeAnswer, the others do not', () => {
  const flagId = deal('easy').questions[2].questionId
  const game = start('easy', { flagStopIds: [flagId] })
  assert.deepEqual(game.stops.map((question) => question.hidesCityBeforeAnswer), game.stops.map((_, index) => index === 2))
})

test('a missing stop or an empty game ID is the caller\'s error', () => {
  assert.throws(() => startLevelGame({ deal: deal('easy'), stops: [], gameId: 'g', ...started, untimed: false, random: mulberry32(1) }))
  assert.throws(() => startLevelGame({ deal: deal('easy'), stops: mixedStops(catalog), gameId: '', ...started, untimed: false, random: mulberry32(1) }))
})

test('the reducer plays a level game like a route: score, streak, next and the summary after the tenth', () => {
  let game = start('hard')
  const pattern = [true, true, false, true, true, true, false, true, true, true]
  for (const [index, correct] of pattern.entries()) {
    game = answer(game, correct)
    assert.equal(game.phase, 'feedback')
    game = next(game)
    assert.equal(game.phase, index === 9 ? 'summary' : 'loading')
  }
  assert.equal(game.correct, 8)
  assert.equal(game.bestStreak, 3)
  assert.equal(game.results.length, 10)
  assert.equal(game.kind, 'level')
  assert.equal(next(game), game)
  assert.equal(reduceRun(game, { type: 'choose', round: game.round, choiceId: 'x', elapsedMs: 0 }), game)
})

test('a choice at the time limit times out; one millisecond earlier it counts', () => {
  const ready = reduceRun(start('expert'), { type: 'sceneReady', round: 1 })
  const question = currentStop(ready)
  const late = reduceRun(ready, { type: 'choose', round: 1, choiceId: question.correctChoiceId, elapsedMs: 18_000 })
  assert.equal(late.results[0].outcome, 'timeout')
  const onTime = reduceRun(ready, { type: 'choose', round: 1, choiceId: question.correctChoiceId, elapsedMs: 17_999 })
  assert.equal(onTime.results[0].outcome, 'correct')
  assert.equal(reduceRun(onTime, { type: 'choose', round: 1, choiceId: question.correctChoiceId, elapsedMs: 0 }), onTime)
})

test('lifelines once a game: 50:50, +10 s, and skip for a video from the third question with the attempt ID', () => {
  let game = reduceRun(start('easy'), { type: 'sceneReady', round: 1 })
  game = reduceRun(game, { type: 'useFiftyFifty', round: 1, elapsedMs: 0 })
  assert.equal(visibleChoiceIds(game).length, 2)
  game = reduceRun(game, { type: 'useExtraTime', round: 1, elapsedMs: 0 })
  assert.equal(game.remainingMs, 35_000)
  assert.equal(game.usedLifelines.length, 2)
  game = next(answer(game, true))
  const paused = reduceRun(reduceRun(game, { type: 'sceneReady', round: 2 }), { type: 'pause', round: 2, elapsedMs: 0 })
  assert.equal(canUseSkip(paused), false)
  game = next(answer(game, true))
  game = reduceRun(reduceRun(game, { type: 'sceneReady', round: 3 }), { type: 'pause', round: 3, elapsedMs: 0 })
  assert.equal(canUseSkip(game), true)
  game = reduceRun(game, { type: 'requestSkip', round: 3, attemptId: 'ad-1' })
  assert.equal(reduceRun(game, { type: 'adResult', result: { attemptId: 'ad-2', outcome: 'completed' } }), game)
  game = reduceRun(game, { type: 'adResult', result: { attemptId: 'ad-1', outcome: 'completed' } })
  assert.equal(game.results[2].outcome, 'skipped')
  assert.equal(game.correct, 2)
  assert.equal(game.streak, 2)
})

test('a restored game comes back paused without the pending ad attempt; a finished game stays in the summary', () => {
  let game = reduceRun(reduceRun(start('easy'), { type: 'sceneReady', round: 1 }), { type: 'tick', round: 1, elapsedMs: 4000 })
  game = next(answer(next(answer(next(answer(game, true)), true)), false))
  game = reduceRun(reduceRun(game, { type: 'sceneReady', round: 4 }), { type: 'pause', round: 4, elapsedMs: 0 })
  game = reduceRun(game, { type: 'requestSkip', round: 4, attemptId: 'ad-1' })
  const restored = restoreRun(JSON.parse(JSON.stringify(game)) as LevelGameState)
  assert.equal(restored.paused, true)
  assert.equal(restored.skipAttemptId, null)
  assert.deepEqual(restored.stops, game.stops)
  assert.equal(restored.remainingMs, game.remainingMs)

  let finished = start('easy')
  for (let index = 0; index < 10; index++) finished = next(answer(finished, true))
  assert.equal(restoreRun(finished).paused, false)
  assert.equal(restoreRun(finished).phase, 'summary')
})

test('untimed: no timeout and no +10 s', () => {
  let game = reduceRun(start('expert', { untimed: true }), { type: 'sceneReady', round: 1 })
  game = reduceRun(game, { type: 'tick', round: 1, elapsedMs: 10_000_000 })
  assert.equal(game.phase, 'question')
  assert.equal(reduceRun(game, { type: 'useExtraTime', round: 1, elapsedMs: 0 }), game)
})
