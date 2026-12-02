import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog } from '../../content/types.ts'
import { permutedChoiceIds } from './choiceOrder.ts'
import { dailyStreak, dayNumber, fnv1a32, utcDateOf } from './daily.ts'
import {
  dailyChallenge,
  dailySlotLevels,
  emptyDailyScores,
  mergeDailyScores,
  mulberry32,
  recordDailyGame,
  startDailyGame,
  type DailyQuestionResult,
  type DailyScores,
} from './dailyChallenge.ts'
import type { DailyGameState, GameState } from './game.ts'
import { levels } from './levelRounds.ts'
import { firstPlayerProgress } from './playerProgress.ts'
import { cityId, mixedCatalog, mixedCity, mixedStop, mixedStops } from './mixedCatalog.test.ts'
import { canUseSkip, currentStop, reduceRun, type StopOutcome } from './run.ts'

const releasedCatalog = JSON.parse(readFileSync(new URL('../../content/catalog.json', import.meta.url), 'utf8')) as Catalog

const dayMs = 86_400_000

function addDays(utcDate: string, days: number): string {
  return utcDateOf((dayNumber(utcDate) + days) * dayMs)
}

function challengeOn(catalog: Catalog, utcDate: string) {
  const challenge = dailyChallenge(catalog, utcDate)
  assert.ok(challenge !== null)
  return challenge
}

function startOn(catalog: Catalog, utcDate: string): DailyGameState {
  return startDailyGame({ challenge: challengeOn(catalog, utcDate), stops: mixedStops(catalog), gameId: `daily-${utcDate}`,
    startedAtMs: 1000,
    progress: firstPlayerProgress(catalog),
    catalog,
    untimed: false,
  })
}

function play(game: DailyGameState, correctAnswers: number): DailyGameState {
  let state = game
  for (let index = 0; index < state.stops.length; index++) {
    state = reduceRun(state, { type: 'sceneReady', round: state.round })
    const question = currentStop(state)
    const choiceId = index < correctAnswers ? question.correctChoiceId : question.choiceIds.find((id) => id !== question.correctChoiceId)!
    state = reduceRun(state, { type: 'choose', round: state.round, choiceId, elapsedMs: 0 })
    state = reduceRun(state, { type: 'next', round: state.round })
  }
  return state
}

/** The slot results of the challenge on `utcDate` with `outcomes`, taken from the schedule rather than from a game. */
function slotResultsOn(catalog: Catalog, utcDate: string, outcomes: StopOutcome[]): DailyQuestionResult[] {
  return challengeOn(catalog, utcDate).slots.map((slot, index) => ({
    cityId: slot.cityId,
    questionId: slot.questionId,
    outcome: outcomes[index],
  }))
}

/** The published mulberry32, written out independently to check `mulberry32`. */
function referenceMulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

test('mulberry32 matches the reference generator', () => {
  for (const seed of [0, 1, 42, fnv1a32('2026-12-01:0'), 0xffffffff]) {
    const actual = mulberry32(seed)
    const expected = referenceMulberry32(seed)
    for (let step = 0; step < 50; step++) assert.equal(actual(), expected())
  }
})

for (const cityCount of [20, 30, 40, 47]) {
  test(`K5: with ${cityCount} cities every day has 5 different cities in slots L, L, T, T, E and every question falls once per round`, () => {
    const catalog = mixedCatalog(cityCount)
    const roundLength = 2 * cityCount
    for (let roundNumber = 0; roundNumber < 3; roundNumber++) {
      const played = new Map(levels.map((level) => [level, [] as string[]]))
      for (let day = 0; day < roundLength; day++) {
        const challenge = challengeOn(catalog, addDays('2026-12-01', roundNumber * roundLength + day))
        assert.equal(challenge.roundNumber, roundNumber)
        assert.equal(challenge.dayInRound, day)
        assert.deepEqual(challenge.slots.map((slot) => slot.level), ['easy', 'easy', 'hard', 'hard', 'expert'])
        assert.equal(new Set(challenge.slots.map((slot) => slot.cityId)).size, 5)
        for (const slot of challenge.slots) {
          assert.ok(slot.questionId.startsWith(slot.cityId))
          played.get(slot.level)!.push(slot.questionId)
        }
      }
      for (const level of levels) {
        assert.deepEqual(played.get(level)!.sort(), catalog.cities.flatMap((city) => city.questionIds[level]).sort(), `${level} round ${roundNumber}`)
      }
    }
  })
}

test('K5: the first day of a round and of the next round give different city orders', () => {
  const catalog = mixedCatalog(20)
  const cities = (utcDate: string) => challengeOn(catalog, utcDate).slots.map((slot) => slot.cityId)
  assert.notDeepEqual(cities('2026-12-01'), cities(addDays('2026-12-01', 40)))
})

test('K5: the same date gives the same questions and choice orders on every device (pinned for the released catalog)', () => {
  assert.deepEqual(challengeOn(releasedCatalog, '2026-12-01').slots.map((slot) => slot.questionId), ['AMS01', 'BRU03', 'PAR05', 'BER07', 'VIE09'])
  assert.deepEqual(challengeOn(releasedCatalog, '2026-12-21').slots.map((slot) => slot.questionId), ['AMS02', 'BRU04', 'PAR06', 'BER08', 'VIE10'])
  assert.deepEqual(challengeOn(releasedCatalog, '2027-01-10').slots.map((slot) => slot.questionId), ['LON01', 'BRA03', 'P05', 'B07', 'MAD09'])

  const catalog = mixedCatalog(20)
  assert.deepEqual(startOn(catalog, '2026-12-09'), startOn(catalog, '2026-12-09'))
  for (const question of startOn(catalog, '2026-12-09').stops) {
    const expected = permutedChoiceIds(mixedStop(question.stopId, question.level), fnv1a32(`2026-12-09:${question.cityId}:${question.stopId}`) % 24)
    assert.deepEqual(question.choiceIds, expected)
  }
})

test('K5: the daily challenge is offered from the first version; a new catalog version starts a new round on its effective date', () => {
  const first = mixedCatalog(20)
  const second = [...first.cities, ...Array.from({ length: 10 }, (_, index) => mixedCity(cityId(20 + index)))]
  const catalog: Catalog = {
    cities: second,
    versions: [...first.versions, { effectiveUtcDate: '2027-01-15', orderedCityIds: second.map((city) => city.id) }],
  }
  assert.equal(dailyChallenge(catalog, '2026-11-30'), null)
  const before = challengeOn(catalog, '2027-01-14')
  assert.equal(before.catalogEffectiveUtcDate, '2026-12-01')
  assert.ok(before.slots.every((slot) => Number(slot.cityId.slice(1)) < 20))
  const effective = challengeOn(catalog, '2027-01-15')
  assert.equal(effective.catalogEffectiveUtcDate, '2027-01-15')
  assert.equal(effective.roundNumber, 0)
  assert.equal(effective.dayInRound, 0)
  assert.equal(challengeOn(catalog, addDays('2027-01-15', 60)).roundNumber, 1)
})

test('K5: a game started before midnight or before a new catalog keeps its date and questions', () => {
  assert.equal(utcDateOf(Date.UTC(2026, 11, 9, 23, 59, 59, 999)), '2026-12-09')
  assert.equal(utcDateOf(Date.UTC(2026, 11, 10)), '2026-12-10')
  const catalog = mixedCatalog(20)
  const game = startOn(catalog, '2026-12-09')
  const finished = play(JSON.parse(JSON.stringify(game)) as DailyGameState, 4)
  assert.deepEqual(finished.stops, game.stops)
  const questions = slotResultsOn(catalog, '2026-12-09', ['correct', 'correct', 'correct', 'correct', 'wrong'])
  assert.deepEqual(recordDailyGame(emptyDailyScores, finished), { '2026-12-09': { correct: 4, questionCount: 5, questions } })
  assert.deepEqual(questions.map((question) => question.questionId), game.stops.map((question) => question.stopId))
})

test('the daily game has 5 questions with 25, 25, 20, 20, 18 s and skip for a video from the third question', () => {
  const catalog = mixedCatalog(20)
  const game = startOn(catalog, '2026-12-03')
  assert.equal(game.kind, 'daily')
  assert.equal(game.level, null)
  assert.deepEqual(game.daily, { utcDate: '2026-12-03', catalogEffectiveUtcDate: '2026-12-01' })
  assert.deepEqual(game.stops.map((question) => question.timeLimitMs), [25_000, 25_000, 20_000, 20_000, 18_000])
  assert.deepEqual(game.stops.map((question) => question.level), dailySlotLevels)
  assert.ok(game.stops.every((question) => question.levelRoundNumber === null))

  let state: DailyGameState = game
  const skippable: boolean[] = []
  for (let index = 0; index < 5; index++) {
    state = reduceRun(state, { type: 'sceneReady', round: state.round })
    skippable.push(canUseSkip(reduceRun(state, { type: 'pause', round: state.round, elapsedMs: 0 })))
    state = reduceRun(state, { type: 'choose', round: state.round, choiceId: currentStop(state).correctChoiceId, elapsedMs: 0 })
    state = reduceRun(state, { type: 'next', round: state.round })
  }
  assert.deepEqual(skippable, [false, false, true, true, true])
  assert.equal(state.phase, 'summary')
  assert.equal(state.correct, 5)
})

test('a daily score is x/5 under the start date; the first saved score of a date stays', () => {
  const catalog = mixedCatalog(20)
  const scores = recordDailyGame(emptyDailyScores, play(startOn(catalog, '2026-12-03'), 3))
  const questions = slotResultsOn(catalog, '2026-12-03', ['correct', 'correct', 'correct', 'wrong', 'wrong'])
  assert.deepEqual(scores, { '2026-12-03': { correct: 3, questionCount: 5, questions } })
  assert.deepEqual(recordDailyGame(scores, play(startOn(catalog, '2026-12-03'), 5)), scores)
  assert.throws(() => recordDailyGame(scores, startOn(catalog, '2026-12-04')))
  const levelGame = { ...play(startOn(catalog, '2026-12-04'), 1), kind: 'level', level: 'easy', daily: null } as GameState
  assert.throws(() => recordDailyGame(scores, levelGame))
})

test('route-era x/3 results and new x/5 scores count towards the same day streak', () => {
  const scores: DailyScores = {
    '2026-11-29': { correct: 2, questionCount: 3 },
    '2026-11-30': { correct: 3, questionCount: 3 },
    '2026-12-01': { correct: 4, questionCount: 5 },
  }
  assert.equal(dailyStreak(scores, '2026-12-01'), 3)
  assert.equal(dailyStreak(scores, '2026-12-02'), 3)
  assert.equal(dailyStreak(scores, '2026-12-03'), 0)
})

test('merging daily scores of two tabs keeps the stored score of each date, with sorted keys', () => {
  const stored: DailyScores = { '2026-12-02': { correct: 1, questionCount: 5 } }
  const incoming: DailyScores = { '2026-12-02': { correct: 5, questionCount: 5 }, '2026-12-01': { correct: 2, questionCount: 3 } }
  const merged = mergeDailyScores(stored, incoming)
  assert.deepEqual(merged, { '2026-12-01': { correct: 2, questionCount: 3 }, '2026-12-02': { correct: 1, questionCount: 5 } })
  assert.deepEqual(Object.keys(merged), ['2026-12-01', '2026-12-02'])
  assert.deepEqual(mergeDailyScores(merged, merged), merged)
})

test('a recorded daily score keeps a timeout and a skipped question as not right, in slot order', () => {
  const catalog = mixedCatalog(20)
  let state = startOn(catalog, '2026-12-04')
  const outcomes: StopOutcome[] = []
  for (let index = 0; index < 5; index++) {
    state = reduceRun(state, { type: 'sceneReady', round: state.round })
    if (index === 1) state = reduceRun(state, { type: 'tick', round: state.round, elapsedMs: state.remainingMs })
    else state = reduceRun(state, { type: 'choose', round: state.round, choiceId: currentStop(state).correctChoiceId, elapsedMs: 0 })
    outcomes.push(index === 1 ? 'timeout' : 'correct')
    state = reduceRun(state, { type: 'next', round: state.round })
  }
  assert.deepEqual(recordDailyGame(emptyDailyScores, state), { '2026-12-04': { correct: 4, questionCount: 5, questions: slotResultsOn(catalog, '2026-12-04', outcomes) } })
})

test('merging two tabs keeps the stored score of a date whole, with or without its slot results', () => {
  const catalog = mixedCatalog(20)
  const allRight = slotResultsOn(catalog, '2026-12-02', ['correct', 'correct', 'correct', 'correct', 'correct'])
  const oneRight = slotResultsOn(catalog, '2026-12-02', ['wrong', 'correct', 'wrong', 'timeout', 'wrong'])
  const withResults: DailyScores = { '2026-12-02': { correct: 1, questionCount: 5, questions: oneRight } }
  const otherTab: DailyScores = { '2026-12-02': { correct: 5, questionCount: 5, questions: allRight } }
  assert.deepEqual(mergeDailyScores(withResults, otherTab), withResults)
  assert.deepEqual(mergeDailyScores(otherTab, withResults), otherTab)

  // A score saved before the results were kept stays without them, never with another game's results.
  const scoreOnly: DailyScores = { '2026-12-02': { correct: 1, questionCount: 5 } }
  assert.deepEqual(mergeDailyScores(scoreOnly, otherTab), scoreOnly)
  assert.ok(!('questions' in mergeDailyScores(scoreOnly, otherTab)['2026-12-02']))
  assert.deepEqual(mergeDailyScores({}, withResults), withResults)

  // A route-era x/3 result keeps its date against a new x/5 game of the same date and stays without results.
  const routeEra: DailyScores = { '2026-12-02': { correct: 2, questionCount: 3 } }
  assert.deepEqual(mergeDailyScores(routeEra, otherTab), routeEra)
  assert.deepEqual(recordDailyGame(routeEra, play(startOn(catalog, '2026-12-02'), 5)), routeEra)

  // Merging a value with itself is stable, so an unchanged section is not written again.
  const merged = mergeDailyScores(mergeDailyScores(scoreOnly, routeEra), { '2026-12-03': otherTab['2026-12-02'] })
  assert.equal(JSON.stringify(mergeDailyScores(merged, merged)), JSON.stringify(merged))
  assert.notEqual(mergeDailyScores(withResults, {})['2026-12-02'].questions, oneRight, 'the merge copies the results')
})
