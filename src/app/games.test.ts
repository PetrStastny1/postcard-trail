import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog, Route, Stop } from '../content/types.ts'
import { startLevelGame } from '../game/logic/game.ts'
import { dealLevelGame } from '../game/logic/levelRounds.ts'
import { firstPlayerProgress, type PlayerProgress } from '../game/logic/playerProgress.ts'
import { reduceRun } from '../game/logic/run.ts'
import type { Feedback } from '../game/feedback/index.ts'
import type { GameState } from '../game/logic/game.ts'
import { PlayerSave } from '../game/storage/playerSave.ts'
import type { AnalyticsEvent, KeyValueStore, PlatformAdapter, RewardedAdOutcome, RewardedAdRequest } from '../platform/types.ts'
import { doubleOffer, gameMatchesStops, nextGameStart, requestDouble, type DoubleResult } from './games.ts'

const readJson = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const catalog = readJson('../content/catalog.json') as Catalog
const stops: Stop[] = catalog.cities.flatMap((city) => (readJson(`../content/routes/${city.id}.json`) as Route).stops)
const stopsById = new Map(stops.map((stop) => [stop.id, stop]))

const progress = firstPlayerProgress(catalog)
const game = startLevelGame({
  deal: dealLevelGame({ level: 'easy', round: progress.levelRounds.easy, catalog, lastPlayedCityId: null, random: () => 0 }),
  stops,
  gameId: 'game-1',
  startedAtMs: 1,
  progress,
  catalog,
  untimed: false,
  random: () => 0,
})

test('a new game starts now when the clock is ahead of every stored start', () => {
  assert.equal(nextGameStart(progress, 1_000.7), 1_000)
})

test('a clock that went back starts the game 1 ms after the last stored start of a level game or of a city', () => {
  const withLevel: PlayerProgress = { ...progress, lastPlayedLevel: { level: 'easy', gameStartedAtMs: 5_000 } }
  assert.equal(nextGameStart(withLevel, 4_000), 5_001)
  const withCity: PlayerProgress = { ...withLevel, lastPlayedCity: { cityId: 'paris', gameStartedAtMs: 7_000, questionNumber: 3 } }
  assert.equal(nextGameStart(withCity, 4_000), 7_001)
  assert.equal(nextGameStart(withCity, 7_000), 7_001, 'the same millisecond is no later')
})

test('a saved game matches the routes that have its stops, choices and chosen choices', () => {
  assert.equal(gameMatchesStops(game, stopsById), true)
  const answered = reduceRun(reduceRun(game, { type: 'sceneReady', round: 1 }), { type: 'choose', round: 1, choiceId: game.stops[0].choiceIds[1], elapsedMs: 10 })
  assert.equal(gameMatchesStops(answered, stopsById), true)
})

test('a saved game naming a missing stop, another correct choice or an unknown choice does not match', () => {
  const missingStop = { ...game, stops: game.stops.map((question, index) => (index === 3 ? { ...question, stopId: 'PAR99' } : question)) }
  assert.equal(gameMatchesStops(missingStop, stopsById), false)
  const otherCorrect = { ...game, stops: game.stops.map((question, index) => (index === 0 ? { ...question, correctChoiceId: question.choiceIds.find((id) => id !== question.correctChoiceId) ?? '' } : question)) }
  assert.equal(gameMatchesStops(otherCorrect, stopsById), false)
  const unknownChoice = { ...game, stops: game.stops.map((question, index) => (index === 0 ? { ...question, choiceIds: question.choiceIds.map((id) => (id === question.correctChoiceId ? id : `${id}-old`)) } : question)) }
  assert.equal(gameMatchesStops(unknownChoice, stopsById), false)
  const fewerChoices = { ...game, stops: game.stops.map((question, index) => (index === 0 ? { ...question, choiceIds: question.choiceIds.slice(0, 3) } : question)) }
  assert.equal(gameMatchesStops(fewerChoices, stopsById), false)
})

// The doubling of a finished game: the storage and the rules are the real ones, the adapter and the feedback are fakes.

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>()
  return { read: (key) => values.get(key) ?? null, write: (key, value) => void values.set(key, value) }
}

/** The ten Easy questions all answered right: 20 coins for the answers, 15 for the three stars and 25 for the unlock. */
function finishedGame(): GameState {
  let run = game
  for (const question of game.stops) {
    run = reduceRun(reduceRun(run, { type: 'sceneReady', round: run.round }), { type: 'choose', round: run.round, choiceId: question.correctChoiceId, elapsedMs: 10 })
    run = reduceRun(run, { type: 'next', round: run.round })
  }
  return run
}

function doubling(adsOffered = true, store: KeyValueStore = memoryStore()) {
  const events: AnalyticsEvent[] = []
  const cues: string[] = []
  const requests: RewardedAdRequest[] = []
  const storage = new PlayerSave(store, 'tab-1', catalog)
  const adapter = {
    rewardedAdsOffered: () => adsOffered,
    requestRewardedAd: (request: RewardedAdRequest) => requests.push(request),
    track: (event: AnalyticsEvent) => events.push(event),
  } as unknown as PlatformAdapter
  const feedback = { play: (cue: string) => cues.push(`play ${cue}`), muteForAd: () => cues.push('mute'), restoreAfterAd: () => cues.push('restore') } as unknown as Feedback
  const finished = finishedGame()
  storage.startGame(game)
  const completion = storage.completeGame(finished)
  assert.equal(completion.status, 'completed')
  const results: DoubleResult[] = []
  const request = (attemptId = 'attempt-1') =>
    requestDouble({ storage, adapter, feedback, gameId: finished.gameId, attemptId, started: () => cues.push('started'), finished: (result) => results.push(result), late: () => cues.push('late') })
  const answer = (outcome: RewardedAdOutcome, attemptId = 'attempt-1') => requests.at(-1)?.onResult({ attemptId, outcome })
  return { storage, adapter, events, cues, requests, results, request, answer, gameId: finished.gameId }
}

test('the offer is the answers and stars part of the coins, and only where the portal shows rewarded videos', () => {
  const offered = doubling()
  assert.equal(doubleOffer(offered.storage, offered.adapter, offered.gameId), 35)
  const withoutAds = doubling(false)
  assert.equal(doubleOffer(withoutAds.storage, withoutAds.adapter, withoutAds.gameId), 0)
  const unknown = doubling()
  assert.equal(doubleOffer(unknown.storage, unknown.adapter, 'missing'), 0)
})

test('a completed video doubles once: the coins, the event and the cue come once, a repeated result changes nothing', () => {
  const { storage, events, cues, results, request, answer, gameId } = doubling()
  const before = storage.loadRewards().balance
  request()
  answer('completed')
  answer('completed')
  assert.equal(storage.loadRewards().balance, before + 35)
  assert.deepEqual(results.map((result) => result.status), ['doubled'])
  assert.deepEqual(events, [
    { name: 'rewarded_ad_outcome', placement: 'double', outcome: 'completed' },
    { name: 'coins_earned', amount: 35, reason: 'double' },
  ])
  assert.deepEqual(cues, ['restore', 'play coin'])
  assert.equal(storage.loadGameCoins(gameId)?.doubled, true)
  assert.equal(storage.loadGameCoins(gameId)?.total, 95)
})

test('a second video after the doubling is not offered, and a result of it adds nothing', () => {
  const { storage, adapter, request, answer, results, gameId } = doubling()
  request()
  answer('completed')
  assert.equal(doubleOffer(storage, adapter, gameId), 0)
  request('attempt-2')
  answer('completed', 'attempt-2')
  assert.deepEqual(results.map((result) => result.status), ['doubled', 'settled'])
  assert.equal(storage.loadGameCoins(gameId)?.total, 95)
})

test('another tab that doubled meanwhile leaves the balance as it is and tracks no coins', () => {
  const store = memoryStore()
  const { storage, events, request, answer, results, gameId } = doubling(true, store)
  request()
  assert.equal(new PlayerSave(store, 'tab-2', catalog).doubleResult(gameId).status, 'doubled')
  const balance = storage.loadRewards().balance
  answer('completed')
  assert.deepEqual(results, [{ status: 'settled' }])
  assert.equal(storage.loadRewards().balance, balance)
  assert.equal(events.some((event) => event.name === 'coins_earned'), false)
})

test('a cancelled or unavailable video adds nothing and the offer stays', () => {
  for (const outcome of ['cancelled', 'unavailable'] as const) {
    const { storage, adapter, events, results, request, answer, gameId } = doubling()
    const before = storage.loadRewards().balance
    request()
    answer(outcome)
    assert.deepEqual(results, [{ status: 'unavailable' }])
    assert.equal(storage.loadRewards().balance, before)
    assert.deepEqual(events, [{ name: 'rewarded_ad_outcome', placement: 'double', outcome }])
    assert.equal(doubleOffer(storage, adapter, gameId), 35)
  }
})

test('a result of another attempt, or one that arrives after the attempt was given up, is ignored', () => {
  const { storage, cues, results, request, answer } = doubling()
  const before = storage.loadRewards().balance
  const attempt = request()
  answer('completed', 'other-attempt')
  attempt.giveUp()
  answer('completed')
  assert.deepEqual(results, [])
  assert.equal(storage.loadRewards().balance, before)
  answer('completed')
  assert.deepEqual(cues, ['restore', 'late'], 'the sound came back once, with the give-up, and the late result is told once')
})

test('the spot starting mutes the sound', () => {
  const { cues, requests, request } = doubling()
  request()
  requests[0].onStart()
  assert.deepEqual(cues, ['mute', 'started'])
})
