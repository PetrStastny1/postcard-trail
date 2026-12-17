import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Catalog, Difficulty } from '../../content/types.ts'
import { mulberry32 } from './dailyChallenge.ts'
import {
  countLevelQuestion,
  dealLevelGame,
  firstLevelRound,
  levelRoundProgress,
  levels,
  mergeLevelRound,
  type LevelDeal,
  type LevelRound,
} from './levelRounds.ts'
import { cityId, mixedCatalog, mixedCity } from './mixedCatalog.test.ts'

function countAll(round: LevelRound, deal: LevelDeal, catalog: Catalog, count = deal.questions.length): LevelRound {
  return deal.questions.slice(0, count).reduce((current, question) => countLevelQuestion(current, question, deal.level, catalog), round)
}

/**
 * Plays `games` games, abandoning the share `abandonRate` of them after a random number of results. Returns what each
 * round counted, checking every game on the way.
 */
function simulate(catalog: Catalog, level: Difficulty, games: number, seed: number, abandonRate: number) {
  const random = mulberry32(seed)
  let round = firstLevelRound(catalog)
  let lastPlayedCityId: string | null = null
  const countedByRound = new Map<number, string[]>()
  let gamesAcrossRounds = 0
  for (let game = 0; game < games; game++) {
    const deal = dealLevelGame({ level, round, catalog, lastPlayedCityId, random })
    const cityIds = deal.questions.map((question) => question.cityId)
    assert.equal(cityIds.length, 10)
    assert.equal(new Set(cityIds).size, 10, `game ${game} repeats a city`)
    assert.notEqual(cityIds[0], lastPlayedCityId)
    if (new Set(deal.questions.map((question) => question.levelRoundNumber)).size > 1) gamesAcrossRounds++
    const answered = random() < abandonRate ? Math.floor(random() * 10) : 10
    for (const question of deal.questions.slice(0, answered)) {
      const roundBefore = round.number
      assert.ok(question.levelRoundNumber === roundBefore || question.levelRoundNumber === roundBefore + 1)
      countedByRound.set(question.levelRoundNumber, [...(countedByRound.get(question.levelRoundNumber) ?? []), question.questionId])
      round = countLevelQuestion(round, question, level, catalog)
      lastPlayedCityId = question.cityId
    }
  }
  return { round, countedByRound, gamesAcrossRounds }
}

for (const cityCount of [20, 30, 40, 47]) {
  test(`K1: with ${cityCount} cities every question of a level is played exactly once per round, abandoned games included`, () => {
    const catalog = mixedCatalog(cityCount)
    for (const level of levels) {
      let crossingGames = 0
      for (const [seed, abandonRate] of [[1, 0], [2, 0.35], [3, 0.35], [4, 0.9]]) {
        const perRound = catalog.cities.length * catalog.cities[0].questionIds[level].length
        const games = Math.ceil((perRound / 10) * 5 / (1 - abandonRate / 2))
        const { round, countedByRound, gamesAcrossRounds } = simulate(catalog, level, games, seed, abandonRate)
        assert.ok(round.number >= 4, `${level} reached only round ${round.number}`)
        const allQuestions = catalog.cities.flatMap((city) => city.questionIds[level]).sort()
        for (let number = 1; number < round.number; number++) {
          assert.deepEqual([...(countedByRound.get(number) ?? [])].sort(), allQuestions, `${level} round ${number}, seed ${seed}`)
        }
        const current = countedByRound.get(round.number) ?? []
        assert.equal(new Set(current).size, current.length)
        assert.deepEqual([...current].sort(), round.playedIds)
        crossingGames += gamesAcrossRounds
      }
      assert.ok(crossingGames > 0, `no ${level} game crossed into the next round`)
    }
  })
}

test('K1: a level round of 20 cities splits into whole games: Easy 8 games, Expert 4', () => {
  const catalog = mixedCatalog(20)
  for (const [level, games] of [['easy', 8], ['expert', 4]] as const) {
    const random = mulberry32(7)
    let round = firstLevelRound(catalog)
    for (let game = 0; game < games; game++) {
      const deal = dealLevelGame({ level, round, catalog, lastPlayedCityId: null, random })
      assert.ok(deal.questions.every((question) => question.levelRoundNumber === 1))
      round = countAll(round, deal, catalog)
    }
    assert.equal(round.number, 2)
    assert.deepEqual(round.playedIds, [])
  }
})

test('the cities with the most questions left in the round come first', () => {
  const catalog = mixedCatalog(20)
  // Cities c00–c09 have one easy question left, c10–c19 two.
  const playedIds = catalog.cities.flatMap((city, index) => city.questionIds.easy.slice(0, index < 10 ? 3 : 2))
  const round = { ...firstLevelRound(catalog), playedIds: playedIds.sort() }
  for (const seed of [1, 2, 3, 4, 5]) {
    const deal = dealLevelGame({ level: 'easy', round, catalog, lastPlayedCityId: null, random: mulberry32(seed) })
    assert.deepEqual(deal.questions.map((question) => question.cityId).sort(), catalog.cities.slice(10).map((city) => city.id))
    for (const question of deal.questions) assert.ok(!round.playedIds.includes(question.questionId))
  }
})

test('the same random source deals the same game, another one a different game', () => {
  const catalog = mixedCatalog(20)
  const deal = (seed: number) => dealLevelGame({ level: 'hard', round: firstLevelRound(catalog), catalog, lastPlayedCityId: null, random: mulberry32(seed) })
  assert.deepEqual(deal(11), deal(11))
  assert.notDeepEqual(deal(11), deal(12))
})

test('K2: the first city of a level game is never the city of the last played question', () => {
  const catalog = mixedCatalog(20)
  for (let seed = 0; seed < 200; seed++) {
    const free = dealLevelGame({ level: 'easy', round: firstLevelRound(catalog), catalog, lastPlayedCityId: null, random: mulberry32(seed) })
    const lastPlayedCityId = free.questions[0].cityId
    const deal = dealLevelGame({ level: 'easy', round: firstLevelRound(catalog), catalog, lastPlayedCityId, random: mulberry32(seed) })
    assert.notEqual(deal.questions[0].cityId, lastPlayedCityId)
    assert.deepEqual(deal.questions[0], free.questions[1])
    assert.deepEqual(deal.questions[1], free.questions[0])
  }
})

test('a game crossing rounds plays the running round first; when the next round has run out it repeats rather than repeat a city', () => {
  const catalog = mixedCatalog(20)
  const allExpert = catalog.cities.flatMap((city) => city.questionIds.expert).sort()
  const round: LevelRound = {
    ...firstLevelRound(catalog),
    playedIds: allExpert.filter((id) => id !== 'c00X1'),
    nextRoundPlayedIds: allExpert.filter((id) => !id.startsWith('c00')),
  }
  const deal = dealLevelGame({ level: 'expert', round, catalog, lastPlayedCityId: null, random: mulberry32(5) })
  assert.deepEqual(deal.questions[0], { questionId: 'c00X1', cityId: 'c00', levelRoundNumber: 1 })
  assert.equal(new Set(deal.questions.map((question) => question.cityId)).size, 10)
  assert.ok(deal.questions.slice(1).every((question) => question.levelRoundNumber === 2))
})

test('K1, K3: a game at the end of a round tops up from the next round; abandoning it returns each question to its own round', () => {
  const catalog = mixedCatalog(20)
  // Expert round 1: only c00, c01 and c02 have a question left.
  const leftIds = ['c00X2', 'c01X2', 'c02X2']
  const round: LevelRound = {
    ...firstLevelRound(catalog),
    playedIds: catalog.cities.flatMap((city) => city.questionIds.expert).filter((id) => !leftIds.includes(id)).sort(),
  }
  const deal = dealLevelGame({ level: 'expert', round, catalog, lastPlayedCityId: null, random: mulberry32(3) })
  const fromRound1 = deal.questions.filter((question) => question.levelRoundNumber === 1)
  const fromRound2 = deal.questions.filter((question) => question.levelRoundNumber === 2)
  assert.deepEqual(fromRound1.map((question) => question.questionId).sort(), leftIds)
  assert.equal(fromRound2.length, 7)
  assert.ok(fromRound2.every((question) => !['c00', 'c01', 'c02'].includes(question.cityId)))
  assert.equal(new Set(deal.questions.map((question) => question.cityId)).size, 10)

  // Abandoned after one question of each round was shown.
  const shown = [fromRound1[0], fromRound2[0]]
  const afterAbandon = shown.reduce((current, question) => countLevelQuestion(current, question, 'expert', catalog), round)
  assert.equal(afterAbandon.number, 1)
  assert.ok(afterAbandon.playedIds.includes(fromRound1[0].questionId))
  assert.deepEqual(afterAbandon.nextRoundPlayedIds, [fromRound2[0].questionId])
  assert.deepEqual(levelRoundProgress(afterAbandon, 'expert', catalog), { number: 1, played: 38, total: 40 })

  // The two unanswered round-1 questions come back first; the shown round-2 question is not dealt again.
  const next = dealLevelGame({ level: 'expert', round: afterAbandon, catalog, lastPlayedCityId: fromRound2[0].cityId, random: mulberry32(4) })
  assert.deepEqual(
    next.questions.filter((question) => question.levelRoundNumber === 1).map((question) => question.questionId).sort(),
    leftIds.filter((id) => id !== fromRound1[0].questionId),
  )
  assert.ok(next.questions.every((question) => question.questionId !== fromRound2[0].questionId))

  // Finishing it empties round 1; the questions counted early make up round 2's played set.
  const finished = countAll(afterAbandon, next, catalog)
  assert.equal(finished.number, 2)
  assert.deepEqual(
    finished.playedIds,
    [fromRound2[0], ...next.questions.filter((question) => question.levelRoundNumber === 2)].map((question) => question.questionId).sort(),
  )
  assert.deepEqual(finished.nextRoundPlayedIds, [])
})

test('K4: a new city joins only in the next round of each level, and the current round keeps 10 different cities a game', () => {
  const released = mixedCatalog(20)
  const extended: Catalog = { ...released, cities: [...released.cities, ...Array.from({ length: 10 }, (_, index) => mixedCity(cityId(20 + index)))] }
  const newCityIds = new Set(extended.cities.slice(20).map((city) => city.id))
  for (const level of levels) {
    const random = mulberry32(21)
    let round = firstLevelRound(released)
    round = countAll(round, dealLevelGame({ level, round, catalog: released, lastPlayedCityId: null, random }), released)
    while (round.number === 1) {
      const deal = dealLevelGame({ level, round, catalog: extended, lastPlayedCityId: null, random })
      assert.equal(new Set(deal.questions.map((question) => question.cityId)).size, 10)
      for (const question of deal.questions) {
        if (newCityIds.has(question.cityId)) assert.equal(question.levelRoundNumber, 2, 'a new city was dealt from the running round')
      }
      round = countAll(round, deal, extended)
    }
    assert.equal(round.cityIds.length, 30)
    assert.equal(levelRoundProgress(round, level, extended).total, 30 * extended.cities[0].questionIds[level].length)
  }
})

test('counting a question again, or a question of an older round, changes nothing', () => {
  const catalog = mixedCatalog(20)
  const round = countLevelQuestion(firstLevelRound(catalog), { questionId: 'c00E1', levelRoundNumber: 1 }, 'easy', catalog)
  assert.deepEqual(countLevelQuestion(round, { questionId: 'c00E1', levelRoundNumber: 1 }, 'easy', catalog), round)
  const round2: LevelRound = { ...round, number: 2 }
  assert.deepEqual(countLevelQuestion(round2, { questionId: 'c01E1', levelRoundNumber: 1 }, 'easy', catalog), round2)
  assert.deepEqual(levelRoundProgress(round, 'easy', catalog), { number: 1, played: 1, total: 80 })
})

test('merging two tabs: the higher round wins, the same round joins both; commutative and idempotent', () => {
  const catalog = mixedCatalog(20)
  const first = { ...firstLevelRound(catalog), playedIds: ['c00E1'], nextRoundPlayedIds: ['c05E2'] }
  const second = { ...firstLevelRound(catalog), playedIds: ['c01E1', 'c00E1'].sort() }
  const later: LevelRound = { ...firstLevelRound(catalog), number: 2, playedIds: ['c03E3'] }
  assert.deepEqual(mergeLevelRound(first, second), { ...first, playedIds: ['c00E1', 'c01E1'], nextRoundPlayedIds: ['c05E2'] })
  assert.deepEqual(mergeLevelRound(first, second), mergeLevelRound(second, first))
  assert.deepEqual(mergeLevelRound(first, first), first)
  assert.equal(mergeLevelRound(first, later), later)
  assert.equal(mergeLevelRound(later, first), later)
})

test('a level game needs at least 10 cities', () => {
  const catalog = mixedCatalog(9)
  assert.throws(() => dealLevelGame({ level: 'easy', round: firstLevelRound(catalog), catalog, lastPlayedCityId: null, random: mulberry32(1) }))
})

test('first game: the curated opener plays first in its order, the rest of the game is dealt as usual', () => {
  const catalog = mixedCatalog(20)
  const opener = [catalog.cities[3].questionIds.easy[1], catalog.cities[0].questionIds.easy[0], catalog.cities[7].questionIds.easy[2]]
  for (const seed of [1, 2, 3, 4, 5]) {
    const deal = dealLevelGame({ level: 'easy', round: firstLevelRound(catalog), catalog, lastPlayedCityId: null, random: mulberry32(seed), opener })
    assert.deepEqual(deal.questions.slice(0, 3).map((question) => question.questionId), opener)
    const cityIds = deal.questions.map((question) => question.cityId)
    assert.equal(new Set(cityIds).size, 10)
    assert.ok(deal.questions.every((question) => question.levelRoundNumber === 1))
  }
})

test('first game: an opener question already played in the round is left out, the game keeps ten cities', () => {
  const catalog = mixedCatalog(20)
  const opener = [catalog.cities[0].questionIds.easy[0], catalog.cities[1].questionIds.easy[0]]
  const round = { ...firstLevelRound(catalog), playedIds: [opener[0]] }
  const deal = dealLevelGame({ level: 'easy', round, catalog, lastPlayedCityId: null, random: mulberry32(9), opener })
  assert.equal(deal.questions[0].questionId, opener[1])
  assert.ok(!deal.questions.some((question) => question.questionId === opener[0]))
  assert.equal(new Set(deal.questions.map((question) => question.cityId)).size, 10)
})
