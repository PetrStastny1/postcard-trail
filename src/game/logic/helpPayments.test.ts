import assert from 'node:assert/strict'
import { test } from 'node:test'
import { helpOffer, initialPlayState, reduceRun, restoreRun, visibleChoiceIds, type PlayState, type RunAction } from './run.ts'

function stopAt(index: number) {
  const id = `S${index}`
  return { stopId: id, timeLimitMs: 20_000, choiceIds: [`${id}-a`, `${id}-b`, `${id}-c`, `${id}-d`], correctChoiceId: `${id}-b` }
}

const stops = Array.from({ length: 10 }, (_, index) => stopAt(index))

function game(untimed = false): PlayState {
  return initialPlayState(stops, untimed)
}

function play(run: PlayState, ...actions: RunAction[]): PlayState {
  return actions.reduce(reduceRun, run)
}

/** Plays the current question wrongly and moves on, so the question has no help left over. */
function nextQuestion(run: PlayState): PlayState {
  const answered = play(run, { type: 'sceneReady', round: run.round }, { type: 'choose', round: run.round, choiceId: `${stops[run.stopIndex].stopId}-a`, elapsedMs: 0 })
  return reduceRun(answered, { type: 'next', round: answered.round })
}

function atQuestion(index: number): PlayState {
  let run = game()
  while (run.stopIndex < index) run = nextQuestion(run)
  return reduceRun(run, { type: 'sceneReady', round: run.round })
}

const coins = (balance: number) => ({ method: 'coins' as const, balance })

test('the first 50:50 and +10 s of a game are free and cost nothing', () => {
  const run = atQuestion(0)
  assert.deepEqual(helpOffer(run, 'fiftyFifty', 0), { status: 'free' })
  assert.deepEqual(helpOffer(run, 'extraTime', 0), { status: 'free' })
  const helped = play(run, { type: 'useFiftyFifty', round: run.round, elapsedMs: 1000 }, { type: 'useExtraTime', round: run.round, elapsedMs: 0 })
  assert.equal(helped.coinsSpent, 0)
  assert.equal(helped.remainingMs, 29_000)
  assert.equal(visibleChoiceIds(helped).length, 2)
  assert.deepEqual(helped.usedLifelines, ['fiftyFifty', 'extraTime'])
})

test('after the free use a help costs 30 and 20 coins, once per question, and is refused without enough coins', () => {
  const firstFree = play(atQuestion(0), { type: 'useFiftyFifty', round: 1, elapsedMs: 0 }, { type: 'useExtraTime', round: 1, elapsedMs: 0 })
  const run = reduceRun(nextQuestion(firstFree), { type: 'sceneReady', round: 2 })
  assert.deepEqual(helpOffer(run, 'fiftyFifty', 100), { status: 'paid', price: 30, missingCoins: 0 })
  assert.deepEqual(helpOffer(run, 'extraTime', 5), { status: 'paid', price: 20, missingCoins: 15 })

  assert.equal(reduceRun(run, { type: 'useFiftyFifty', round: 2, elapsedMs: 0 }).coinsSpent, 0, 'no payment')
  assert.equal(reduceRun(run, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: coins(29) }).coinsSpent, 0, 'one coin short')
  assert.equal(reduceRun(run, { type: 'useExtraTime', round: 2, elapsedMs: 0, payment: coins(19) }).remainingMs, 20_000)

  const paid = play(
    run,
    { type: 'useFiftyFifty', round: 2, elapsedMs: 2000, payment: coins(50) },
    { type: 'useExtraTime', round: 2, elapsedMs: 0, payment: coins(20) },
  )
  assert.equal(paid.coinsSpent, 50)
  assert.equal(paid.remainingMs, 28_000)
  assert.equal(visibleChoiceIds(paid).length, 2)
  assert.deepEqual(paid.questionHelp, ['fiftyFifty', 'extraTime'])
  assert.deepEqual(helpOffer(paid, 'fiftyFifty', 500), { status: 'unavailable' })
  assert.equal(reduceRun(paid, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: coins(500) }).coinsSpent, 50, 'once per question')

  const third = reduceRun(nextQuestion(paid), { type: 'sceneReady', round: 3 })
  assert.deepEqual(third.questionHelp, [])
  assert.equal(reduceRun(third, { type: 'useFiftyFifty', round: 3, elapsedMs: 0, payment: coins(30) }).coinsSpent, 80)
})

test('a payment never charges a help that is still free, and a free help needs a running question', () => {
  const run = atQuestion(0)
  assert.equal(reduceRun(run, { type: 'useFiftyFifty', round: 1, elapsedMs: 0, payment: coins(500) }).coinsSpent, 0)
  const paused = reduceRun(run, { type: 'pause', round: 1, elapsedMs: 0 })
  assert.equal(reduceRun(paused, { type: 'useFiftyFifty', round: 1, elapsedMs: 0, payment: coins(500) }), paused)
})

test('a paid help works in the pause of the help window, keeps it paused and does not count time', () => {
  const used = play(atQuestion(0), { type: 'useExtraTime', round: 1, elapsedMs: 0 })
  const second = reduceRun(nextQuestion(used), { type: 'sceneReady', round: 2 })
  const paused = reduceRun(second, { type: 'pause', round: 2, elapsedMs: 3000 })
  const helped = reduceRun(paused, { type: 'useExtraTime', round: 2, elapsedMs: 999_999, payment: coins(20) })
  assert.equal(helped.paused, true)
  assert.equal(helped.remainingMs, 27_000)
  assert.equal(helped.coinsSpent, 20)
})

test('the extra time cannot be bought in an untimed game', () => {
  const run = reduceRun(game(true), { type: 'sceneReady', round: 1 })
  assert.deepEqual(helpOffer(run, 'extraTime', 100), { status: 'unavailable' })
  assert.equal(reduceRun(run, { type: 'useExtraTime', round: 1, elapsedMs: 0 }), run)
})

test('a help for a video is a pending attempt in the pause, applied only by its completed result, without coins', () => {
  const used = play(atQuestion(0), { type: 'useFiftyFifty', round: 1, elapsedMs: 0 })
  const second = reduceRun(nextQuestion(used), { type: 'sceneReady', round: 2 })
  const paused = reduceRun(second, { type: 'pause', round: 2, elapsedMs: 0 })
  assert.equal(reduceRun(second, { type: 'requestHelp', round: 2, help: 'fiftyFifty', attemptId: 'a1' }), second, 'needs the pause')
  assert.throws(() => reduceRun(paused, { type: 'requestHelp', round: 2, help: 'fiftyFifty', attemptId: '' }), Error)

  const requested = reduceRun(paused, { type: 'requestHelp', round: 2, help: 'fiftyFifty', attemptId: 'a1' })
  assert.deepEqual(requested.helpAttempt, { attemptId: 'a1', help: 'fiftyFifty' })
  assert.equal(reduceRun(requested, { type: 'requestSkip', round: 2, attemptId: 'a2' }), requested, 'one attempt at a time')
  assert.equal(reduceRun(requested, { type: 'adResult', result: { attemptId: 'other', outcome: 'completed' } }), requested)
  assert.equal(reduceRun(requested, { type: 'adResult', result: { attemptId: 'a1', outcome: 'cancelled' } }).helpAttempt, null)

  const done = reduceRun(requested, { type: 'adResult', result: { attemptId: 'a1', outcome: 'completed' } })
  assert.equal(done.helpAttempt, null)
  assert.equal(done.coinsSpent, 0)
  assert.equal(done.paused, true)
  assert.equal(visibleChoiceIds(done).length, 2)
  assert.equal(reduceRun(done, { type: 'adResult', result: { attemptId: 'a1', outcome: 'completed' } }), done, 'a repeated result does nothing')
})

test('leaving the pause or a reload abandons a pending help video, and a late result helps nothing', () => {
  const used = play(atQuestion(0), { type: 'useExtraTime', round: 1, elapsedMs: 0 })
  const second = reduceRun(nextQuestion(used), { type: 'sceneReady', round: 2 })
  const requested = play(second, { type: 'pause', round: 2, elapsedMs: 0 }, { type: 'requestHelp', round: 2, help: 'extraTime', attemptId: 'a1' })
  const resumed = reduceRun(requested, { type: 'resume', round: 2 })
  assert.equal(resumed.helpAttempt, null)
  assert.equal(reduceRun(resumed, { type: 'adResult', result: { attemptId: 'a1', outcome: 'completed' } }).remainingMs, 20_000)
  assert.equal(restoreRun(requested).helpAttempt, null)
})

test('a help video is not offered for a free help or one already used on the question', () => {
  const paused = play(atQuestion(0), { type: 'pause', round: 1, elapsedMs: 0 })
  assert.equal(reduceRun(paused, { type: 'requestHelp', round: 1, help: 'fiftyFifty', attemptId: 'a1' }), paused)
})

test('a help video is requested only for a paused question, not while the scene loads or the answer shows', () => {
  const used = play(atQuestion(0), { type: 'useFiftyFifty', round: 1, elapsedMs: 0 })
  const loading = play(nextQuestion(used), { type: 'pause', round: 2, elapsedMs: 0 })
  assert.equal(loading.phase, 'loading')
  assert.equal(loading.paused, true)
  assert.equal(reduceRun(loading, { type: 'requestHelp', round: 2, help: 'fiftyFifty', attemptId: 'a1' }), loading)
  const feedback = play(loading, { type: 'resume', round: 2 }, { type: 'sceneReady', round: 2 }, { type: 'choose', round: 2, choiceId: 'S1-a', elapsedMs: 0 }, { type: 'pause', round: 2, elapsedMs: 0 })
  assert.equal(feedback.phase, 'feedback')
  assert.equal(feedback.paused, true)
  assert.equal(reduceRun(feedback, { type: 'requestHelp', round: 2, help: 'fiftyFifty', attemptId: 'a1' }), feedback)
})

test('skipping costs 60 coins, in the pause from the third question, once per game, and keeps the streak', () => {
  let run = atQuestion(0)
  run = nextQuestion(run)
  run = reduceRun(play(run, { type: 'sceneReady', round: 2 }, { type: 'choose', round: 2, choiceId: 'S1-b', elapsedMs: 0 }), { type: 'next', round: 2 })
  run = play(run, { type: 'sceneReady', round: 3 }, { type: 'pause', round: 3, elapsedMs: 0 })
  assert.deepEqual(helpOffer(run, 'skipVideo', 10), { status: 'paid', price: 60, missingCoins: 50 })
  assert.equal(reduceRun(run, { type: 'skipWithCoins', round: 3, balance: 59 }), run)

  const skipped = reduceRun(run, { type: 'skipWithCoins', round: 3, balance: 60 })
  assert.equal(skipped.coinsSpent, 60)
  assert.equal(skipped.phase, 'feedback')
  assert.equal(skipped.paused, false)
  assert.equal(skipped.results[2].outcome, 'skipped')
  assert.equal(skipped.correct, 1)
  assert.equal(skipped.streak, 1)
  assert.deepEqual(skipped.usedLifelines, ['skipVideo'])

  const later = play(reduceRun(skipped, { type: 'next', round: 3 }), { type: 'sceneReady', round: 4 }, { type: 'pause', round: 4, elapsedMs: 0 })
  assert.deepEqual(helpOffer(later, 'skipVideo', 500), { status: 'unavailable' })
  assert.equal(reduceRun(later, { type: 'skipWithCoins', round: 4, balance: 500 }), later)
})

test('skipping is not available on the first two questions or outside the pause', () => {
  const first = atQuestion(0)
  const paused = reduceRun(first, { type: 'pause', round: 1, elapsedMs: 0 })
  assert.equal(reduceRun(paused, { type: 'skipWithCoins', round: 1, balance: 500 }), paused)
  const third = atQuestion(2)
  assert.equal(reduceRun(third, { type: 'skipWithCoins', round: third.round, balance: 500 }), third)
})

test('no payment makes a correct answer: coins and videos only help, the answer stays the player\'s', () => {
  let run = atQuestion(2)
  run = play(run, { type: 'pause', round: run.round, elapsedMs: 0 })
  const skipped = reduceRun(run, { type: 'skipWithCoins', round: run.round, balance: 500 })
  assert.equal(skipped.correct, 0)
  assert.ok(skipped.results.every((result) => result.outcome !== 'correct'))
  const helped = play(atQuestion(1), { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: coins(500) })
  assert.equal(helped.correct, 0)
  assert.equal(helped.phase, 'question')
})

test('a reload keeps the paid helps: the payment stays, the question help stays used, the video attempt goes', () => {
  const used = play(atQuestion(0), { type: 'useFiftyFifty', round: 1, elapsedMs: 0 })
  const second = reduceRun(nextQuestion(used), { type: 'sceneReady', round: 2 })
  const paid = reduceRun(second, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: coins(30) })
  const restored = restoreRun(JSON.parse(JSON.stringify(paid)) as PlayState)
  assert.equal(restored.coinsSpent, 30)
  assert.deepEqual(restored.questionHelp, ['fiftyFifty'])
  assert.deepEqual(helpOffer(restored, 'fiftyFifty', 500), { status: 'unavailable' })
  assert.equal(reduceRun(restored, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: coins(500) }).coinsSpent, 30)
})
