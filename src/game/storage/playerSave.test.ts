import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Difficulty } from '../../content/types.ts'
import type { KeyValueStore } from '../../platform/types.ts'
import { earnedPieces } from '../logic/collection.ts'
import { dailyChallenge, startDailyGame, type DailyQuestionResult, type DailyScores } from '../logic/dailyChallenge.ts'
import { startLevelGame, type DailyGameState, type GameState, type LevelGameState } from '../logic/game.ts'
import { cityId, mixedCatalog, mixedStops, nextStart, playOutcomes } from '../logic/mixedCatalog.test.ts'
import { applyGame, firstPlayerProgress, type PlayerProgress } from '../logic/playerProgress.ts'
import { currentStop, initialPlayState, reduceRun, type StopOutcome } from '../logic/run.ts'
import type { RouteRun } from './routeSave.ts'
import { PlayerSave } from './playerSave.ts'
import { defaultSettings, ownsActiveGame, playerSaveKeys } from './playerSaveSchema.ts'

const catalog = mixedCatalog(20)
const stops = mixedStops(catalog)
const levelCode: Record<Difficulty, string> = { easy: 'E', hard: 'H', expert: 'X' }

interface TestStore extends KeyValueStore {
  values: Map<string, string>
}

function memoryStore(initial: Record<string, unknown> = {}): TestStore {
  const values = new Map(Object.entries(initial).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]))
  return {
    values,
    read: (key) => values.get(key) ?? null,
    write: (key, value) => {
      values.set(key, value)
    },
  }
}

function v1(data: unknown): string {
  return JSON.stringify({ version: 1, data })
}

function stored(store: TestStore, key: string): unknown {
  const value = store.values.get(key)
  return value === undefined ? undefined : (JSON.parse(value) as { data: unknown }).data
}

/** A level game of ten cities from `firstCity`, question `number` of each, dealt from `levelRoundNumber`. */
function levelGame(
  level: Difficulty,
  gameId: string,
  number: number,
  options: { firstCity?: number; levelRoundNumber?: number; progress?: PlayerProgress } = {},
): LevelGameState {
  const questions = Array.from({ length: 10 }, (_, index) => {
    const city = cityId((options.firstCity ?? 0) + index)
    return { questionId: `${city}${levelCode[level]}${number}`, cityId: city, levelRoundNumber: options.levelRoundNumber ?? 1 }
  })
  return startLevelGame({
    deal: { level, questions },
    stops,
    gameId,
    startedAtMs: nextStart(),
    progress: options.progress ?? firstPlayerProgress(catalog),
    catalog,
    untimed: false,
    random: () => 0.5,
  })
}

function dailyGame(utcDate: string, gameId: string): DailyGameState {
  const challenge = dailyChallenge(catalog, utcDate)
  assert.ok(challenge)
  return startDailyGame({ challenge, stops, gameId, startedAtMs: nextStart(), progress: firstPlayerProgress(catalog), catalog, untimed: false })
}

function correct(count: number): StopOutcome[] {
  return Array.from({ length: count }, () => 'correct')
}

/** Plays the whole game: the first `correctCount` questions right, the rest wrong. */
function finished<State extends GameState>(game: State, correctCount: number): State {
  return playOutcomes(game, game.stops.map((_, index) => (index < correctCount ? 'correct' : 'wrong')))
}

/** The slot results a finished daily game saves with its score, read from the game's own questions and results. */
function slotResults(game: DailyGameState): DailyQuestionResult[] {
  return game.stops.map((question, index) => ({ cityId: question.cityId, questionId: question.stopId, outcome: game.results[index].outcome }))
}

/** Plays `outcomes` through the reducer and checkpoints after each result, as the app does. */
function playAndCheckpoint<State extends GameState>(save: PlayerSave, game: State, outcomes: StopOutcome[]): State {
  let state = game
  for (const outcome of outcomes) {
    state = playOutcomes(state, [outcome])
    assert.equal(save.saveGameCheckpoint(state), 'written')
  }
  return state
}

/** Answers the first question and pauses on the second with 50:50 used and 3 s spent. */
function midGame<State extends GameState>(game: State): State {
  let state = playOutcomes(game, ['correct'])
  state = reduceRun(state, { type: 'sceneReady', round: state.round })
  state = reduceRun(state, { type: 'useFiftyFifty', round: state.round, elapsedMs: 1_000 })
  return reduceRun(state, { type: 'pause', round: state.round, elapsedMs: 2_000 })
}

/** A route-era run as the route app saved it: ten stops of a city, or the first three as its daily challenge. */
function routeRun(cityIdOfRun: string, runId: string, daily: { utcDate: string; catalogEffectiveUtcDate: string } | null = null): RouteRun {
  const stops = Array.from({ length: daily ? 3 : 10 }, (_, index) => ({
    stopId: `R${index}`,
    routeStopNumber: index + 1,
    timeLimitMs: 25_000,
    choiceIds: [`R${index}-a`, `R${index}-b`, `R${index}-c`, `R${index}-d`],
    correctChoiceId: `R${index}-b`,
  }))
  return { runId, mode: daily ? 'daily' : 'city', cityId: cityIdOfRun, daily, ...initialPlayState(stops, false) }
}

const routeCityRun = (cityIdOfRun: string, runId: string) => routeRun(cityIdOfRun, runId)

function finishRouteRun(run: RouteRun, correctCount: number): RouteRun {
  let state = run
  while (state.phase !== 'summary') {
    state = reduceRun(state, { type: 'sceneReady', round: state.round })
    const stop = currentStop(state)
    const choiceId = state.results.length < correctCount ? stop.correctChoiceId : stop.choiceIds[0]
    state = reduceRun(state, { type: 'choose', round: state.round, choiceId, elapsedMs: 0 })
    state = reduceRun(state, { type: 'next', round: state.round })
  }
  return state
}

const routeProgress = { completedCityIds: ['c00', 'c01'], bestStars: { c00: 2, c01: 1 }, postcardCityIds: ['c00', 'c01'] }
const routeDailyResults = { '2026-12-02': { cityId: 'c03', correct: 2 }, '2026-12-03': { cityId: 'c04', correct: 3 } }

test('an empty store opens with first-game progress, no scores, no game and no notices', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.deepEqual(save.loadProgress(), firstPlayerProgress(catalog))
  assert.deepEqual(save.loadDailyScores(), {})
  assert.deepEqual(save.loadSettings(), defaultSettings)
  assert.equal(save.loadActiveGame(), null)
  assert.equal(save.isActiveGameOwner(), false)
  assert.equal(save.formatNoticePending(), false)
  assert.equal(save.takeUnavailableNotice(), false)
  assert.deepEqual([...store.values.keys()], ['route-migration'])
})

test('each progress field, the daily scores and the game live under their own key as versioned JSON', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  const game = finished(levelGame('easy', 'g1', 1), 10)
  save.startGame(game)
  assert.equal(save.completeGame(game).status, 'completed')
  const daily = finished(dailyGame('2026-12-02', 'd1'), 5)
  save.startGame(daily)
  assert.equal(save.completeGame(daily).status, 'completed')
  save.saveSettings({ ...defaultSettings, locale: 'cs' })
  // The route-era save has no legacy stars or postcards, so the merge leaves those sections unwritten.
  assert.deepEqual(
    [...store.values.keys()].sort(),
    ['active-game', 'correct-questions', 'daily-scores', 'first-played', 'games', 'last-played-city', 'last-played-level', 'level-rounds', 'played-questions', 'route-migration', 'settings', 'unlocked-levels', 'wallet'],
  )
  for (const [key, value] of store.values) {
    assert.deepEqual(Object.keys(JSON.parse(value) as object).sort(), ['data', 'version'])
    // Only the reward sections have the format of version 2; the rest stays readable by a version 1 build.
    assert.equal((JSON.parse(value) as { version: unknown }).version, ['wallet', 'first-played'].includes(key) ? 2 : 1, key)
  }
  assert.deepEqual(stored(store, playerSaveKeys.games), { g1: { level: 'easy', correct: 10 } })
  assert.deepEqual(stored(store, playerSaveKeys.dailyScores), { '2026-12-02': { correct: 5, questionCount: 5, questions: slotResults(daily) } })
  assert.deepEqual(stored(store, playerSaveKeys.unlockedLevels), ['easy', 'hard'])
  assert.equal(stored(store, playerSaveKeys.activeGame), null)
})

test('a damaged section falls back to its default on its own; invalid entries are dropped and valid ones kept', () => {
  const round2 = { number: 2, cityIds: ['c01', 'c00', 'c00', ''], playedIds: ['c00E1'], nextRoundPlayedIds: [] }
  const store = memoryStore({
    'route-migration': v1({ formatNoticePending: false }),
    'correct-questions': '{"version":1,"data":["c00E1"',
    'played-questions': v1(['c00E2', 'c00E1', 'c00E1', '', 7]),
    'level-rounds': v1({ easy: round2, hard: { number: 0, cityIds: [] }, expert: 'x' }),
    games: v1({ g1: { level: 'hard', correct: 7 }, g2: { level: 'master', correct: 5 }, g3: { level: 'easy', correct: 11 }, g4: { level: 'easy', correct: 1.5 } }),
    'legacy-stars': v1(-3),
    'unlocked-levels': v1(['expert', 'expert', 'legend']),
    'legacy-postcards': v1(['c02', null]),
    'last-played-city': v1({ cityId: 'c04', gameStartedAtMs: 5, questionNumber: 11 }),
    'last-played-level': v1({ level: 'hard', gameStartedAtMs: 5 }),
    'daily-scores': v1({
      '2026-12-02': { correct: 3, questionCount: 3 },
      '2026-12-03': { correct: 5, questionCount: 5 },
      '2026-02-30': { correct: 1, questionCount: 5 },
      '2026-12-04': { correct: 4, questionCount: 3 },
      '2026-12-05': { correct: 2, questionCount: 4 },
    }),
  })
  const save = new PlayerSave(store, 'tab-a', catalog)
  const first = firstPlayerProgress(catalog)
  assert.deepEqual(save.loadProgress(), {
    correctQuestionIds: [],
    playedQuestionIds: ['c00E1', 'c00E2'],
    levelRounds: { easy: { number: 2, cityIds: ['c00', 'c01'], playedIds: ['c00E1'], nextRoundPlayedIds: [] }, hard: first.levelRounds.hard, expert: first.levelRounds.expert },
    games: { g1: { level: 'hard', correct: 7 } },
    legacyStars: 0,
    unlockedLevels: ['easy', 'expert'],
    legacyPostcardCityIds: ['c02'],
    lastPlayedCity: null,
    lastPlayedLevel: { level: 'hard', gameStartedAtMs: 5 },
  })
  assert.deepEqual(save.loadDailyScores(), { '2026-12-02': { correct: 3, questionCount: 3 }, '2026-12-03': { correct: 5, questionCount: 5 } })
  assert.equal(save.takeUnavailableNotice(), false)
})

test('the chosen traveller is saved; a save from before the choice or with an unknown traveller gets the photographer', () => {
  const settings = (data: Record<string, unknown>) => new PlayerSave(memoryStore({ settings: v1({ ...defaultSettings, ...data }) }), 'tab-a', catalog).loadSettings()
  const beforeTheChoice = Object.fromEntries(Object.entries(defaultSettings).filter(([key]) => key !== 'traveller'))
  assert.equal(new PlayerSave(memoryStore({ settings: v1({ ...beforeTheChoice, locale: 'cs' }) }), 'tab-a', catalog).loadSettings().traveller, 'fotografka')
  assert.equal(settings({ traveller: 'pilotka' }).traveller, 'pilotka')
  assert.equal(settings({ traveller: 'dragon' }).traveller, 'fotografka')
  assert.equal(settings({ traveller: 3 }).traveller, 'fotografka')
  // An invalid traveller costs nothing else of the settings.
  assert.equal(settings({ traveller: 'dragon', untimed: true }).untimed, true)

  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  save.saveSettings({ ...save.loadSettings(), traveller: 'trpaslik' })
  assert.equal(new PlayerSave(store, 'tab-b', catalog).loadSettings().traveller, 'trpaslik')
})

test('a daily score keeps its slot results only when they are five valid results matching the score; the score stays either way', () => {
  const results = (outcomes: StopOutcome[]) => outcomes.map((outcome, index) => ({ cityId: cityId(index), questionId: `${cityId(index)}E1`, outcome }))
  const consistent = results(['correct', 'wrong', 'timeout', 'skipped', 'correct'])
  const scores = {
    '2026-12-01': { correct: 2, questionCount: 3 },
    '2026-12-02': { correct: 4, questionCount: 5 },
    '2026-12-03': { correct: 2, questionCount: 5, questions: consistent },
    '2026-12-04': { correct: 3, questionCount: 5, questions: consistent },
    '2026-12-05': { correct: 2, questionCount: 5, questions: consistent.slice(0, 4) },
    '2026-12-06': { correct: 2, questionCount: 5, questions: [...consistent, consistent[1]] },
    '2026-12-07': { correct: 2, questionCount: 5, questions: [...consistent.slice(0, 4), { ...consistent[4], outcome: 'right' }] },
    '2026-12-08': { correct: 2, questionCount: 5, questions: [{ ...consistent[0], cityId: '' }, ...consistent.slice(1)] },
    '2026-12-09': { correct: 2, questionCount: 5, questions: [{ ...consistent[0], questionId: 7 }, ...consistent.slice(1)] },
    '2026-12-10': { correct: 2, questionCount: 5, questions: [null, ...consistent.slice(1)] },
    '2026-12-11': { correct: 2, questionCount: 5, questions: { ...consistent } },
    '2026-12-12': { correct: 2, questionCount: 3, questions: consistent },
  }
  const store = memoryStore({ 'route-migration': v1({ formatNoticePending: false }), 'daily-scores': v1(scores) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  const loaded = save.loadDailyScores()
  assert.deepEqual(loaded['2026-12-03'], { correct: 2, questionCount: 5, questions: consistent })
  for (const [utcDate, score] of Object.entries(scores)) {
    if (utcDate !== '2026-12-03') assert.deepEqual(loaded[utcDate], { correct: score.correct, questionCount: score.questionCount }, utcDate)
  }
  // Reading leaves the section as stored, still version 1.
  assert.equal(store.values.get('daily-scores'), v1(scores))
})

test('a daily game finished on a date whose stored score has no slot results keeps that score without them', () => {
  const store = memoryStore({ 'route-migration': v1({ formatNoticePending: false }), 'daily-scores': v1({ '2026-12-02': { correct: 1, questionCount: 5 } }) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  const daily = finished(dailyGame('2026-12-02', 'd1'), 5)
  save.startGame(daily)
  assert.equal(save.completeGame(daily).status, 'completed')
  const today = finished(dailyGame('2026-12-03', 'd2'), 3)
  save.startGame(today)
  assert.equal(save.completeGame(today).status, 'completed')
  assert.deepEqual(stored(store, playerSaveKeys.dailyScores), {
    '2026-12-02': { correct: 1, questionCount: 5 },
    '2026-12-03': { correct: 3, questionCount: 5, questions: slotResults(today) },
  })
})

test('a section written by a newer version is neither used nor overwritten and the session keeps its own in memory', () => {
  const newerGames = JSON.stringify({ version: 3, data: { g0: { level: 'expert', correct: 10, medal: 'gold' } } })
  const newerScores = JSON.stringify({ version: 3, data: {} })
  const store = memoryStore({ games: newerGames, 'daily-scores': newerScores })
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.deepEqual(save.loadProgress().games, {})

  const game = finished(levelGame('easy', 'g1', 1), 4)
  save.startGame(game)
  assert.equal(save.completeGame(game).status, 'completed')
  const daily = finished(dailyGame('2026-12-02', 'd1'), 2)
  save.startGame(daily)
  assert.equal(save.completeGame(daily).status, 'completed')

  assert.equal(store.values.get('games'), newerGames)
  assert.equal(store.values.get('daily-scores'), newerScores)
  assert.deepEqual(save.loadProgress().games, { g1: { level: 'easy', correct: 4 } })
  assert.deepEqual(save.loadDailyScores(), { '2026-12-02': { correct: 2, questionCount: 5, questions: slotResults(daily) } })
  assert.equal(stored(store, playerSaveKeys.activeGame), null)
  assert.equal(save.takeUnavailableNotice(), true)
  assert.equal(save.takeUnavailableNotice(), false)
})

test('a section with a missing or invalid version is damaged, falls back and may be overwritten without a notice', () => {
  for (const damaged of [JSON.stringify({ data: ['c00E1'] }), JSON.stringify({ version: 0, data: ['c00E1'] }), JSON.stringify({ version: '1', data: [] }), 'null', '[1]']) {
    const store = memoryStore({ 'correct-questions': damaged })
    const save = new PlayerSave(store, 'tab-a', catalog)
    assert.deepEqual(save.loadProgress().correctQuestionIds, [], damaged)
    const game = playOutcomes(levelGame('easy', 'g1', 1), ['correct'])
    save.startGame(game)
    assert.equal(save.saveGameCheckpoint(game), 'written')
    assert.deepEqual(stored(store, playerSaveKeys.correctQuestions), ['c00E1'])
    assert.equal(save.takeUnavailableNotice(), false, damaged)
  }
})

test('a level game and a daily game are saved at checkpoints and come back paused in a new session, unchanged otherwise', () => {
  for (const game of [levelGame('hard', 'g1', 2), dailyGame('2026-12-02', 'd1')]) {
    const store = memoryStore()
    const save = new PlayerSave(store, 'tab-a', catalog)
    save.startGame(game)
    assert.deepEqual(save.loadActiveGame(), game)
    assert.equal(save.isActiveGameOwner(), true)
    const paused = midGame(game)
    const pending = reduceRun(paused, { type: 'requestSkip', round: paused.round, attemptId: 'ad-1' })
    assert.equal(save.saveGameCheckpoint(pending), 'written')

    const reloaded = new PlayerSave(store, 'tab-b', catalog)
    assert.deepEqual(reloaded.loadActiveGame(), pending)
    assert.equal(reloaded.isActiveGameOwner(), false)
    assert.deepEqual(reloaded.resumeGame(), { ...pending, paused: true, skipAttemptId: null })
    assert.equal(reloaded.isActiveGameOwner(), true)
  }
})

test('the tab that resumes a game owns it and the previous tab can no longer write, discard or complete it', () => {
  const store = memoryStore()
  const tabA = new PlayerSave(store, 'tab-a', catalog)
  const game = levelGame('easy', 'g1', 1)
  tabA.startGame(game)
  const tabB = new PlayerSave(store, 'tab-b', catalog)
  const resumed = tabB.resumeGame()
  assert.ok(resumed)

  const raw = store.values.get(playerSaveKeys.activeGame) ?? null
  assert.equal(ownsActiveGame(raw, 'tab-a'), false)
  assert.equal(ownsActiveGame(raw, 'tab-b'), true)
  assert.equal(tabA.isActiveGameOwner(), false)
  const done = playOutcomes(game, correct(10))
  assert.equal(tabA.saveGameCheckpoint(playOutcomes(game, ['correct'])), 'notOwner')
  assert.equal(tabA.discardGame(game), 'notOwner')
  assert.deepEqual(tabA.completeGame(done), { status: 'notOwner' })
  assert.equal(store.values.get(playerSaveKeys.activeGame), raw)
  assert.deepEqual(tabB.loadProgress().correctQuestionIds, [])
  assert.deepEqual(tabB.loadProgress().games, {})

  const otherGame = levelGame('easy', 'g2', 2)
  assert.equal(tabB.saveGameCheckpoint(otherGame), 'notOwner')
  assert.equal(ownsActiveGame(null, 'tab-b'), false)
  assert.equal(ownsActiveGame('{"version":3,"data":null}', 'tab-b'), false)
  assert.equal(ownsActiveGame('{', 'tab-b'), false)
})

test('a stored game without the shape or consistency of GameState is not used and the progress stays', () => {
  const level = levelGame('easy', 'g1', 1)
  const daily = dailyGame('2026-12-02', 'd1')
  const answered = playOutcomes(level, ['correct', 'wrong'])
  const broken: unknown[] = [
    { ...level, stops: level.stops.slice(0, 5) },
    { ...level, kind: 'daily' },
    { ...level, level: 'master' },
    { ...level, daily: daily.daily },
    { ...level, gameId: '' },
    { ...level, startedAtMs: -1 },
    { ...level, progressAtStart: { pieces: [{ cityId: 'c00', piece: 'platinum' }], unlockedLevels: ['easy'] } },
    { ...level, progressAtStart: undefined },
    { ...level, stops: level.stops.map((question, index) => (index === 3 ? { ...question, level: 'hard' } : question)) },
    { ...level, stops: level.stops.map((question, index) => (index === 3 ? { ...question, levelRoundNumber: null } : question)) },
    { ...level, stops: level.stops.map((question, index) => (index === 3 ? { ...question, cityId: '' } : question)) },
    { ...level, stops: level.stops.map((question, index) => (index === 3 ? { ...question, hidesCityBeforeAnswer: 'no' } : question)) },
    { ...level, stops: level.stops.map((question, index) => (index === 3 ? { ...question, choiceIds: question.choiceIds.slice(1) } : question)) },
    { ...answered, correct: 2 },
    { ...answered, results: answered.results.slice(1) },
    { ...answered, phase: 'summary' },
    { ...daily, stops: [...daily.stops, level.stops[0]] },
    { ...daily, level: 'easy' },
    { ...daily, daily: null },
    { ...daily, stops: daily.stops.map((question, index) => (index === 0 ? { ...question, levelRoundNumber: 1 } : question)) },
    { ...daily, stops: [daily.stops[4], ...daily.stops.slice(1, 4), daily.stops[0]] },
  ]
  const progress = v1(['c00E1'])
  for (const game of broken) {
    const save = new PlayerSave(memoryStore({ 'active-game': v1({ ownerTabId: 'tab-a', game }), 'correct-questions': progress }), 'tab-a', catalog)
    assert.equal(save.loadActiveGame(), null, JSON.stringify(game).slice(0, 160))
    assert.equal(save.isActiveGameOwner(), false)
    assert.deepEqual(save.loadProgress().correctQuestionIds, ['c00E1'])
  }
  const save = new PlayerSave(memoryStore({ 'active-game': v1({ ownerTabId: '', game: level }) }), 'tab-a', catalog)
  assert.equal(save.loadActiveGame(), null)
  for (const game of [level, daily, answered, midGame(daily), playOutcomes(daily, ['wrong', 'timeout', 'skipped'])]) {
    assert.deepEqual(new PlayerSave(memoryStore({ 'active-game': v1({ ownerTabId: 'tab-a', game }) }), 'tab-a', catalog).loadActiveGame(), game)
  }
})

test('results are counted at every checkpoint, once, and the summary reports a piece earned during the game once', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  const first = levelGame('easy', 'g1', 1)
  save.startGame(first)
  const finishedFirst = playAndCheckpoint(save, first, correct(10))
  assert.equal(save.completeGame(finishedFirst).status, 'completed')

  const second = levelGame('easy', 'g2', 2, { progress: save.loadProgress() })
  save.startGame(second)
  assert.deepEqual(save.loadProgress().lastPlayedLevel, { level: 'easy', gameStartedAtMs: second.startedAtMs })
  const halfway = playAndCheckpoint(save, second, ['correct', 'wrong', 'skipped', 'correct'])
  assert.deepEqual(save.loadProgress().playedQuestionIds.filter((id) => id.endsWith('E2')), ['c00E2', 'c01E2', 'c02E2', 'c03E2'])
  assert.deepEqual(earnedPieces(save.loadProgress(), catalog), [
    { cityId: 'c00', piece: 'postcard' },
    { cityId: 'c03', piece: 'postcard' },
  ])

  // Counting the same results again, or an older state of the game, changes no progress section.
  const withoutGame = (values: Map<string, string>) => new Map([...values].filter(([key]) => key !== playerSaveKeys.activeGame))
  const counted = withoutGame(store.values)
  assert.equal(save.saveGameCheckpoint(halfway), 'written')
  assert.equal(save.saveGameCheckpoint(second), 'written')
  assert.deepEqual(withoutGame(store.values), counted)

  // A reload in the middle of the game: the progress keeps what was counted and the game goes on from the checkpoint.
  assert.equal(save.saveGameCheckpoint(halfway), 'written')
  const reloaded = new PlayerSave(store, 'tab-reloaded', catalog)
  const resumed = reloaded.resumeGame()
  assert.ok(resumed)
  const resumedPlaying = reduceRun(resumed, { type: 'resume', round: resumed.round })
  const done = playAndCheckpoint(reloaded, resumedPlaying, correct(6))
  const completion = reloaded.completeGame(done)
  assert.equal(completion.status, 'completed')
  assert.ok(completion.status === 'completed')
  assert.deepEqual(completion.progress, applyGame(applyGame(firstPlayerProgress(catalog), finishedFirst, catalog), done, catalog))
  assert.deepEqual(completion.summary.newPieces.map((piece) => piece.cityId), ['c00', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09'])
  assert.deepEqual(completion.progress.games, { g1: { level: 'easy', correct: 10 }, g2: { level: 'easy', correct: 8 } })

  const afterCompletion = new Map(store.values)
  assert.deepEqual(reloaded.completeGame(done), { status: 'notOwner' })
  new PlayerSave(store, 'tab-c', catalog)
  assert.deepEqual(new Map(store.values), afterCompletion)
})

test('a discarded game keeps the results the player saw and removes only the game', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  const game = levelGame('easy', 'g1', 1)
  save.startGame(game)
  const answered = playOutcomes(game, ['correct', 'wrong', 'correct'])
  assert.equal(save.discardGame(answered), 'written')
  const progress = save.loadProgress()
  assert.deepEqual(progress.playedQuestionIds, ['c00E1', 'c01E1', 'c02E1'])
  assert.deepEqual(progress.correctQuestionIds, ['c00E1', 'c02E1'])
  assert.deepEqual(progress.levelRounds.easy.playedIds, ['c00E1', 'c01E1', 'c02E1'])
  assert.deepEqual(progress.games, {})
  assert.deepEqual(progress.unlockedLevels, ['easy'])
  assert.equal(save.loadActiveGame(), null)
  assert.equal(save.discardGame(answered), 'notOwner')
})

test('a stored game that reached its summary completes by itself when the save opens, without doubling anything', () => {
  for (const done of [finished(levelGame('easy', 'g1', 1), 4), finished(dailyGame('2026-12-02', 'd1'), 3)]) {
    const store = memoryStore()
    const save = new PlayerSave(store, 'tab-a', catalog)
    save.startGame(done)
    assert.equal(save.saveGameCheckpoint(done), 'written')
    if (done.kind === 'level') assert.deepEqual(stored(store, playerSaveKeys.games), { g1: { level: 'easy', correct: 4 } })

    const reloaded = new PlayerSave(store, 'tab-b', catalog)
    assert.equal(reloaded.loadActiveGame(), null)
    if (done.kind === 'level') {
      assert.deepEqual(reloaded.loadProgress().games, { g1: { level: 'easy', correct: 4 } })
      assert.deepEqual(reloaded.loadProgress().unlockedLevels, ['easy', 'hard'])
    } else {
      assert.deepEqual(reloaded.loadDailyScores(), { '2026-12-02': { correct: 3, questionCount: 5, questions: slotResults(done) } })
      assert.deepEqual(reloaded.loadProgress().games, {})
    }
    const opened = new Map(store.values)
    new PlayerSave(store, 'tab-c', catalog)
    assert.deepEqual(new Map(store.values), opened)
    assert.deepEqual(save.completeGame(done), { status: 'notOwner' })
  }
})

test('completion rejects an unfinished game', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  const game = levelGame('easy', 'g1', 1)
  save.startGame(game)
  assert.throws(() => save.completeGame(playOutcomes(game, correct(9))), Error)
})

/** Runs `interleave` once, as another tab, right before this tab reads `key` while `armed`. */
function interleavingStore(store: TestStore, key: string, interleave: () => void): TestStore & { armed: boolean } {
  const interleaving = {
    values: store.values,
    armed: false,
    read: (readKey: string) => {
      if (interleaving.armed && readKey === key) {
        interleaving.armed = false
        interleave()
      }
      return store.read(readKey)
    },
    write: store.write,
  }
  return interleaving
}

test('K11: a tab completing its game while another tab starts and plays a new one keeps both tabs\' sections merged', () => {
  const store = memoryStore()
  const gameA = finished(levelGame('easy', 'gA', 1), 7)
  const gameB = levelGame('easy', 'gB', 2, { firstCity: 10 })
  let playedB: LevelGameState = gameB
  const tabB = new PlayerSave(store, 'tab-b', catalog)
  // Between tab A's ownership check and the merge of its sections, tab B starts and plays a new game and a third tab
  // has moved Hard on to round 2, so the progress A loaded is stale in every section.
  const shared = interleavingStore(store, playerSaveKeys.lastPlayedLevel, () => {
    tabB.startGame(gameB)
    playedB = playAndCheckpoint(tabB, gameB, ['correct', 'wrong', 'correct'])
    const rounds = tabB.loadProgress().levelRounds
    const easy = { ...rounds.easy, playedIds: [...rounds.easy.playedIds, 'c19E4'] }
    const hard = { number: 2, cityIds: ['c00'], playedIds: [], nextRoundPlayedIds: [] }
    store.write(playerSaveKeys.levelRounds, v1({ ...rounds, easy, hard }))
  })
  const tabA = new PlayerSave(shared, 'tab-a', catalog)
  tabA.startGame(gameA)
  shared.armed = true
  const completion = tabA.completeGame(gameA)
  assert.equal(completion.status, 'completed')
  assert.equal(shared.armed, false)

  const progress = tabB.loadProgress()
  const idsOfA = gameA.stops.map((question) => question.stopId)
  assert.deepEqual(progress.playedQuestionIds, [...idsOfA, 'c10E2', 'c11E2', 'c12E2'].sort())
  assert.deepEqual(progress.correctQuestionIds, [...idsOfA.slice(0, 7), 'c10E2', 'c12E2'].sort())
  assert.deepEqual(progress.levelRounds.easy.playedIds, [...idsOfA, 'c10E2', 'c11E2', 'c12E2', 'c19E4'].sort())
  assert.equal(progress.levelRounds.hard.number, 2)
  assert.deepEqual(progress.games, { gA: { level: 'easy', correct: 7 } })
  assert.deepEqual(progress.unlockedLevels, ['easy', 'hard'])
  assert.deepEqual(progress.lastPlayedLevel, { level: 'easy', gameStartedAtMs: gameB.startedAtMs })
  assert.deepEqual(progress.lastPlayedCity, { cityId: 'c12', gameStartedAtMs: gameB.startedAtMs, questionNumber: 3 })
  assert.deepEqual(tabB.loadActiveGame(), playedB)
  assert.equal(tabB.isActiveGameOwner(), true)
})

test('a checkpoint or discard does not overwrite a game another tab starts or resumes while the results are merged', () => {
  const takeovers: ((tabB: PlayerSave) => void)[] = [(tabB) => tabB.resumeGame(), (tabB) => tabB.startGame(levelGame('hard', 'gB', 1))]
  for (const takeOver of takeovers) {
    for (const write of ['checkpoint', 'discard'] as const) {
      const store = memoryStore()
      const tabB = new PlayerSave(store, 'tab-b', catalog)
      const shared = interleavingStore(store, playerSaveKeys.lastPlayedLevel, () => takeOver(tabB))
      const tabA = new PlayerSave(shared, 'tab-a', catalog)
      const game = levelGame('easy', 'gA', 1)
      tabA.startGame(game)
      const answered = playOutcomes(game, ['correct'])
      shared.armed = true
      const result = write === 'checkpoint' ? tabA.saveGameCheckpoint(answered) : tabA.discardGame(answered)
      assert.equal(shared.armed, false)
      assert.equal(result, 'notOwner', write)
      assert.equal(tabB.isActiveGameOwner(), true, write)
      assert.equal(ownsActiveGame(store.values.get(playerSaveKeys.activeGame) ?? null, 'tab-b'), true, write)
      assert.notDeepEqual(tabB.loadActiveGame(), answered)
      // The result counted before the takeover stays counted; merging makes that safe.
      assert.deepEqual(tabB.loadProgress().correctQuestionIds, ['c00E1'])
    }
  }
})

test('K10: a tab migrating at the same time as another keeps the notice the other tab already confirmed', () => {
  const run = routeCityRun('c02', 'run-1')
  const store = memoryStore({ progress: v1(routeProgress), 'active-run': v1({ ownerTabId: 'tab-old', run }) })
  const shared = interleavingStore(store, playerSaveKeys.legacyStars, () => {
    const tabB = new PlayerSave(store, 'tab-b', catalog)
    assert.equal(tabB.formatNoticePending(), true)
    tabB.confirmFormatNotice()
  })
  shared.armed = true
  const tabA = new PlayerSave(shared, 'tab-a', catalog)
  assert.equal(shared.armed, false)
  assert.equal(tabA.formatNoticePending(), false)
  assert.deepEqual(stored(store, playerSaveKeys.routeMigration), { formatNoticePending: false })
  assert.equal(tabA.loadProgress().legacyStars, 3)
})

test('K11: two tabs saving a daily score of the same date keep the first saved one', () => {
  const store = memoryStore()
  const tabA = new PlayerSave(store, 'tab-a', catalog)
  const tabB = new PlayerSave(store, 'tab-b', catalog)
  const first = finished(dailyGame('2026-12-02', 'd1'), 4)
  tabA.startGame(first)
  tabA.completeGame(first)
  const second = finished(dailyGame('2026-12-02', 'd2'), 1)
  tabB.startGame(second)
  assert.equal(tabB.completeGame(second).status, 'completed')
  assert.deepEqual(tabA.loadDailyScores(), { '2026-12-02': { correct: 4, questionCount: 5, questions: slotResults(first) } } satisfies DailyScores)
  assert.equal(slotResults(first).filter(({ outcome }) => outcome === 'correct').length, 4)
})

test('K10: a route-era save migrates once into legacy stars, postcards, unlocked levels and x/3 scores, settings unchanged', () => {
  const settings = v1({ ...defaultSettings, locale: 'cs', volume: 0.2 })
  const routeSave = { settings, progress: v1(routeProgress), 'daily-results': v1(routeDailyResults) }
  const store = memoryStore(routeSave)
  const save = new PlayerSave(store, 'tab-a', catalog)

  const progress = save.loadProgress()
  assert.equal(progress.legacyStars, 3)
  assert.deepEqual(progress.legacyPostcardCityIds, ['c00', 'c01'])
  assert.deepEqual(progress.unlockedLevels, ['easy', 'hard', 'expert'])
  assert.deepEqual({ ...progress, legacyStars: 0, legacyPostcardCityIds: [], unlockedLevels: ['easy'] }, firstPlayerProgress(catalog))
  assert.deepEqual(earnedPieces(progress, catalog), [{ cityId: 'c00', piece: 'postcard' }, { cityId: 'c01', piece: 'postcard' }])
  assert.deepEqual(save.loadDailyScores(), { '2026-12-02': { correct: 2, questionCount: 3 }, '2026-12-03': { correct: 3, questionCount: 3 } })
  assert.deepEqual(save.loadSettings(), { ...defaultSettings, locale: 'cs', volume: 0.2 })
  assert.equal(save.formatNoticePending(), false)
  for (const [key, value] of Object.entries(routeSave)) assert.equal(store.values.get(key), value)

  // Another tab, a reload and a later game: nothing is migrated twice.
  const migrated = new Map(store.values)
  new PlayerSave(store, 'tab-b', catalog)
  assert.deepEqual(new Map(store.values), migrated)
  const game = finished(levelGame('easy', 'g1', 1), 9)
  save.startGame(game)
  save.completeGame(game)
  const later = new PlayerSave(store, 'tab-c', catalog).loadProgress()
  assert.equal(later.legacyStars, 3)
  assert.deepEqual(later.games, { g1: { level: 'easy', correct: 9 } })
})

for (const failure of [
  { call: 'write', key: playerSaveKeys.legacyPostcards },
  { call: 'read', key: 'progress' },
] as const) {
  test(`K10: a migration whose ${failure.call} of "${failure.key}" fails is not marked done and completes in a later session`, () => {
    const store = memoryStore({
      progress: v1(routeProgress),
      'daily-results': v1(routeDailyResults),
      'active-run': v1({ ownerTabId: 'old-tab', run: routeRun('c05', 'r1') }),
    })
    let healed = false
    const failing: TestStore = {
      values: store.values,
      read: (key) => {
        if (failure.call === 'read' && key === failure.key && !healed) throw new Error('SecurityError')
        return store.read(key)
      },
      write: (key, value) => {
        if (failure.call === 'write' && key === failure.key && !healed) throw new Error('QuotaExceededError')
        store.write(key, value)
      },
    }
    const save = new PlayerSave(failing, 'tab-a', catalog)
    assert.equal(save.takeUnavailableNotice(), true)
    assert.equal(save.formatNoticePending(), true)
    assert.equal(store.values.has(playerSaveKeys.routeMigration), false)

    healed = true
    const reloaded = new PlayerSave(failing, 'tab-b', catalog)
    const progress = reloaded.loadProgress()
    assert.deepEqual(progress.legacyPostcardCityIds, ['c00', 'c01'])
    assert.equal(progress.legacyStars, 3)
    assert.equal(reloaded.formatNoticePending(), true)
    assert.deepEqual(stored(store, playerSaveKeys.routeMigration), { formatNoticePending: true })
  })
}

test('K10: one completed city with 1 star unlocks only Hard; no completed city keeps only Easy', () => {
  const oneStar = new PlayerSave(memoryStore({ progress: v1({ completedCityIds: ['c00'], bestStars: { c00: 1 }, postcardCityIds: ['c00'] }) }), 'tab-a', catalog)
  assert.deepEqual(oneStar.loadProgress().unlockedLevels, ['easy', 'hard'])
  const none = new PlayerSave(memoryStore({ progress: v1({ completedCityIds: [], bestStars: {}, postcardCityIds: [] }) }), 'tab-a', catalog)
  assert.deepEqual(none.loadProgress().unlockedLevels, ['easy'])
})

test('K10: an unfinished route-era run is dropped with a format notice that stays pending until confirmed', () => {
  const loading = routeCityRun('c02', 'run-1')
  const answered = reduceRun(reduceRun(loading, { type: 'sceneReady', round: 1 }), { type: 'choose', round: 1, choiceId: 'R0-b', elapsedMs: 0 })
  for (const run of [loading, answered]) {
    const store = memoryStore({ progress: v1(routeProgress), 'active-run': v1({ ownerTabId: 'tab-old', run }) })
    const save = new PlayerSave(store, 'tab-a', catalog)
    assert.equal(save.formatNoticePending(), true)
    assert.equal(save.loadActiveGame(), null)
    assert.equal(save.loadProgress().legacyStars, 3)
    assert.equal(new PlayerSave(store, 'tab-b', catalog).formatNoticePending(), true)

    save.confirmFormatNotice()
    assert.equal(save.formatNoticePending(), false)
    const reloaded = new PlayerSave(store, 'tab-c', catalog)
    assert.equal(reloaded.formatNoticePending(), false)
    assert.equal(reloaded.loadProgress().legacyStars, 3)
    assert.equal(store.values.get('active-run'), v1({ ownerTabId: 'tab-old', run }))
  }
})

test('K10: a finished route-era run waiting for completion is counted by the migration, not dropped', () => {
  const cityRun = finishRouteRun(routeCityRun('c05', 'run-1'), 9)
  const cityStore = memoryStore({ progress: v1(routeProgress), 'active-run': v1({ ownerTabId: 'tab-old', run: cityRun }) })
  const citySave = new PlayerSave(cityStore, 'tab-a', catalog)
  assert.equal(citySave.formatNoticePending(), false)
  assert.equal(citySave.loadProgress().legacyStars, 6)
  assert.deepEqual(citySave.loadProgress().legacyPostcardCityIds, ['c00', 'c01', 'c05'])

  const dailyRun = finishRouteRun(
    routeRun('c06', 'run-2', { utcDate: '2026-12-04', catalogEffectiveUtcDate: '2026-12-01' }),
    1,
  )
  const dailySave = new PlayerSave(memoryStore({ 'daily-results': v1(routeDailyResults), 'active-run': v1({ ownerTabId: 'tab-old', run: dailyRun }) }), 'tab-a', catalog)
  assert.equal(dailySave.formatNoticePending(), false)
  assert.deepEqual(dailySave.loadDailyScores()['2026-12-04'], { correct: 1, questionCount: 3 })
})

test('K10: damaged route-era sections are not migrated and the others are', () => {
  const store = memoryStore({
    progress: '{"version":1,"data":',
    'daily-results': v1({ ...routeDailyResults, '2026-13-01': { cityId: 'c00', correct: 2 } }),
    'active-run': v1({ ownerTabId: 'tab-old', run: { runId: 'run-1' } }),
    settings: v1({ locale: 'fr', volume: 0.3 }),
  })
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.deepEqual(save.loadProgress(), firstPlayerProgress(catalog))
  assert.deepEqual(Object.keys(save.loadDailyScores()), ['2026-12-02', '2026-12-03'])
  assert.equal(save.formatNoticePending(), false)
  assert.deepEqual(save.loadSettings(), { ...defaultSettings, volume: 0.3 })
  assert.equal(save.takeUnavailableNotice(), false)
})

test('K10: a migration repeated over a save that is already played adds nothing and leaves the level rounds alone', () => {
  const store = memoryStore({ progress: v1(routeProgress), 'daily-results': v1(routeDailyResults) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  const game = finished(levelGame('easy', 'g1', 1), 5)
  save.startGame(game)
  save.completeGame(game)
  const daily = finished(dailyGame('2026-12-03', 'd1'), 5)
  save.startGame(daily)
  save.completeGame(daily)
  const played = new Map(store.values)

  // As if two tabs had opened the route-era save at the same time: the second migration merges the same values.
  store.values.delete(playerSaveKeys.routeMigration)
  const twice = new PlayerSave(memoryStore(Object.fromEntries(store.values)), 'tab-b', catalog)
  new PlayerSave(store, 'tab-b', catalog)
  assert.deepEqual(new Map(store.values), played)
  assert.deepEqual(twice.loadProgress(), save.loadProgress())
  assert.deepEqual(save.loadDailyScores()['2026-12-03'], { correct: 3, questionCount: 3 })
})

/** Writes to `failingKey` throw until `healed`, as after a full quota is freed by a reload. */
function storeFailingWritesTo(failingKey: string): TestStore & { healed: boolean } {
  const store = memoryStore()
  const partial = {
    values: store.values,
    healed: false,
    read: store.read,
    write: (key: string, value: string) => {
      if (key === failingKey && !partial.healed) throw new Error('QuotaExceededError')
      store.write(key, value)
    },
  }
  return partial
}

test('a store that throws on every call keeps the whole game in memory and offers the notice once', () => {
  const store: TestStore = {
    values: new Map(),
    read: () => {
      throw new Error('SecurityError')
    },
    write: () => {
      throw new Error('SecurityError')
    },
  }
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.equal(save.takeUnavailableNotice(), true)
  assert.equal(save.formatNoticePending(), false)
  const game = levelGame('easy', 'g1', 1)
  save.startGame(game)
  assert.equal(save.isActiveGameOwner(), true)
  assert.equal(save.saveGameCheckpoint(midGame(game)), 'written')
  const resumed = save.resumeGame()
  assert.ok(resumed)
  const done = playOutcomes(reduceRun(resumed, { type: 'resume', round: resumed.round }), correct(9))
  assert.equal(save.completeGame(done).status, 'completed')
  assert.deepEqual(save.loadProgress().games, { g1: { level: 'easy', correct: 10 } })
  assert.equal(save.loadActiveGame(), null)
  save.saveSettings({ ...defaultSettings, untimed: true })
  assert.equal(save.loadSettings().untimed, true)
  assert.equal(store.values.size, 0)
  assert.equal(save.takeUnavailableNotice(), false)
})

test('a game whose reward write fails stays stored, the session no longer sees it, and a reload completes it once', () => {
  const store = storeFailingWritesTo(playerSaveKeys.games)
  const save = new PlayerSave(store, 'tab-a', catalog)
  const game = finished(levelGame('easy', 'g1', 1), 4)
  save.startGame(game)
  const completion = save.completeGame(game)
  assert.ok(completion.status === 'completed')
  assert.equal(completion.summary.newlyUnlockedLevel, 'hard')
  assert.equal(store.values.has(playerSaveKeys.games), false)
  assert.equal((stored(store, playerSaveKeys.activeGame) as { game: unknown }).game !== null, true)
  assert.equal(save.loadActiveGame(), null)
  assert.deepEqual(save.completeGame(game), { status: 'notOwner' })
  assert.equal(save.takeUnavailableNotice(), true)

  store.healed = true
  const reloaded = new PlayerSave(store, 'tab-b', catalog)
  assert.equal(reloaded.loadActiveGame(), null)
  assert.deepEqual(stored(store, playerSaveKeys.games), { g1: { level: 'easy', correct: 4 } })
  assert.equal(stored(store, playerSaveKeys.activeGame), null)
  assert.equal(reloaded.takeUnavailableNotice(), false)
  const healed = new Map(store.values)
  new PlayerSave(store, 'tab-c', catalog)
  assert.deepEqual(new Map(store.values), healed)
})
