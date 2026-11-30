import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Difficulty } from '../../content/types.ts'
import {
  cityCard,
  collection,
  knowledgeMap,
  nearestGoals,
  stakeFor,
  summarizeGame,
  titleTotals,
  type PieceProgress,
} from './collection.ts'
import { dailyChallenge, mulberry32, startDailyGame } from './dailyChallenge.ts'
import { startLevelGame, type LevelGameState } from './game.ts'
import { cityId, mixedCatalog, mixedStops, nextStart, playOutcomes } from './mixedCatalog.test.ts'
import { applyGame, firstPlayerProgress, mergePlayerProgress, type PlayerProgress } from './playerProgress.ts'
import { reduceRun, restoreRun, type StopOutcome } from './run.ts'

const catalog = mixedCatalog(20)
const levelCode: Record<Difficulty, string> = { easy: 'E', hard: 'H', expert: 'X' }

/** A level game of cities c00–c09 (or from `firstCity`), question `number` of each. */
function levelGame(
  level: Difficulty,
  gameId: string,
  number: number,
  options: { firstCity?: number; flagStopIds?: string[]; progress?: PlayerProgress } = {},
): LevelGameState {
  const questions = Array.from({ length: 10 }, (_, index) => {
    const city = cityId((options.firstCity ?? 0) + index)
    return { questionId: `${city}${levelCode[level]}${number}`, cityId: city, levelRoundNumber: 1 }
  })
  return startLevelGame({
    deal: { level, questions },
    stops: mixedStops(catalog, options.flagStopIds),
    gameId,
    startedAtMs: nextStart(),
    progress: options.progress ?? firstPlayerProgress(catalog),
    catalog,
    untimed: false,
    random: mulberry32(1),
  })
}

/** c00 correct, c01 wrong, c02 skipped, the rest correct. */
const mixedOutcomes: StopOutcome[] = ['correct', 'wrong', 'skipped', 'correct', 'correct', 'correct', 'correct', 'correct', 'correct', 'correct']

function play(progress: PlayerProgress, game: LevelGameState, results: StopOutcome[] = mixedOutcomes): PlayerProgress {
  return applyGame(progress, playOutcomes(game, results), catalog)
}

function pieces(progress: PlayerProgress, city: string): Record<'postcard' | 'silver' | 'gold', PieceProgress> {
  return cityCard(progress, catalog.cities.find((candidate) => candidate.id === city)!).pieces
}

test('K7: the postcard needs 2 different easy questions of the city answered correctly; wrong and skipped answers do not count', () => {
  const once = play(firstPlayerProgress(catalog), levelGame('easy', 'g1', 1))
  assert.deepEqual(pieces(once, 'c00').postcard, { correct: 1, earned: false })
  const twice = play(once, levelGame('easy', 'g2', 2))
  assert.deepEqual(pieces(twice, 'c00').postcard, { correct: 2, earned: true })
  assert.deepEqual(pieces(twice, 'c01').postcard, { correct: 0, earned: false })
  assert.deepEqual(pieces(twice, 'c02').postcard, { correct: 0, earned: false })
  assert.ok(!twice.correctQuestionIds.includes('c02E1'))
  assert.ok(twice.playedQuestionIds.includes('c02E1'))
  const thrice = play(twice, levelGame('easy', 'g3', 3))
  assert.deepEqual(pieces(thrice, 'c00').postcard, { correct: 2, earned: true })
})

test('K7: silver needs 2 hard questions, gold both expert questions; a stamp before the postcard waits for it', () => {
  let progress = play(firstPlayerProgress(catalog), levelGame('hard', 'h1', 1))
  progress = play(progress, levelGame('hard', 'h2', 4))
  assert.deepEqual(pieces(progress, 'c03').silver, { correct: 2, earned: true })
  progress = play(progress, levelGame('expert', 'x1', 1))
  assert.deepEqual(pieces(progress, 'c03').gold, { correct: 1, earned: false })
  progress = play(progress, levelGame('expert', 'x2', 2))
  const card = cityCard(progress, catalog.cities[3])
  assert.deepEqual(card.pieces, { postcard: { correct: 0, earned: false }, silver: { correct: 2, earned: true }, gold: { correct: 2, earned: true } })
  assert.equal(card.awaitingPostcard, true)
  assert.equal(cityCard(firstPlayerProgress(catalog), catalog.cities[3]).awaitingPostcard, false)
})

test('K7: a postcard from the previous version counts as earned, and its stamps do not wait', () => {
  const progress = play({ ...firstPlayerProgress(catalog), legacyPostcardCityIds: ['c03'] }, levelGame('hard', 'h1', 1))
  const card = cityCard(play(progress, levelGame('hard', 'h2', 2)), catalog.cities[3])
  assert.deepEqual(card.pieces.postcard, { correct: 0, earned: true })
  assert.equal(card.awaitingPostcard, false)
})

test('K7: replaying the results, a reload or two tabs merging never earn a piece twice', () => {
  const before = play(firstPlayerProgress(catalog), levelGame('easy', 'g1', 1))
  const game = playOutcomes(levelGame('easy', 'g2', 2, { progress: before }), mixedOutcomes)
  const after = applyGame(before, game, catalog)
  assert.equal(summarizeGame(after, game, catalog).newPieces.length, 8)
  const replayed = applyGame(after, game, catalog)
  assert.deepEqual(replayed, after)
  const otherTab = play(before, levelGame('easy', 'g3', 3))
  const merged = mergePlayerProgress(after, otherTab)
  assert.deepEqual(mergePlayerProgress(merged, after), merged)
  assert.equal(collection(merged, catalog).filter((card) => card.pieces.postcard.earned).length, 8)
  // The next game starts from the merged progress and announces nothing of what the earlier games earned.
  const nextGame = playOutcomes(levelGame('easy', 'g4', 4, { progress: merged }), outcomes(0, 'wrong'))
  assert.deepEqual(summarizeGame(applyGame(merged, nextGame, catalog), nextGame, catalog).newPieces, [])
})

test('K8: the card sentence shows only after the postcard stop itself was played, checked on an expert postcard', () => {
  // The fixture's postcard is the second expert question of each city.
  assert.equal(catalog.cities[0].postcard.stopId, 'c00X2')
  let progress = play(firstPlayerProgress(catalog), levelGame('easy', 'g1', 1))
  progress = play(progress, levelGame('easy', 'g2', 2))
  progress = play(progress, levelGame('expert', 'x1', 1))
  assert.equal(cityCard(progress, catalog.cities[0]).pieces.postcard.earned, true)
  assert.equal(cityCard(progress, catalog.cities[0]).sentenceRevealed, false)
  progress = play(progress, levelGame('expert', 'x2', 2), ['wrong', ...mixedOutcomes.slice(1)])
  assert.equal(cityCard(progress, catalog.cities[0]).sentenceRevealed, true)
  assert.equal(cityCard(progress, catalog.cities[10]).sentenceRevealed, false)
})

test('the stake shows the piece of the level and x/2 without the city; for a flag question it carries no progress', () => {
  let progress = play(firstPlayerProgress(catalog), levelGame('hard', 'h1', 1))
  const game = levelGame('hard', 'h2', 2, { flagStopIds: ['c01H2'] })
  assert.deepEqual(stakeFor(progress, game.stops[0], catalog), { piece: 'silver', progress: { correct: 1, earned: false } })
  assert.deepEqual(stakeFor(progress, game.stops[1], catalog), { piece: 'silver', progress: null })
  progress = play(progress, game)
  assert.deepEqual(stakeFor(progress, levelGame('hard', 'h3', 3).stops[0], catalog), { piece: 'silver', progress: { correct: 2, earned: true } })
  assert.deepEqual(stakeFor(progress, levelGame('easy', 'e', 1).stops[0], catalog), { piece: 'postcard', progress: { correct: 0, earned: false } })
  assert.deepEqual(stakeFor(progress, levelGame('expert', 'x', 1).stops[0], catalog), { piece: 'gold', progress: { correct: 0, earned: false } })
  assert.ok(!JSON.stringify(stakeFor(progress, game.stops[1], catalog)).includes('c01'))
})

test('the knowledge map counts questions ever answered correctly and shows tiles correct / wrong / unplayed by level', () => {
  let progress = play(firstPlayerProgress(catalog), levelGame('easy', 'g1', 1))
  progress = play(progress, levelGame('easy', 'g2', 1), outcomes(0, 'wrong'))
  progress = play(progress, levelGame('expert', 'x1', 2), ['wrong', 'correct', 'skipped', ...mixedOutcomes.slice(3)])
  const map = knowledgeMap(progress, catalog)
  assert.equal(map.length, 20)
  const c00 = map[0]
  assert.equal(c00.cityId, 'c00')
  assert.equal(c00.correct, 1)
  assert.equal(c00.total, 10)
  assert.deepEqual(c00.tiles.easy.map((tile) => tile.state), ['correct', 'unplayed', 'unplayed', 'unplayed'])
  assert.deepEqual(c00.tiles.hard.map((tile) => tile.state), ['unplayed', 'unplayed', 'unplayed', 'unplayed'])
  assert.deepEqual(c00.tiles.expert, [{ questionId: 'c00X1', state: 'unplayed' }, { questionId: 'c00X2', state: 'wrong' }])
  assert.deepEqual(map[1].tiles.easy.map((tile) => tile.state), ['wrong', 'unplayed', 'unplayed', 'unplayed'])
  assert.equal(map[1].correct, 1)
  assert.equal(map[2].correct, 0)
})

test('title totals: postcards x/20, collection x/60, stars and the day streak', () => {
  let progress = play(firstPlayerProgress(catalog), levelGame('easy', 'g1', 1), outcomes(10, 'correct'))
  progress = play(progress, levelGame('easy', 'g2', 2), outcomes(10, 'correct'))
  progress = play(progress, levelGame('hard', 'h1', 1), outcomes(10, 'correct'))
  progress = play(progress, levelGame('hard', 'h2', 2), outcomes(4, 'wrong'))
  const scores = { '2026-12-01': { correct: 3, questionCount: 5 as const }, '2026-12-02': { correct: 5, questionCount: 5 as const } }
  assert.deepEqual(titleTotals({ ...progress, legacyStars: 2 }, scores, catalog, '2026-12-02'), {
    postcards: 10,
    cities: 20,
    pieces: 14,
    maxPieces: 60,
    stars: 2 + 3 + 3 + 3 + 1,
    dailyStreak: 2,
  })
})

test('the game summary: score, stars, best streak, cities ✓/✗, new pieces, newly unlocked level and the nearest goals', () => {
  // Abandoned after nine answers, so Easy has no finished game yet and c09 has no correct answer.
  const before = applyGame(firstPlayerProgress(catalog), playOutcomes(levelGame('easy', 'g1', 1), mixedOutcomes.slice(0, 9)), catalog)
  const game = playOutcomes(levelGame('easy', 'g2', 2, { firstCity: 5, progress: before }), [
    'correct', 'correct', 'wrong', 'correct', 'correct', 'skipped', 'correct', 'correct', 'timeout', 'correct',
  ])
  const after = applyGame(before, game, catalog)
  const summary = summarizeGame(after, game, catalog)
  assert.equal(summary.kind, 'level')
  assert.equal(summary.level, 'easy')
  assert.equal(summary.correct, 7)
  assert.equal(summary.questionCount, 10)
  assert.equal(summary.stars, 2)
  assert.equal(summary.bestStreak, 4)
  assert.deepEqual(summary.questions.slice(0, 3), [
    { cityId: 'c05', questionId: 'c05E2', outcome: 'correct' },
    { cityId: 'c06', questionId: 'c06E2', outcome: 'correct' },
    { cityId: 'c07', questionId: 'c07E2', outcome: 'wrong' },
  ])
  // c05, c06 and c08 answered their first easy question right in g1 and their second now; c07 was wrong now.
  assert.deepEqual(summary.newPieces, ['c05', 'c06', 'c08'].map((city) => ({ cityId: city, piece: 'postcard' })))
  assert.equal(summary.newlyUnlockedLevel, 'hard')
  assert.deepEqual(summary.goals, ['c00', 'c03', 'c04'].map((city) => ({ cityId: city, piece: 'postcard' })))
  assert.deepEqual(summary.goals, nearestGoals(after, catalog))
})

test('the summary shows the new pieces and the unlocked level when applyGame runs after every result, a reload in the middle included', () => {
  const before = applyGame(firstPlayerProgress(catalog), playOutcomes(levelGame('easy', 'g1', 1), mixedOutcomes.slice(0, 9)), catalog)
  let progress = before
  let game = levelGame('easy', 'g2', 2, { firstCity: 5, progress: before })
  progress = applyGame(progress, game, catalog)
  const planned: StopOutcome[] = ['correct', 'correct', 'wrong', 'correct', 'correct', 'skipped', 'correct', 'correct', 'timeout', 'correct']
  for (const [index, outcome] of planned.entries()) {
    if (index === 4) {
      // Reload: the game and the progress come back from their JSON form, the game paused.
      game = restoreRun(JSON.parse(JSON.stringify(game)) as LevelGameState)
      progress = JSON.parse(JSON.stringify(progress)) as PlayerProgress
      game = reduceRun(game, { type: 'resume', round: game.round })
    }
    game = playOutcomes(game, [outcome])
    progress = applyGame(progress, game, catalog)
  }
  assert.equal(game.phase, 'summary')
  const summary = summarizeGame(progress, game, catalog)
  assert.deepEqual(summary.newPieces, ['c05', 'c06', 'c08'].map((city) => ({ cityId: city, piece: 'postcard' })))
  assert.equal(summary.newlyUnlockedLevel, 'hard')
  assert.deepEqual(summarizeGame(applyGame(progress, game, catalog), game, catalog), summary)
})

test('the daily challenge summary has x/5, no stars and no unlocking, but its correct answers can earn pieces', () => {
  const before = play(firstPlayerProgress(catalog), levelGame('easy', 'g1', 1))
  // Slots on 2026-12-05: c14E1, c00E3, c03H1, c08H3, c05X1; c00E1 was right in g1, c14 has no easy answer yet.
  const challenge = dailyChallenge(catalog, '2026-12-05')
  assert.ok(challenge !== null)
  const game = playOutcomes(startDailyGame({ challenge, stops: mixedStops(catalog), gameId: 'd', startedAtMs: nextStart(), progress: before, catalog, untimed: false }), outcomes(5, 'wrong').slice(0, 5))
  const after = applyGame(before, game, catalog)
  const summary = summarizeGame(after, game, catalog)
  assert.equal(summary.kind, 'daily')
  assert.equal(summary.level, null)
  assert.equal(summary.stars, null)
  assert.equal(summary.questionCount, 5)
  assert.equal(summary.correct, 5)
  assert.equal(summary.newlyUnlockedLevel, null)
  assert.deepEqual(summary.newPieces, [{ cityId: 'c00', piece: 'postcard' }])
})

test('nearest goals: postcards first, then silver and gold, each in catalog order, at most three', () => {
  let progress = play(firstPlayerProgress(catalog), levelGame('expert', 'x1', 1, { firstCity: 10 }), outcomes(10, 'correct'))
  assert.deepEqual(nearestGoals(progress, catalog), ['c10', 'c11', 'c12'].map((city) => ({ cityId: city, piece: 'gold' })))
  progress = play(progress, levelGame('hard', 'h1', 1, { firstCity: 9 }), outcomes(10, 'correct'))
  progress = play(progress, levelGame('easy', 'e1', 1, { firstCity: 10 }), ['wrong', 'correct', 'correct', ...outcomes(0, 'wrong').slice(3)])
  assert.deepEqual(nearestGoals(progress, catalog), [
    { cityId: 'c11', piece: 'postcard' },
    { cityId: 'c12', piece: 'postcard' },
    { cityId: 'c09', piece: 'silver' },
  ])
  assert.deepEqual(nearestGoals(firstPlayerProgress(catalog), catalog), [])
})

function outcomes(correct: number, rest: StopOutcome): StopOutcome[] {
  return Array.from({ length: 10 }, (_, index) => (index < correct ? 'correct' : rest))
}
