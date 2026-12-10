import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog, Route, Stop } from '../content/types.ts'
import type { Feedback } from '../game/feedback/index.ts'
import { dailyChallenge, startDailyGame } from '../game/logic/dailyChallenge.ts'
import { startLevelGame, type GameState } from '../game/logic/game.ts'
import { dealLevelGame } from '../game/logic/levelRounds.ts'
import { firstPlayerProgress } from '../game/logic/playerProgress.ts'
import { restoreRun } from '../game/logic/run.ts'
import { PlayerSave } from '../game/storage/playerSave.ts'
import { playerSaveKeys } from '../game/storage/playerSaveSchema.ts'
import type { AnalyticsEvent, KeyValueStore, PlatformAdapter, RewardedAdOutcome, RewardedAdRequest } from '../platform/types.ts'
import { createGameController, type GameCompletion, type GameListener, type VideoSpotListener } from './gameController.ts'
import { completeFinishedGame } from './games.ts'

// The adapter, the feedback and the clock are the boundary of the app; the storage and the rules are the real ones.

const readJson = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const catalog = readJson('../content/catalog.json') as Catalog
const stops: Stop[] = catalog.cities.flatMap((city) => (readJson(`../content/routes/${city.id}.json`) as Route).stops)

function memoryStore(): KeyValueStore & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return { values, read: (key) => values.get(key) ?? null, write: (key, value) => void values.set(key, value) }
}

function harness(run: GameState, options: { store?: KeyValueStore; tabId?: string; start?: boolean } = {}) {
  const calls: string[] = []
  const events: AnalyticsEvent[] = []
  const adRequests: RewardedAdRequest[] = []
  const store = options.store ?? memoryStore()
  const storage = new PlayerSave(store, options.tabId ?? 'tab-1', catalog)
  if (options.start ?? true) storage.startGame(run)
  let clock = 1_000
  const adapter: PlatformAdapter = {
    name: 'local',
    store,
    init: () => Promise.resolve(),
    loadingStarted: () => calls.push('loadingStarted'),
    loadingFinished: () => calls.push('loadingFinished'),
    gameplayStart: () => calls.push('gameplayStart'),
    gameplayStop: () => calls.push('gameplayStop'),
    rewardedAdsOffered: () => false,
    requestRewardedAd: (request) => {
      adRequests.push(request)
      calls.push(`requestRewardedAd ${request.attemptId}`)
    },
    track: (event) => {
      events.push(event)
      calls.push(`track ${event.name}`)
    },
    recordedEvents: () => events,
    portalAudioMuted: () => false,
    onPortalAudioMutedChange: () => undefined,
  }
  const feedback: Feedback = {
    unlock: () => calls.push('unlock'),
    play: (cue) => calls.push(`play ${cue}`),
    setSoundEnabled: () => undefined,
    setMusicEnabled: () => undefined,
    setMusicTrack: () => undefined,
    prefetchMusicTrack: () => undefined,
    holdMusicDownloads: () => () => undefined,
    setPageHidden: () => undefined,
    setVibrationEnabled: () => undefined,
    muteForAd: () => calls.push('muteForAd'),
    restoreAfterAd: () => calls.push('restoreAfterAd'),
    setPortalMuted: () => undefined,
  }
  const listened: string[] = []
  let freed = 0
  const completions: GameCompletion[] = []
  const listener: GameListener = {
    changed: () => listened.push('changed'),
    finished: (completion) => {
      listened.push('finished')
      completions.push(completion)
    },
    ownerLost: () => listened.push('ownerLost'),
    // As the app does, which tells the game on screen.
    portalFreed: () => {
      freed += 1
      controller.signalGameplay()
    },
  }
  const controller = createGameController({ game: run, storage, adapter, feedback, catalog, now: () => clock, listener })
  return {
    controller,
    storage,
    store,
    calls,
    events,
    listened,
    adRequests,
    completions,
    advance: (ms: number) => (clock += ms),
    takeCalls: () => calls.splice(0),
    freed: () => freed,
  }
}

/** An Easy game of a new player dealt with a fixed random source, so every run of the test plays the same questions. */
function newLevelGame(): GameState {
  const progress = firstPlayerProgress(catalog)
  const deal = dealLevelGame({ level: 'easy', round: progress.levelRounds.easy, catalog, lastPlayedCityId: null, random: () => 0 })
  return startLevelGame({ deal, stops, gameId: 'game-1', startedAtMs: 1_000, progress, catalog, untimed: false, random: () => 0 })
}
const correctChoiceId = (run: GameState) => run.stops[run.stopIndex].correctChoiceId
const wrongChoiceId = (run: GameState) => run.stops[run.stopIndex].choiceIds.find((choiceId) => choiceId !== correctChoiceId(run)) ?? ''
const savedGame = (store: KeyValueStore): GameState => JSON.parse(store.read(playerSaveKeys.activeGame) ?? 'null').data.game

test('the countdown starts at sceneReady and counts the time between actions, never the pause', () => {
  const { controller, advance, store } = harness(newLevelGame())
  advance(5_000)
  assert.equal(controller.remainingMs(), 25_000, 'loading does not count')
  controller.sceneReady()
  advance(3_200)
  assert.equal(controller.remainingMs(), 21_800)
  controller.tick()
  assert.equal(savedGame(store).remainingMs, 21_800, 'a tick saves a checkpoint')
  controller.pause()
  advance(60_000)
  assert.equal(controller.remainingMs(), 21_800)
  controller.resume()
  advance(1_000)
  assert.equal(controller.remainingMs(), 20_800)
  controller.useExtraTime()
  assert.equal(controller.game.remainingMs, 30_800)
})

test('a choice just before zero is accepted and the deadline itself is a timeout', () => {
  const early = harness(newLevelGame())
  early.controller.sceneReady()
  early.advance(24_999)
  early.controller.choose(correctChoiceId(early.controller.game))
  assert.equal(early.controller.game.results[0].outcome, 'correct')

  const late = harness(newLevelGame())
  late.controller.sceneReady()
  late.advance(25_000)
  late.controller.tick()
  assert.equal(late.controller.game.results[0].outcome, 'timeout')
})

test('gameplay signals follow the question the player opened, pauses, zoom, hiding and leaving', () => {
  const { controller, takeCalls, advance } = harness(newLevelGame())
  const signals = () => takeCalls().filter((call) => call.startsWith('gameplay'))
  controller.sceneReady()
  assert.deepEqual(signals(), ['gameplayStart'])
  controller.choose(correctChoiceId(controller.game))
  assert.deepEqual(signals(), [], 'the result keeps playing')
  controller.next()
  controller.sceneReady()
  assert.deepEqual(signals(), ['gameplayStart'], 'the question after Next is opened by the player')
  controller.pause()
  assert.deepEqual(signals(), ['gameplayStop'])
  controller.resume()
  assert.deepEqual(signals(), ['gameplayStart'])
  controller.zoomOpened()
  assert.deepEqual(signals(), ['gameplayStop'])
  advance(4_000)
  controller.zoomClosed(true)
  assert.deepEqual(signals(), ['gameplayStart'])
  assert.equal(controller.remainingMs(), 25_000, 'the zoom held the time')
  controller.pageHidden()
  assert.deepEqual(signals(), ['gameplayStop'])
  assert.equal(controller.game.paused, true)
  controller.resume()
  signals()
  controller.leave()
  assert.deepEqual(signals(), ['gameplayStop'])
})

test('a restored game waits paused without gameplayStart until Continue', () => {
  const first = harness(newLevelGame())
  first.controller.sceneReady()
  first.advance(2_000)
  first.controller.leave()
  // A reload is a new tab, which takes the game over by resuming it.
  const restored = new PlayerSave(first.store, 'tab-2', catalog).resumeGame()
  assert.ok(restored)
  const { controller, takeCalls } = harness(restored, { store: first.store, tabId: 'tab-2', start: false })
  controller.sceneReady()
  assert.ok(!takeCalls().includes('gameplayStart'))
  assert.equal(controller.remainingMs(), 23_000)
  controller.resume()
  assert.ok(takeCalls().includes('gameplayStart'))
})

test('a choice plays the click and then the verdict cue; a timeout plays the wrong cue', () => {
  const right = harness(newLevelGame())
  right.controller.sceneReady()
  right.takeCalls()
  right.controller.choose(correctChoiceId(right.controller.game))
  assert.deepEqual(right.takeCalls().filter((call) => call.startsWith('play')), ['play choice', 'play correct'])

  const wrong = harness(newLevelGame())
  wrong.controller.sceneReady()
  wrong.takeCalls()
  wrong.controller.choose(wrongChoiceId(wrong.controller.game))
  wrong.controller.choose(correctChoiceId(wrong.controller.game))
  assert.deepEqual(wrong.takeCalls().filter((call) => call.startsWith('play')), ['play choice', 'play wrong'], 'a second choice does nothing')
})

test('a hidden choice cannot be chosen and lifelines are tracked once', () => {
  const { controller, events } = harness(newLevelGame())
  controller.sceneReady()
  controller.useFiftyFifty()
  controller.useFiftyFifty()
  controller.useExtraTime()
  const hidden = controller.game.hiddenChoiceIds[0]
  controller.choose(hidden)
  assert.equal(controller.game.phase, 'question')
  assert.deepEqual(
    events.filter((event) => event.name === 'lifeline_used'),
    [
      { name: 'lifeline_used', lifeline: 'fiftyFifty', mode: 'easy' },
      { name: 'lifeline_used', lifeline: 'extraTime', mode: 'easy' },
    ],
  )
})

test('a whole Easy game tracks each question once, the pieces when earned, completes with the unlock, and stops play', () => {
  const { controller, events, storage, takeCalls, listened, completions } = harness(newLevelGame())
  for (let question = 0; question < 10; question++) {
    controller.sceneReady()
    controller.choose(correctChoiceId(controller.game))
    controller.next()
  }
  const game = controller.game
  assert.deepEqual(
    events.filter((event) => event.name === 'question_resolved'),
    game.stops.map((question, index) => ({ name: 'question_resolved', cityId: question.cityId, index: index + 1, mode: 'easy', outcome: 'correct' })),
  )
  // 20 for the right answers, 15 for the stars and 25 for the unlock; no piece, so no `collection` event.
  assert.deepEqual(events.slice(-5), [
    { name: 'game_completed', mode: 'easy', correct: 10, stars: 3 },
    { name: 'level_unlocked', level: 'hard' },
    { name: 'coins_earned', amount: 20, reason: 'answer' },
    { name: 'coins_earned', amount: 15, reason: 'star' },
    { name: 'coins_earned', amount: 25, reason: 'level_unlock' },
  ])
  // One right answer per city earns no postcard yet: a postcard needs two Easy questions of the city.
  assert.equal(events.some((event) => event.name === 'postcard_unlocked'), false)
  const calls = takeCalls()
  assert.deepEqual(calls.slice(-6), ['gameplayStop', 'track game_completed', 'track level_unlocked', 'track coins_earned', 'track coins_earned', 'track coins_earned'])
  assert.deepEqual(listened.at(-1), 'finished')
  assert.equal(completions.length, 1)
  assert.equal(completions[0].game, game)
  assert.deepEqual(completions[0].summary.newlyUnlockedLevel, 'hard')
  assert.equal(storage.loadActiveGame(), null)
  assert.deepEqual(storage.loadProgress().unlockedLevels, ['easy', 'hard'])
  controller.next()
  assert.equal(events.length, 15, 'nothing after the finish')
})

test('the second right answer of a city tracks its postcard once and plays the postcard cue', () => {
  const store = memoryStore()
  const first = harness(newLevelGame(), { store })
  first.controller.sceneReady()
  const city = first.controller.game.stops[0].cityId
  first.controller.choose(correctChoiceId(first.controller.game))
  first.controller.leave()
  const progress = new PlayerSave(store, 'tab-1', catalog).loadProgress()
  const deal = { level: 'easy' as const, questions: [{ questionId: catalog.cities.find((candidate) => candidate.id === city)?.questionIds.easy.find((id) => !progress.playedQuestionIds.includes(id)) ?? '', cityId: city, levelRoundNumber: 1 }, ...dealLevelGame({ level: 'easy', round: progress.levelRounds.easy, catalog, lastPlayedCityId: city, random: () => 0 }).questions.filter((question) => question.cityId !== city).slice(0, 9)] }
  const second = harness(startLevelGame({ deal, stops, gameId: 'game-2', startedAtMs: 2_000, progress, catalog, untimed: false, random: () => 0 }), { store })
  second.controller.sceneReady()
  second.takeCalls()
  second.controller.choose(correctChoiceId(second.controller.game))
  assert.deepEqual(second.events.filter((event) => event.name === 'postcard_unlocked'), [{ name: 'postcard_unlocked', cityId: city }])
  assert.deepEqual(second.takeCalls().filter((call) => call.startsWith('play')), ['play choice', 'play correct', 'play postcard'])
})

test('a daily game completes with the daily events', () => {
  const challenge = dailyChallenge(catalog, '2026-12-05')
  assert.ok(challenge)
  const daily = startDailyGame({ challenge, stops, gameId: 'daily-1', startedAtMs: 1_000, progress: firstPlayerProgress(catalog), catalog, untimed: false })
  const { controller, events, storage, calls, completions } = harness(daily)
  for (let question = 0; question < 5; question++) {
    controller.sceneReady()
    controller.choose(correctChoiceId(controller.game))
    controller.next()
  }
  assert.deepEqual(
    events.filter((event) => event.name === 'question_resolved').map((event) => event.name === 'question_resolved' && [event.index, event.mode]),
    [1, 2, 3, 4, 5].map((index) => [index, 'daily']),
  )
  // The daily challenge adds no stars, so only the right answers earn coins.
  assert.deepEqual(events.slice(-3), [
    { name: 'game_completed', mode: 'daily', correct: 5, stars: 0 },
    { name: 'daily_completed', utcDate: '2026-12-05', correct: 5 },
    { name: 'coins_earned', amount: 10, reason: 'answer' },
  ])
  const questions = challenge.slots.map((slot) => ({ cityId: slot.cityId, questionId: slot.questionId, outcome: 'correct' }))
  assert.deepEqual(storage.loadDailyScores(), { '2026-12-05': { correct: 5, questionCount: 5, questions } })
  assert.ok(calls.lastIndexOf('gameplayStop') > calls.lastIndexOf('gameplayStart'), 'the summary stops play')
  assert.equal(completions[0].summary.kind, 'daily')
})

test('leaving saves the game paused and tracks game_left once', () => {
  const { controller, events, store } = harness(newLevelGame())
  controller.sceneReady()
  controller.choose(correctChoiceId(controller.game))
  controller.leave()
  controller.leave()
  assert.deepEqual(events.filter((event) => event.name === 'game_left'), [{ name: 'game_left', mode: 'easy', index: 1, reason: 'paused' }])
  assert.equal(savedGame(store).phase, 'feedback')
  assert.equal(restoreRun(savedGame(store)).paused, true)
})

test('when another tab resumes the game, the next action writes nothing and reports the lost ownership', () => {
  const first = harness(newLevelGame())
  first.controller.sceneReady()
  first.advance(1_000)
  first.controller.tick()
  new PlayerSave(first.store, 'tab-2', catalog).resumeGame()
  const takenOver = first.store.read(playerSaveKeys.activeGame)
  first.advance(1_000)
  first.controller.tick()
  assert.deepEqual(first.listened.at(-1), 'ownerLost')
  assert.equal(first.controller.stopped, true)
  first.controller.choose(correctChoiceId(first.controller.game))
  first.controller.leave()
  assert.equal(first.store.read(playerSaveKeys.activeGame), takenOver)
})

test('a choice in a tab that lost the game tracks and plays no verdict, and the time stops', () => {
  const first = harness(newLevelGame())
  first.controller.sceneReady()
  first.advance(2_000)
  new PlayerSave(first.store, 'tab-2', catalog).resumeGame()
  first.takeCalls()
  first.controller.choose(correctChoiceId(first.controller.game))
  assert.equal(first.events.some((event) => event.name === 'question_resolved'), false)
  assert.deepEqual(first.takeCalls(), ['play choice', 'gameplayStop'])
  assert.equal(first.listened.at(-1), 'ownerLost')
  const left = first.controller.remainingMs()
  first.advance(5_000)
  assert.equal(first.controller.remainingMs(), left)
})

test('the ownership check from a storage event stops the tab', () => {
  const { controller, listened, takeCalls } = harness(newLevelGame())
  controller.sceneReady()
  takeCalls()
  controller.ownershipChecked(true)
  assert.equal(controller.stopped, false)
  controller.ownershipChecked(false)
  assert.deepEqual(listened.at(-1), 'ownerLost')
  assert.deepEqual(takeCalls(), ['gameplayStop'])
})

test('a game saved in its summary phase by another tab is completed once', () => {
  const store = memoryStore()
  const { controller, storage } = harness(newLevelGame(), { store, tabId: 'old-tab' })
  for (let question = 0; question < 9; question++) {
    controller.sceneReady()
    controller.choose(correctChoiceId(controller.game))
    controller.next()
  }
  controller.sceneReady()
  controller.choose(correctChoiceId(controller.game))
  storage.saveGameCheckpoint({ ...controller.game, phase: 'summary' })

  assert.equal(completeFinishedGame(new PlayerSave(store, 'tab-a', catalog)), false, 'opening the save already completed it')
  storage.saveGameCheckpoint({ ...controller.game, phase: 'summary' })
  assert.equal(completeFinishedGame(new PlayerSave(store, 'old-tab', catalog)), false)
  const reloaded = new PlayerSave(store, 'tab-c', catalog)
  assert.equal(reloaded.loadActiveGame(), null)
  assert.deepEqual(Object.values(reloaded.loadProgress().games), [{ level: 'easy', correct: 10 }])
})

test('rewards that fail to reach the store leave the game saved in its summary phase, and a reload completes it', () => {
  const store = memoryStore()
  const failingStore: KeyValueStore = {
    read: store.read,
    write: (key, value) => {
      if (key === playerSaveKeys.games) throw new Error('QuotaExceededError')
      store.write(key, value)
    },
  }
  const { controller, events, completions, storage } = harness(newLevelGame(), { store: failingStore })
  for (let question = 0; question < 10; question++) {
    controller.sceneReady()
    controller.choose(wrongChoiceId(controller.game))
    controller.next()
  }
  assert.equal(completions.length, 1, 'the summary still shows')
  assert.equal(storage.takeUnavailableNotice(), true)
  assert.equal(savedGame(store).phase, 'summary')
  assert.equal(events.filter((event) => event.name === 'game_completed').length, 1)

  const reloaded = new PlayerSave(store, 'tab-after-reload', catalog)
  assert.equal(reloaded.loadActiveGame(), null)
  assert.deepEqual(Object.values(reloaded.loadProgress().games), [{ level: 'easy', correct: 0 }])
})

/** An Easy game paused in the question of the third question after two correct answers, so the skip is on offer. */
function pausedAtThirdStop(store?: KeyValueStore) {
  const setup = harness(newLevelGame(), { store })
  for (let stop = 0; stop < 2; stop++) {
    setup.controller.sceneReady()
    setup.controller.choose(correctChoiceId(setup.controller.game))
    setup.controller.next()
  }
  setup.controller.sceneReady()
  setup.advance(4_000)
  setup.controller.pause()
  setup.takeCalls()
  setup.events.length = 0
  const spot: string[] = []
  const listener: VideoSpotListener = { started: () => spot.push('started'), finished: (outcome) => spot.push(`finished ${outcome}`) }
  return { ...setup, spot, listener }
}

const answer = (request: RewardedAdRequest, outcome: RewardedAdOutcome) => request.onResult({ attemptId: request.attemptId, outcome })

test('a completed spot skips the question with the streak kept, once, and sends no gameplay signal', () => {
  const { controller, adRequests, takeCalls, events, spot, listener, store } = pausedAtThirdStop()
  assert.equal(controller.requestSkip('attempt-1', listener), true)
  assert.equal(savedGame(store).skipAttemptId, 'attempt-1')
  assert.deepEqual(takeCalls(), ['requestRewardedAd attempt-1'])
  assert.equal(controller.requestSkip('attempt-2', listener), false, 'one attempt at a time')
  const [request] = adRequests
  request.onStart()
  answer(request, 'completed')
  answer(request, 'completed')
  assert.deepEqual(takeCalls(), ['muteForAd', 'restoreAfterAd', 'track rewarded_ad_outcome', 'track question_resolved', 'track lifeline_used'], 'a video moves no coins, so no coin cue')
  assert.deepEqual(spot, ['started', 'finished completed'])
  assert.deepEqual(events, [
    { name: 'rewarded_ad_outcome', placement: 'skip', outcome: 'completed' },
    { name: 'question_resolved', cityId: controller.game.stops[2].cityId, index: 3, mode: 'easy', outcome: 'skipped' },
    { name: 'lifeline_used', lifeline: 'skipVideo', mode: 'easy' },
  ])
  assert.equal(controller.game.phase, 'feedback')
  assert.equal(controller.game.streak, 2)
  assert.equal(controller.game.correct, 2)
  assert.equal(controller.requestSkip('attempt-3', listener), false, 'the lifeline is used')
})

for (const outcome of ['cancelled', 'unavailable'] as const) {
  test(`a ${outcome} spot keeps the question paused with its time, and going back starts gameplay again`, () => {
    const { controller, adRequests, takeCalls, events, spot, listener, advance } = pausedAtThirdStop()
    controller.requestSkip('attempt-1', listener)
    takeCalls()
    if (outcome === 'cancelled') adRequests[0].onStart()
    answer(adRequests[0], outcome)
    assert.deepEqual(events, [{ name: 'rewarded_ad_outcome', placement: 'skip', outcome }])
    assert.ok(takeCalls().includes('restoreAfterAd'))
    assert.deepEqual(spot.at(-1), `finished ${outcome}`)
    assert.equal(controller.game.paused, true)
    assert.equal(controller.game.skipAttemptId, null)
    advance(30_000)
    assert.equal(controller.remainingMs(), 21_000)
    controller.resume()
    assert.deepEqual(takeCalls(), ['gameplayStart'])
    advance(1_000)
    assert.equal(controller.remainingMs(), 20_000)
    controller.pause()
    assert.equal(controller.requestSkip('attempt-2', listener), true, 'the lifeline is still there')
  })
}

test('a late completed after a cancelled spot skips nothing and is not reported again', () => {
  const { controller, adRequests, events, listener } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onStart()
  answer(adRequests[0], 'cancelled')
  controller.resume()
  answer(adRequests[0], 'completed')
  assert.equal(controller.game.phase, 'question')
  assert.deepEqual(events, [{ name: 'rewarded_ad_outcome', placement: 'skip', outcome: 'cancelled' }])
})

test('a result with a foreign attempt ID changes nothing', () => {
  const { controller, adRequests, events, spot, listener } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onResult({ attemptId: 'other', outcome: 'completed' })
  assert.equal(controller.game.skipAttemptId, 'attempt-1')
  assert.deepEqual(events, [])
  assert.deepEqual(spot, [])
})

test('a hung spot given up restores the sound, runs the question from its time and ignores the late result', () => {
  const { controller, adRequests, takeCalls, events, listener, advance } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onStart()
  takeCalls()
  advance(90_000)
  controller.abandonVideo()
  assert.deepEqual(takeCalls(), ['restoreAfterAd', 'gameplayStart'])
  assert.equal(controller.remainingMs(), 21_000)
  answer(adRequests[0], 'completed')
  assert.equal(controller.game.phase, 'question')
  assert.deepEqual(events, [])
  assert.equal(controller.game.usedLifelines.includes('skipVideo'), false)
  assert.deepEqual(takeCalls(), ['gameplayStart'], 'the adapter dropped the first start while the portal had no result')
  answer(adRequests[0], 'completed')
  assert.deepEqual(takeCalls(), [], 'a repeated late result sends nothing')
})

test('the late result of a given up spot is told once, also after the player left the game', () => {
  const { controller, adRequests, takeCalls, freed, listener } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onStart()
  controller.abandonVideo()
  controller.leave()
  takeCalls()
  answer(adRequests[0], 'completed')
  answer(adRequests[0], 'completed')
  assert.equal(freed(), 1)
  assert.deepEqual(takeCalls(), [], 'the game that was left sends no signal itself')
})

test('a late result of a hung spot sends no gameplay signal when the question is not running', () => {
  const { controller, adRequests, takeCalls, listener } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onStart()
  controller.abandonVideo()
  controller.pause()
  takeCalls()
  answer(adRequests[0], 'completed')
  assert.deepEqual(takeCalls(), [])
})

test('hiding the page during a spot sends no gameplay signal', () => {
  const { controller, adRequests, takeCalls, listener } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onStart()
  takeCalls()
  controller.pageHidden()
  assert.deepEqual(takeCalls(), [])
  assert.equal(controller.game.skipAttemptId, 'attempt-1')
})

test('the skip is not offered before the third stop or outside the pause', () => {
  const early = harness(newLevelGame())
  early.controller.sceneReady()
  early.controller.pause()
  assert.equal(early.controller.requestSkip('attempt-1', { started() {}, finished() {} }), false)
  const { controller, adRequests, listener } = pausedAtThirdStop()
  controller.resume()
  assert.equal(controller.requestSkip('attempt-2', listener), false)
  assert.equal(early.adRequests.length + adRequests.length, 0)
})

test('a tab that loses the game during a spot restores the sound and ignores the result', () => {
  const { controller, adRequests, takeCalls, events, store, listener, spot } = pausedAtThirdStop()
  controller.requestSkip('attempt-1', listener)
  adRequests[0].onStart()
  takeCalls()
  new PlayerSave(store, 'tab-2', catalog).resumeGame()
  controller.ownershipChecked(false)
  assert.deepEqual(takeCalls(), ['restoreAfterAd', 'gameplayStop'])
  answer(adRequests[0], 'completed')
  assert.deepEqual(events, [])
  assert.deepEqual(spot, ['started'])
})

const walletOf = (coins: number) => ({ wallet: JSON.stringify({ version: 2, data: { earned: { old: { answers: coins, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} } }) })

function memoryStoreWith(coins: number) {
  const store = memoryStore()
  for (const [key, value] of Object.entries(walletOf(coins))) store.values.set(key, value)
  return store
}

test('a second 50:50 is paid from the balance read from the save, tracked as used and spent, and plays the coin cue', () => {
  const { controller, storage, events, takeCalls, store } = harness(newLevelGame(), { store: memoryStoreWith(100) })
  controller.sceneReady()
  controller.useFiftyFifty()
  controller.choose(correctChoiceId(controller.game))
  controller.next()
  controller.sceneReady()
  controller.pause()
  events.length = 0
  takeCalls()
  assert.equal(controller.payHelp('fiftyFifty'), true)
  assert.equal(controller.game.hiddenChoiceIds.length, 2)
  assert.equal(storage.loadRewards().balance, 70)
  assert.equal(savedGame(store).coinsSpent, 30)
  assert.deepEqual(events, [
    { name: 'lifeline_used', lifeline: 'fiftyFifty', mode: 'easy' },
    { name: 'coins_spent', amount: 30, reason: 'help_fifty' },
  ])
  assert.ok(takeCalls().includes('play coin'))
  assert.equal(controller.payHelp('fiftyFifty'), false, 'once per question')
  assert.equal(storage.loadRewards().balance, 70)
})

test('a payment the balance does not cover changes nothing and plays nothing', () => {
  const { controller, storage, events, takeCalls } = harness(newLevelGame(), { store: memoryStoreWith(10) })
  controller.sceneReady()
  controller.useExtraTime()
  controller.choose(correctChoiceId(controller.game))
  controller.next()
  controller.sceneReady()
  controller.pause()
  events.length = 0
  takeCalls()
  assert.equal(controller.payHelp('extraTime'), false)
  assert.equal(storage.loadRewards().balance, 10)
  assert.deepEqual(events, [])
  assert.deepEqual(takeCalls(), [])
})

test('the balance is read fresh at payment, so coins spent by another tab are not spent twice', () => {
  const store = memoryStoreWith(40)
  const { controller, storage } = harness(newLevelGame(), { store })
  controller.sceneReady()
  controller.useExtraTime()
  controller.choose(correctChoiceId(controller.game))
  controller.next()
  controller.sceneReady()
  controller.pause()
  const otherTab = new PlayerSave(store, 'tab-2', catalog)
  const wallet = JSON.parse(store.values.get('wallet') ?? '')
  wallet.data.purchases = { train: 30 }
  store.values.set('wallet', JSON.stringify(wallet))
  assert.equal(otherTab.loadRewards().balance, 10)
  assert.equal(controller.payHelp('extraTime'), false)
  assert.equal(storage.loadRewards().balance, 10)
})

test('the skip for coins resolves the question as skipped, keeps the streak and tracks the skip and its coins', () => {
  const { controller, storage, events, takeCalls } = pausedAtThirdStop(memoryStoreWith(100))
  events.length = 0
  takeCalls()
  assert.equal(controller.skipWithCoins(), true)
  assert.equal(controller.game.results[2].outcome, 'skipped')
  assert.equal(controller.game.streak, 2)
  assert.equal(storage.loadRewards().balance, 40)
  assert.deepEqual(events, [
    { name: 'question_resolved', cityId: controller.game.stops[2].cityId, index: 3, mode: 'easy', outcome: 'skipped' },
    { name: 'lifeline_used', lifeline: 'skipVideo', mode: 'easy' },
    { name: 'coins_spent', amount: 60, reason: 'skip' },
  ])
  assert.ok(takeCalls().includes('play coin'))
  assert.equal(controller.skipWithCoins(), false, 'once per game')
})

for (const help of ['fiftyFifty', 'extraTime'] as const) {
  test(`${help} for a video is asked for its own spot, applied on completion without coins or the coin cue`, () => {
    const { controller, adRequests, events, takeCalls, storage, spot, listener, advance } = pausedAtThirdStop()
    // The first use of each help is free, so a video is asked only for the paid second use.
    controller.resume()
    controller[help === 'fiftyFifty' ? 'useFiftyFifty' : 'useExtraTime']()
    controller.choose(correctChoiceId(controller.game))
    controller.next()
    controller.sceneReady()
    controller.pause()
    events.length = 0
    takeCalls()
    const balanceBefore = storage.loadRewards().balance
    assert.equal(controller.requestHelp(help, 'attempt-1', listener), true)
    assert.equal(controller.requestHelp(help, 'attempt-2', listener), false, 'one attempt at a time')
    const [request] = adRequests
    assert.equal(request.placement, help === 'fiftyFifty' ? 'help_fifty' : 'help_time')
    request.onStart()
    advance(30_000)
    answer(request, 'completed')
    answer(request, 'completed')
    assert.deepEqual(spot, ['started', 'finished completed'])
    assert.deepEqual(events, [
      { name: 'rewarded_ad_outcome', placement: request.placement, outcome: 'completed' },
      { name: 'lifeline_used', lifeline: help, mode: 'easy' },
    ])
    assert.equal(storage.loadRewards().balance, balanceBefore, 'a video costs no coins')
    assert.equal(controller.game.paused, true, 'the window resumes the question')
    assert.equal(controller.game.questionHelp.includes(help), true)
    assert.equal(takeCalls().filter((call) => call === 'play coin').length, 0, 'the coin cue is for coins only')
  })

  test(`a cancelled or unavailable ${help} video applies nothing and costs nothing`, () => {
    const setup = pausedAtThirdStop()
    const { controller, adRequests, events, listener, storage } = setup
    controller.resume()
    controller[help === 'fiftyFifty' ? 'useFiftyFifty' : 'useExtraTime']()
    controller.choose(correctChoiceId(controller.game))
    controller.next()
    controller.sceneReady()
    controller.pause()
    events.length = 0
    const balanceBefore = storage.loadRewards().balance
    controller.requestHelp(help, 'attempt-1', listener)
    answer(adRequests[0], 'cancelled')
    assert.deepEqual(events, [{ name: 'rewarded_ad_outcome', placement: adRequests[0].placement, outcome: 'cancelled' }])
    assert.equal(controller.game.questionHelp.includes(help), false)
    assert.equal(storage.loadRewards().balance, balanceBefore)
    assert.equal(controller.requestHelp(help, 'attempt-2', listener), true, 'the offer is still there')
  })
}

test('offering a video tracks the spot of the help', () => {
  const { controller, events } = harness(newLevelGame())
  controller.videoOffered('fiftyFifty')
  controller.videoOffered('extraTime')
  controller.videoOffered('skipVideo')
  assert.deepEqual(events, [
    { name: 'rewarded_ad_offered', placement: 'help_fifty' },
    { name: 'rewarded_ad_offered', placement: 'help_time' },
    { name: 'rewarded_ad_offered', placement: 'skip' },
  ])
})
