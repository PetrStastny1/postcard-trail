import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog, Route, Stop } from '../content/types.ts'
import { startLevelGame } from '../game/logic/game.ts'
import { dealLevelGame } from '../game/logic/levelRounds.ts'
import { firstPlayerProgress, type PlayerProgress } from '../game/logic/playerProgress.ts'
import { reduceRun } from '../game/logic/run.ts'
import { gameMatchesStops, nextGameStart } from './games.ts'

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
