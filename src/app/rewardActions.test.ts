import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog } from '../content/types.ts'
import type { Feedback } from '../game/feedback/index.ts'
import { startLevelGame, type GameState } from '../game/logic/game.ts'
import { dealLevelGame } from '../game/logic/levelRounds.ts'
import { firstPlayerProgress } from '../game/logic/playerProgress.ts'
import { reduceRun } from '../game/logic/run.ts'
import { PlayerSave } from '../game/storage/playerSave.ts'
import type { AnalyticsEvent, KeyValueStore, PlatformAdapter, RewardedAdOutcome, RewardedAdRequest } from '../platform/types.ts'
import { buyCosmetic, claimDaily, requestDailyVideo, useCosmetic, type DailyResult } from './rewardActions.ts'

const catalog = JSON.parse(readFileSync(new URL('../content/catalog.json', import.meta.url), 'utf8')) as Catalog
const stops = catalog.cities.flatMap((city) => (JSON.parse(readFileSync(new URL(`../content/routes/${city.id}.json`, import.meta.url), 'utf8')) as { stops: never[] }).stops)

const progress = firstPlayerProgress(catalog)
// The game starts at 1 ms of the epoch, so the first day of playing is 1970-01-01 and the reward is offered from the 2nd.
const game: GameState = startLevelGame({
  deal: dealLevelGame({ level: 'easy', round: progress.levelRounds.easy, catalog, lastPlayedCityId: null, random: () => 0 }),
  stops,
  gameId: 'game-1',
  startedAtMs: 1,
  progress,
  catalog,
  untimed: false,
  random: () => 0,
})

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>()
  return { read: (key) => values.get(key) ?? null, write: (key, value) => void values.set(key, value) }
}

/** All ten questions right: 20 coins for the answers, 15 for the stars and 25 for the unlock, 60 in all. */
function finishedGame(): GameState {
  let run = game
  for (const question of game.stops) {
    run = reduceRun(reduceRun(run, { type: 'sceneReady', round: run.round }), { type: 'choose', round: run.round, choiceId: question.correctChoiceId, elapsedMs: 10 })
    run = reduceRun(run, { type: 'next', round: run.round })
  }
  return run
}

function rewards(store: KeyValueStore = memoryStore()) {
  const events: AnalyticsEvent[] = []
  const cues: string[] = []
  const requests: RewardedAdRequest[] = []
  const storage = new PlayerSave(store, 'tab-1', catalog)
  const adapter = {
    rewardedAdsOffered: () => true,
    requestRewardedAd: (request: RewardedAdRequest) => requests.push(request),
    track: (event: AnalyticsEvent) => events.push(event),
  } as unknown as PlatformAdapter
  const feedback = { play: (cue: string) => cues.push(`play ${cue}`), muteForAd: () => cues.push('mute'), restoreAfterAd: () => cues.push('restore') } as unknown as Feedback
  storage.startGame(game)
  storage.completeGame(finishedGame())
  const services = { storage, adapter, feedback }
  return { storage, events, cues, requests, services, store }
}

test('a purchase charges the price once, uses the item and reports the spending, the purchase and the use', () => {
  const { storage, events, cues, services } = rewards()
  const outcome = buyCosmetic(services, 'train')
  assert.deepEqual(outcome, { status: 'bought', balance: 10, appearance: { marker: 'train', frame: 'white-border', cardTheme: 'plain-card' } })
  assert.equal(storage.loadRewards().balance, 10)
  assert.deepEqual(events, [
    { name: 'coins_spent', amount: 50, reason: 'cosmetic' },
    { name: 'cosmetic_bought', cosmeticId: 'train', price: 50 },
    { name: 'cosmetic_equipped', cosmeticId: 'train', slot: 'marker' },
  ])
  assert.deepEqual(cues, ['play coin'])
  assert.equal(buyCosmetic(services, 'train').status, 'owned')
  assert.equal(storage.loadRewards().balance, 10)
  assert.equal(events.length, 3, 'a second purchase of the same item reports nothing')
})

test('an unaffordable item is refused with the missing coins and reports nothing', () => {
  const { storage, events, services } = rewards()
  assert.deepEqual(buyCosmetic(services, 'yacht'), { status: 'insufficient', missingCoins: 140 })
  assert.equal(storage.loadRewards().balance, 60)
  assert.deepEqual(events, [])
})

test('an item another tab bought meanwhile is not charged twice', () => {
  const store = memoryStore()
  const { storage, events, services } = rewards(store)
  assert.equal(buyCosmetic({ ...services, storage: new PlayerSave(store, 'tab-2', catalog) }, 'train').status, 'bought')
  events.length = 0
  assert.equal(buyCosmetic(services, 'train').status, 'owned')
  assert.equal(storage.loadRewards().balance, 10)
  assert.deepEqual(events, [])
})

test('using an owned item reports its slot; an item that is not owned changes nothing', () => {
  const { storage, events, cues, services } = rewards()
  buyCosmetic(services, 'train')
  events.length = 0
  cues.length = 0
  assert.equal(useCosmetic(services, 'plane'), true)
  assert.deepEqual(events, [{ name: 'cosmetic_equipped', cosmeticId: 'plane', slot: 'marker' }])
  assert.deepEqual(cues, ['play choice'])
  assert.equal(storage.loadRewards().appearance.marker, 'plane')
  events.length = 0
  assert.equal(useCosmetic(services, 'yacht'), false)
  assert.deepEqual(events, [])
})

test('the daily reward is claimed once a day with the amount the save paid; the 1st day is not offered', () => {
  const { storage, events, cues, services } = rewards()
  assert.equal(claimDaily(services, '1970-01-01', 'coins').status, 'unavailable', 'the first day of playing')
  assert.deepEqual(events, [])
  assert.deepEqual(claimDaily(services, '1970-01-02', 'coins'), { status: 'claimed', day: 1, coins: 10, balance: 70 })
  assert.deepEqual(events, [
    { name: 'daily_reward_claimed', day: 1, coins: 10, doubled: false },
    { name: 'coins_earned', amount: 10, reason: 'daily' },
  ])
  assert.deepEqual(cues, ['play coin'])
  assert.equal(claimDaily(services, '1970-01-02', 'coins').status, 'unavailable')
  assert.equal(storage.loadRewards().balance, 70)
  assert.equal(events.length, 2)
  // The next day continues the series, a missed day returns to the 1st.
  assert.deepEqual(claimDaily(services, '1970-01-03', 'coins'), { status: 'claimed', day: 2, coins: 15, balance: 85 })
  assert.deepEqual(claimDaily(services, '1970-01-09', 'coins'), { status: 'claimed', day: 1, coins: 10, balance: 95 })
})

test('the video pays double instead of the base and says so', () => {
  const { events, services } = rewards()
  assert.deepEqual(claimDaily(services, '1970-01-02', 'video'), { status: 'claimed', day: 1, coins: 20, balance: 80 })
  assert.deepEqual(events, [
    { name: 'daily_reward_claimed', day: 1, coins: 20, doubled: true },
    { name: 'coins_earned', amount: 20, reason: 'daily' },
  ])
})

function dailyVideo(today = '1970-01-02', store: KeyValueStore = memoryStore()) {
  const setup = rewards(store)
  const results: DailyResult[] = []
  const clock = { today }
  const request = (attemptId = 'attempt-1') =>
    requestDailyVideo({ ...setup.services, today: () => clock.today, attemptId, started: () => setup.cues.push('started'), finished: (result) => results.push(result), late: () => setup.cues.push('late') })
  const answer = (outcome: RewardedAdOutcome, attemptId = 'attempt-1') => setup.requests.at(-1)?.onResult({ attemptId, outcome })
  return { ...setup, results, clock, request, answer }
}

test('a completed daily video claims double once, with the outcome, the claim and the coins reported', () => {
  const { storage, events, cues, results, request, answer } = dailyVideo()
  request()
  answer('completed')
  answer('completed')
  assert.deepEqual(results, [{ status: 'claimed', day: 1, coins: 20, balance: 80 }])
  assert.equal(storage.loadRewards().balance, 80)
  assert.deepEqual(events, [
    { name: 'rewarded_ad_outcome', placement: 'daily', outcome: 'completed' },
    { name: 'daily_reward_claimed', day: 1, coins: 20, doubled: true },
    { name: 'coins_earned', amount: 20, reason: 'daily' },
  ])
  assert.deepEqual(cues, ['restore', 'play coin'])
})

test('a cancelled or unavailable daily video claims nothing and the base can still be claimed', () => {
  for (const outcome of ['cancelled', 'unavailable'] as const) {
    const { storage, events, results, services, request, answer } = dailyVideo()
    request()
    answer(outcome)
    assert.deepEqual(results, [{ status: 'unavailable' }])
    assert.deepEqual(events, [{ name: 'rewarded_ad_outcome', placement: 'daily', outcome }])
    assert.equal(claimDaily(services, '1970-01-02', 'coins').status, 'claimed')
    assert.equal(storage.loadRewards().balance, 70)
  }
})

test('a day that another tab claimed while the video played pays nothing', () => {
  const store = memoryStore()
  const { storage, events, results, request, answer } = dailyVideo('1970-01-02', store)
  request()
  assert.equal(new PlayerSave(store, 'tab-2', catalog).claimDailyReward('1970-01-02', 'coins').status, 'claimed')
  const balance = storage.loadRewards().balance
  answer('completed')
  assert.deepEqual(results, [{ status: 'settled' }])
  assert.equal(storage.loadRewards().balance, balance)
  assert.equal(events.some((event) => event.name === 'coins_earned'), false)
})

test('the day is taken when the video has been played, so a day that turned meanwhile is the day claimed', () => {
  const { clock, results, request, answer } = dailyVideo('1970-01-02')
  request()
  clock.today = '1970-01-03'
  answer('completed')
  assert.deepEqual(results, [{ status: 'claimed', day: 1, coins: 20, balance: 80 }])
})

test('a late result after the attempt was given up claims nothing', () => {
  const { storage, results, request, answer } = dailyVideo()
  const before = storage.loadRewards().balance
  request().giveUp()
  answer('completed')
  assert.deepEqual(results, [])
  assert.equal(storage.loadRewards().balance, before)
})
