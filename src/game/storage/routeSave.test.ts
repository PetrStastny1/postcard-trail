import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyResults, Progress } from '../logic/migration.ts'
import { initialPlayState, reduceRun } from '../logic/run.ts'
import {
  applyCompletedCityRun,
  emptyDailyResults,
  emptyProgress,
  mergeDailyResults,
  mergeProgress,
  parseActiveRun,
  parseDailyResults,
  parseProgress,
  recordDailyRun,
  type RouteRun,
} from './routeSave.ts'

// The route-era save that the migration reads, and the route-era rules it applies to a run left finished in it.

/** A route-era run as the route app saved it: ten stops of a city, or three of its daily challenge, played up to `upTo`. */
function routeRun(options: { mode: 'city' | 'daily'; cityId?: string; correct?: number; upTo?: 'start' | 'summary'; stopCount?: number }): RouteRun {
  const { mode, cityId = 'paris', correct = 0, upTo = 'summary' } = options
  const stopCount = options.stopCount ?? (mode === 'city' ? 10 : 3)
  const stops = Array.from({ length: stopCount }, (_, index) => ({
    stopId: `PAR${String(index + 1).padStart(2, '0')}`,
    routeStopNumber: index + 1,
    timeLimitMs: 25_000,
    choiceIds: ['a', 'b', 'c', 'd'],
    correctChoiceId: 'b',
  }))
  let run: RouteRun = {
    runId: 'run-1',
    mode,
    cityId,
    daily: mode === 'daily' ? { utcDate: '2026-12-03', catalogEffectiveUtcDate: '2026-12-01' } : null,
    ...initialPlayState(stops, false),
  }
  if (upTo === 'start') return run
  for (let index = 0; index < stopCount; index++) {
    run = reduceRun(run, { type: 'sceneReady', round: run.round })
    run = reduceRun(run, { type: 'choose', round: run.round, choiceId: index < correct ? 'b' : 'a', elapsedMs: 1_000 })
    run = reduceRun(run, { type: 'next', round: run.round })
  }
  return run
}

const completeAll = (cityIds: string[], correct: number): Progress =>
  cityIds.reduce((progress, cityId) => applyCompletedCityRun(progress, routeRun({ mode: 'city', cityId, correct })), emptyProgress)

test('a finished city run completes its city with the stars of its score and its postcard, once', () => {
  const once = applyCompletedCityRun(emptyProgress, routeRun({ mode: 'city', correct: 7 }))
  assert.deepEqual(once, { completedCityIds: ['paris'], bestStars: { paris: 2 }, postcardCityIds: ['paris'] })
  assert.deepEqual(applyCompletedCityRun(once, routeRun({ mode: 'city', correct: 7 })), once)
  assert.deepEqual(applyCompletedCityRun(once, routeRun({ mode: 'city', correct: 2 })).bestStars, { paris: 2 }, 'stars never drop')
})

test('merging keeps the best stars and the union of cities and postcards', () => {
  const a: Progress = { completedCityIds: ['london', 'paris'], bestStars: { paris: 3, london: 0 }, postcardCityIds: ['london', 'paris'] }
  const b: Progress = { completedCityIds: ['paris', 'rome'], bestStars: { paris: 1, rome: 2 }, postcardCityIds: ['paris', 'rome'] }
  const expected: Progress = { completedCityIds: ['london', 'paris', 'rome'], bestStars: { paris: 3, london: 0, rome: 2 }, postcardCityIds: ['london', 'paris', 'rome'] }
  assert.deepEqual(mergeProgress(a, b), expected)
  assert.deepEqual(mergeProgress(b, a), expected)
  assert.deepEqual(mergeProgress(a, a), a)
  assert.deepEqual(mergeProgress(a, emptyProgress), a)
})

test('merging in either order and completions in any order give the same JSON with sorted star keys', () => {
  const a: Progress = { completedCityIds: ['paris', 'rome'], bestStars: { rome: 2, paris: 1 }, postcardCityIds: ['paris', 'rome'] }
  const b: Progress = { completedCityIds: ['london', 'paris'], bestStars: { paris: 3, london: 0 }, postcardCityIds: ['london', 'paris'] }
  assert.equal(JSON.stringify(mergeProgress(a, b)), JSON.stringify(mergeProgress(b, a)))
  assert.deepEqual(Object.keys(mergeProgress(a, b).bestStars), ['london', 'paris', 'rome'])
  assert.equal(JSON.stringify(completeAll(['paris', 'london', 'rome'], 8)), JSON.stringify(completeAll(['rome', 'london', 'paris'], 8)))
})

test('a date keeps its first daily result, and only a finished daily run is recorded', () => {
  const first = recordDailyRun(emptyDailyResults, routeRun({ mode: 'daily', correct: 3 }))
  assert.deepEqual(first, { '2026-12-03': { cityId: 'paris', correct: 3 } })
  assert.deepEqual(recordDailyRun(first, routeRun({ mode: 'daily', correct: 1 })), first)
  assert.throws(() => recordDailyRun(emptyDailyResults, routeRun({ mode: 'daily', upTo: 'start' })))
  assert.throws(() => recordDailyRun(emptyDailyResults, routeRun({ mode: 'city' })))
})

test('merging daily results from two tabs keeps the stored result per date and unites the dates in one JSON form', () => {
  const stored: DailyResults = { '2026-12-05': { cityId: 'city6', correct: 1 }, '2026-12-03': { cityId: 'city4', correct: 2 } }
  const incoming: DailyResults = { '2026-12-05': { cityId: 'city6', correct: 3 }, '2026-12-04': { correct: 0, cityId: 'city5' } }
  const merged = mergeDailyResults(stored, incoming)
  assert.equal(
    JSON.stringify(merged),
    '{"2026-12-03":{"cityId":"city4","correct":2},"2026-12-04":{"cityId":"city5","correct":0},"2026-12-05":{"cityId":"city6","correct":1}}',
  )
  assert.equal(JSON.stringify(mergeDailyResults(merged, merged)), JSON.stringify(merged))
})

test('a saved progress keeps its valid entries in sorted form and drops the rest', () => {
  assert.deepEqual(parseProgress(null), emptyProgress)
  assert.deepEqual(parseProgress('progress'), emptyProgress)
  assert.deepEqual(
    parseProgress({ completedCityIds: ['rome', '', 3, 'paris', 'rome'], bestStars: { paris: 2, rome: 4, '': 1, london: 1.5 }, postcardCityIds: 'paris' }),
    { completedCityIds: ['paris', 'rome'], bestStars: { paris: 2 }, postcardCityIds: [] },
  )
})

test('saved daily results keep the real dates with a city and 0–3 correct', () => {
  assert.deepEqual(parseDailyResults([]), emptyDailyResults)
  assert.deepEqual(
    parseDailyResults({
      '2026-12-04': { cityId: 'rome', correct: 3 },
      '2026-12-03': { cityId: 'paris', correct: 1 },
      '2026-02-30': { cityId: 'paris', correct: 1 },
      '2026-12-05': { cityId: '', correct: 1 },
      '2026-12-06': { cityId: 'paris', correct: 4 },
      today: { cityId: 'paris', correct: 1 },
    }),
    { '2026-12-03': { cityId: 'paris', correct: 1 }, '2026-12-04': { cityId: 'rome', correct: 3 } },
  )
})

test('a saved run is used only with ten stops for a city, three with a date for the daily challenge, an owner and a consistent state', () => {
  const city = routeRun({ mode: 'city', correct: 4 })
  const daily = routeRun({ mode: 'daily', upTo: 'start' })
  assert.deepEqual(parseActiveRun({ ownerTabId: 'tab-1', run: city }), { ownerTabId: 'tab-1', run: city })
  assert.deepEqual(parseActiveRun({ ownerTabId: 'tab-1', run: daily }), { ownerTabId: 'tab-1', run: daily })
  assert.equal(parseActiveRun(null), null)
  assert.equal(parseActiveRun({ ownerTabId: '', run: city }), null)
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: routeRun({ mode: 'city', stopCount: 9, upTo: 'start' }) }), null, 'a city run of nine stops')
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: routeRun({ mode: 'daily', stopCount: 4, upTo: 'start' }) }), null, 'a daily run of four stops')
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: { ...daily, daily: null } }), null, 'a daily run without its date')
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: { ...city, daily: daily.daily } }), null, 'a city run with a date')
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: { ...city, cityId: '' } }), null)
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: { ...city, mode: 'tour' } }), null)
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: { ...city, stops: city.stops.map((stop) => ({ ...stop, routeStopNumber: 11 })) } }), null)
  assert.equal(parseActiveRun({ ownerTabId: 'tab-1', run: { ...city, results: city.results.slice(1) } }), null, 'a summary with a result missing')
})
