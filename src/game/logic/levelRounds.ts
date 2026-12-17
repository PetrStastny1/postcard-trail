import type { Catalog, Difficulty } from '../../content/types.ts'
import { shuffled, type RandomSource } from './choiceOrder.ts'

export const levels: readonly Difficulty[] = ['easy', 'hard', 'expert']

export const gameQuestionCount = 10

/**
 * The first three questions of a player's very first Easy game, in play order: the most recognisable landmark of each
 * of three cities (Eiffel Tower, Big Ben, Colosseum). Each must be an Easy question of a different city; the content
 * tests check it against the catalog.
 */
export const firstGameOpenerIds: readonly string[] = ['PAR01', 'LON01', 'ROM01']

/**
 * A level's round: every question of the round's cities is played once before any repeats (NAVRH-MIX "Balíček").
 * All ID arrays are unique and sorted ascending, so equal rounds have one JSON form.
 */
export interface LevelRound {
  /** 1-based. */
  number: number
  /** Cities whose questions make up this round, fixed when it starts; a newer city joins in the next round. */
  cityIds: string[]
  /** Questions of this round counted so far. */
  playedIds: string[]
  /** Questions of round `number + 1` counted early by a game that topped up from it. */
  nextRoundPlayedIds: string[]
}

export type LevelRounds = Record<Difficulty, LevelRound>

export interface DealtQuestion {
  questionId: string
  cityId: string
  /** The round the question was taken from; a counted result goes back to it. */
  levelRoundNumber: number
}

export interface LevelDeal {
  level: Difficulty
  /** Ten questions from ten different cities, in play order. */
  questions: DealtQuestion[]
}

export interface LevelRoundProgress {
  number: number
  played: number
  total: number
}

interface CityRemainder {
  cityId: string
  questionIds: string[]
}

export function firstLevelRound(catalog: Catalog): LevelRound {
  return { number: 1, cityIds: sortedUnique(catalog.cities.map((city) => city.id)), playedIds: [], nextRoundPlayedIds: [] }
}

export function firstLevelRounds(catalog: Catalog): LevelRounds {
  return { easy: firstLevelRound(catalog), hard: firstLevelRound(catalog), expert: firstLevelRound(catalog) }
}

/**
 * Picks ten different cities, the ones with the most questions left in the round first, one unplayed question each and
 * the play order, all from `random`. When fewer than ten cities have a question left, the rest comes from the next
 * round, skipping the cities already in the game, and plays after the running round's questions. The first city differs
 * from `lastPlayedCityId`. `opener` (question IDs of different cities) opens the game in its order, as far as those
 * questions are still unplayed in the round; the other cities are dealt as usual.
 */
export function dealLevelGame(options: {
  level: Difficulty
  round: LevelRound
  catalog: Catalog
  lastPlayedCityId: string | null
  random: RandomSource
  opener?: readonly string[]
}): LevelDeal {
  const { level, round, catalog, random } = options
  if (catalog.cities.length < gameQuestionCount) throw new Error(`A level game needs at least ${gameQuestionCount} cities.`)

  const roundCityIds = new Set(round.cityIds)
  const inRound = remainders(catalog, level, roundCityIds, round.playedIds)
  const opening = openingQuestions(options.opener ?? [], inRound, round.number)
  const openingCityIds = new Set(opening.map((question) => question.cityId))
  const fromRound = fullestCities(
    inRound.filter((city) => !openingCityIds.has(city.cityId)),
    gameQuestionCount - opening.length,
    random,
  )
  const dealt = [...opening, ...fromRound.map((city) => dealOne(city, round.number, random))]

  if (dealt.length < gameQuestionCount) {
    const takenCityIds = new Set(dealt.map((question) => question.cityId))
    const nextRoundCityIds = new Set(catalog.cities.map((city) => city.id).filter((cityId) => !takenCityIds.has(cityId)))
    const nextRound = remainders(catalog, level, nextRoundCityIds, round.nextRoundPlayedIds)
    const fromNextRound = fullestCities(nextRound, gameQuestionCount - dealt.length, random)
    dealt.push(...fromNextRound.map((city) => dealOne(city, round.number + 1, random)))
  }

  if (dealt.length < gameQuestionCount) {
    // Only after games abandoned again and again while the round turns over: the next round has run out for the
    // free cities too. Their questions are dealt again rather than leaving the game short of ten cities.
    const takenCityIds = new Set(dealt.map((question) => question.cityId))
    const freeCityIds = new Set(catalog.cities.map((city) => city.id).filter((cityId) => !takenCityIds.has(cityId)))
    const repeated = fullestCities(remainders(catalog, level, freeCityIds, []), gameQuestionCount - dealt.length, random)
    dealt.push(...repeated.map((city) => dealOne(city, round.number + 1, random)))
  }

  // Questions of the running round go first, so a game abandoned early cannot keep using up the next round.
  const rest = dealt.slice(opening.length)
  const questions = [
    ...opening,
    ...shuffled(rest.filter((question) => question.levelRoundNumber === round.number), random),
    ...shuffled(rest.filter((question) => question.levelRoundNumber !== round.number), random),
  ]
  if (questions[0].cityId === options.lastPlayedCityId) [questions[0], questions[1]] = [questions[1], questions[0]]
  return { level, questions }
}

/**
 * Counts a question whose result the player has seen into the round it was dealt from. A question of an older round
 * is ignored. A round with every question counted gives way to the next one, which takes in today's catalog cities
 * and the questions counted early. Counting the same question again changes nothing.
 */
export function countLevelQuestion(
  round: LevelRound,
  question: { questionId: string; levelRoundNumber: number },
  level: Difficulty,
  catalog: Catalog,
): LevelRound {
  let counted = round
  if (question.levelRoundNumber === round.number) {
    counted = { ...round, playedIds: sortedUnique([...round.playedIds, question.questionId]) }
  } else if (question.levelRoundNumber === round.number + 1) {
    counted = { ...round, nextRoundPlayedIds: sortedUnique([...round.nextRoundPlayedIds, question.questionId]) }
  }
  return startNextRoundWhenDone(counted, level, catalog)
}

/** "34 z 80": the round's questions counted so far out of all of them. */
export function levelRoundProgress(round: LevelRound, level: Difficulty, catalog: Catalog): LevelRoundProgress {
  const pool = roundQuestionIds(round, level, catalog)
  const played = new Set(round.playedIds)
  return { number: round.number, played: pool.filter((questionId) => played.has(questionId)).length, total: pool.length }
}

/** Two tabs: the higher round wins, the same round joins what both counted. Commutative and idempotent. */
export function mergeLevelRound(a: LevelRound, b: LevelRound): LevelRound {
  if (a.number !== b.number) return a.number > b.number ? a : b
  return {
    number: a.number,
    cityIds: sortedUnique([...a.cityIds, ...b.cityIds]),
    playedIds: sortedUnique([...a.playedIds, ...b.playedIds]),
    nextRoundPlayedIds: sortedUnique([...a.nextRoundPlayedIds, ...b.nextRoundPlayedIds]),
  }
}

export function mergeLevelRounds(a: LevelRounds, b: LevelRounds): LevelRounds {
  return { easy: mergeLevelRound(a.easy, b.easy), hard: mergeLevelRound(a.hard, b.hard), expert: mergeLevelRound(a.expert, b.expert) }
}

function startNextRoundWhenDone(round: LevelRound, level: Difficulty, catalog: Catalog): LevelRound {
  let current = round
  for (;;) {
    const pool = roundQuestionIds(current, level, catalog)
    const played = new Set(current.playedIds)
    if (pool.length === 0 || !pool.every((questionId) => played.has(questionId))) return current
    current = {
      number: current.number + 1,
      cityIds: sortedUnique(catalog.cities.map((city) => city.id)),
      playedIds: current.nextRoundPlayedIds,
      nextRoundPlayedIds: [],
    }
  }
}

function roundQuestionIds(round: LevelRound, level: Difficulty, catalog: Catalog): string[] {
  const roundCityIds = new Set(round.cityIds)
  return catalog.cities.filter((city) => roundCityIds.has(city.id)).flatMap((city) => city.questionIds[level])
}

/** Cities in catalog order with the level questions not in `playedIds`; cities with none left are dropped. */
function remainders(catalog: Catalog, level: Difficulty, cityIds: Set<string>, playedIds: string[]): CityRemainder[] {
  const played = new Set(playedIds)
  return catalog.cities
    .filter((city) => cityIds.has(city.id))
    .map((city) => ({ cityId: city.id, questionIds: city.questionIds[level].filter((questionId) => !played.has(questionId)) }))
    .filter((city) => city.questionIds.length > 0)
}

/** Shuffling first and then a stable sort leaves ties between equally full cities to `random`. */
function fullestCities(cities: CityRemainder[], count: number, random: RandomSource): CityRemainder[] {
  return shuffled(cities, random)
    .sort((first, second) => second.questionIds.length - first.questionIds.length)
    .slice(0, count)
}

/** The opener questions still unplayed in the round, one per city, in the opener's order. */
function openingQuestions(opener: readonly string[], inRound: CityRemainder[], levelRoundNumber: number): DealtQuestion[] {
  const opening: DealtQuestion[] = []
  for (const questionId of opener) {
    const city = inRound.find((candidate) => candidate.questionIds.includes(questionId))
    if (city === undefined || opening.some((question) => question.cityId === city.cityId)) continue
    opening.push({ questionId, cityId: city.cityId, levelRoundNumber })
  }
  return opening.slice(0, gameQuestionCount)
}

function dealOne(city: CityRemainder, levelRoundNumber: number, random: RandomSource): DealtQuestion {
  const questionId = city.questionIds[Math.floor(random() * city.questionIds.length)]
  return { questionId, cityId: city.cityId, levelRoundNumber }
}

function sortedUnique(ids: string[]): string[] {
  return [...new Set(ids)].sort()
}
