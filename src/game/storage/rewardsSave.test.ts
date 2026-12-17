import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Difficulty } from '../../content/types.ts'
import type { KeyValueStore } from '../../platform/types.ts'
import { defaultAppearance } from '../logic/appearances.ts'
import { dailyChallenge, startDailyGame } from '../logic/dailyChallenge.ts'
import { startLevelGame, type DailyGameState, type GameState, type LevelGameState } from '../logic/game.ts'
import { cityId, mixedCatalog, mixedStops, nextStart, playOutcomes } from '../logic/mixedCatalog.test.ts'
import { firstPlayerProgress, type PlayerProgress } from '../logic/playerProgress.ts'
import { currentStop, helpOffer, reduceRun, type PlayState, type RunAction, type StopOutcome } from '../logic/run.ts'
import { version1Saves } from './fixtures/saveVersion1.test.ts'
import * as version1 from './fixtures/version1/playerSaveSchema.ts'
import { decodeSection as decodeVersion1Section } from './fixtures/version1/sectionStore.ts'
import { PlayerSave } from './playerSave.ts'
import { playerSaveKeys } from './playerSaveSchema.ts'

const catalog = mixedCatalog(20)
const stops = mixedStops(catalog)
const levelCode: Record<Difficulty, string> = { easy: 'E', hard: 'H', expert: 'X' }

const day1 = Date.UTC(2026, 11, 2, 12)
const day2 = Date.UTC(2026, 11, 3, 8)

interface TestStore extends KeyValueStore {
  values: Map<string, string>
}

function memoryStore(initial: Record<string, unknown> = {}): TestStore {
  const values = new Map(Object.entries(initial).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]))
  return { values, read: (key) => values.get(key) ?? null, write: (key, value) => void values.set(key, value) }
}

function section(version: number, data: unknown): string {
  return JSON.stringify({ version, data })
}

function stored(store: TestStore, key: string): unknown {
  const value = store.values.get(key)
  return value === undefined ? undefined : (JSON.parse(value) as { data: unknown }).data
}

function levelGame(level: Difficulty, gameId: string, options: { startedAtMs?: number; progress?: PlayerProgress } = {}): LevelGameState {
  const questions = Array.from({ length: 10 }, (_, index) => {
    const city = cityId(index)
    return { questionId: `${city}${levelCode[level]}1`, cityId: city, levelRoundNumber: 1 }
  })
  return startLevelGame({
    deal: { level, questions },
    stops,
    gameId,
    startedAtMs: options.startedAtMs ?? nextStart(),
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

function finished<State extends GameState>(game: State, correctCount: number): State {
  return playOutcomes(game, game.stops.map((_, index) => (index < correctCount ? 'correct' : 'wrong')))
}

function play(game: GameState, ...actions: RunAction[]): GameState {
  return actions.reduce(reduceRun, game)
}

function completed(save: PlayerSave, game: GameState) {
  save.startGame(game)
  const completion = save.completeGame(game)
  assert.equal(completion.status, 'completed')
  if (completion.status !== 'completed') throw new Error('not completed')
  return completion
}

test('a new player has no coins, the default appearances and no daily reward', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  const rewards = save.loadRewards()
  assert.equal(rewards.balance, 0)
  assert.deepEqual(rewards.appearance, defaultAppearance)
  assert.deepEqual(rewards.ownedItemIds, ['plane', 'white-border', 'plain-card'])
  assert.deepEqual(rewards.goal, { itemId: 'train', price: 50, remainingCoins: 50 })
  assert.equal(save.dailyRewardOffer('2026-12-02'), null)
})

test('a level game credits answers, stars, new pieces and the unlock in the write that counts the game', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  // Easy 10/10: 3 stars, 10 postcards, Hard unlocked: 20 + 15 + 100 + 25.
  const game = finished(levelGame('easy', 'g1'), 10)
  const { summary } = completed(save, game)
  assert.deepEqual(summary.coins, { answers: 20, stars: 15, pieces: 0, unlock: 25, doubled: false, total: 60 })
  assert.equal(save.loadRewards().balance, 60)
  assert.equal(save.loadGameCoins('g1')?.total, 60)
  assert.equal(stored(store, playerSaveKeys.activeGame), null)
})

test('new pieces earn 10 coins each: a second right answer in a city makes its postcard', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  completed(save, finished(levelGame('easy', 'g1'), 10))
  const second = levelGame('easy', 'g2', { progress: save.loadProgress() })
  const secondGame = { ...second, stops: second.stops.map((question, index) => ({ ...question, stopId: `${cityId(index)}E2` })) }
  const { summary } = completed(save, finished(secondGame, 10))
  assert.equal(summary.newPieces.length, 10)
  assert.equal(summary.coins.pieces, 100)
  assert.equal(summary.coins.unlock, 0)
  assert.equal(summary.coins.total, 20 + 15 + 100)
})

test('a skipped, wrong or timed out question earns nothing, and a daily game earns only its right answers and pieces', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  const outcomes: StopOutcome[] = ['wrong', 'timeout', 'skipped', 'correct', 'correct']
  const { summary } = completed(save, playOutcomes(dailyGame('2026-12-02', 'd1'), outcomes))
  assert.deepEqual(summary.coins, { answers: 4, stars: 0, pieces: 0, unlock: 0, doubled: false, total: 4 })
  assert.equal(save.loadRewards().balance, 4)
})

test('a game reaching the summary and completed after a reload, in a second tab or twice credits its coins once', () => {
  const store = memoryStore()
  const first = new PlayerSave(store, 'tab-a', catalog)
  const start = levelGame('easy', 'g1')
  first.startGame(start)
  assert.equal(first.loadRewards().balance, 0)
  const game = finished(start, 7)
  first.saveGameCheckpoint(game)
  // The checkpoint of the summary counts the game's record and unlock, so it credits the coins with them.
  assert.equal(first.loadRewards().balance, 49)

  // The reload and the second tab open the save with the finished game stored: both complete it by opening.
  const reloaded = new PlayerSave(store, 'tab-a', catalog)
  const secondTab = new PlayerSave(store, 'tab-b', catalog)
  // 7 right: 14 for answers, 2 stars 10, Hard unlocked 25.
  assert.equal(reloaded.loadRewards().balance, 49)
  assert.equal(secondTab.loadRewards().balance, 49)
  assert.deepEqual(first.completeGame(game), { status: 'notOwner' })
  assert.equal(new PlayerSave(store, 'tab-c', catalog).loadRewards().balance, 49)
})

test('a completion the store failed to finish credits the coins once when it is completed again', () => {
  const store = memoryStore()
  const first = new PlayerSave(store, 'tab-a', catalog)
  const game = finished(levelGame('easy', 'g1'), 4)
  first.startGame(game)
  const writes = store.write
  let removals = 0
  store.write = (key, value) => {
    // The removal of the active game is lost once, as by a crash between the credit and the removal.
    if (key === 'active-game' && value.includes('"data":null') && removals++ === 0) return
    writes(key, value)
  }
  first.completeGame(game)
  // 4 right: 8 for answers, 1 star 5, Hard unlocked 25.
  assert.equal(first.loadRewards().balance, 38)
  const reloaded = new PlayerSave(store, 'tab-a', catalog)
  assert.equal(reloaded.loadRewards().balance, 38)
})

test('a completion interrupted after any write never shows the game counted without its coins, and the reload credits them once', () => {
  for (const withCheckpoint of [true, false]) {
    for (let allowedWrites = 0; ; allowedWrites++) {
      const store = memoryStore()
      const save = new PlayerSave(store, 'tab-a', catalog)
      const start = levelGame('easy', 'g1', { startedAtMs: day1 })
      save.startGame(start)
      const game = finished(start, 7)
      const write = store.write
      let writes = 0
      // The tab is closed after `allowedWrites` writes: nothing it writes later reaches the store.
      store.write = (key, value) => {
        if (writes++ < allowedWrites) write(key, value)
      }
      if (withCheckpoint) save.saveGameCheckpoint(game)
      save.completeGame(game)
      store.write = write

      const label = `${withCheckpoint ? 'checkpoint and completion' : 'completion'}, ${allowedWrites} writes`
      const credited = (stored(store, playerSaveKeys.wallet) as { earned?: Record<string, unknown> } | undefined)?.earned?.g1 !== undefined
      const counted = Object.hasOwn((stored(store, playerSaveKeys.games) ?? {}) as object, 'g1')
      const unlocked = ((stored(store, playerSaveKeys.unlockedLevels) ?? []) as string[]).includes('hard')
      assert.ok(credited || (!counted && !unlocked), `${label}: the record or the unlock without the coins`)

      const reloaded = new PlayerSave(store, 'tab-a', catalog)
      const balance = reloaded.loadRewards().balance
      const progress = reloaded.loadProgress()
      // 7 right: 14 for answers, 2 stars 10, Hard unlocked 25.
      assert.equal(balance, Object.hasOwn(progress.games, 'g1') ? 49 : 0, label)
      assert.equal(progress.unlockedLevels.includes('hard'), balance === 49, label)
      if (balance === 0) assert.equal(reloaded.loadActiveGame()?.gameId, 'g1', `${label}: the game stays to be played`)
      if (writes <= allowedWrites) {
        assert.equal(balance, 49, label)
        break
      }
    }
  }
})

test('coins that cannot be written hold the game\'s progress back, so no tab sees it counted without them', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  const start = levelGame('easy', 'g1', { startedAtMs: day1 })
  save.startGame(start)
  const game = finished(start, 7)
  const write = store.write
  store.write = (key, value) => {
    if (key === playerSaveKeys.wallet) throw new Error('quota exceeded')
    write(key, value)
  }
  save.saveGameCheckpoint(game)
  assert.equal(save.completeGame(game).status, 'completed')
  assert.equal(save.loadRewards().balance, 49, 'the session sees its coins')
  assert.deepEqual(save.loadProgress().games, { g1: { level: 'easy', correct: 7 } })

  const counted = () => [stored(store, playerSaveKeys.games), stored(store, playerSaveKeys.unlockedLevels), stored(store, playerSaveKeys.wallet)]
  assert.deepEqual(counted(), [undefined, undefined, undefined], 'the store shows neither the coins nor the record and the unlock')
  // A second tab opening the save completes the stored summary, and cannot write the coins either.
  new PlayerSave(store, 'tab-b', catalog)
  assert.deepEqual(counted(), [undefined, undefined, undefined])
  assert.equal((stored(store, playerSaveKeys.activeGame) as { game: GameState }).game.phase, 'summary')

  store.write = write
  const reloaded = new PlayerSave(store, 'tab-c', catalog)
  assert.equal(reloaded.loadRewards().balance, 49)
  assert.deepEqual(reloaded.loadProgress().games, { g1: { level: 'easy', correct: 7 } })
  assert.equal(reloaded.loadActiveGame(), null)
})

test('a tab that takes the game over while another completes it keeps it: the completing tab gets notOwner and nothing doubles', () => {
  const store = memoryStore()
  const tabA = new PlayerSave(store, 'tab-a', catalog)
  const tabB = new PlayerSave(store, 'tab-b', catalog)
  const start = levelGame('easy', 'g1', { startedAtMs: day1 })
  tabA.startGame(start)
  const game = finished(start, 7)
  const write = store.write
  let takenOver: GameState | null = null
  store.write = (key, value) => {
    write(key, value)
    // Tab B resumes the finished game right after tab A credited its coins.
    if (key === playerSaveKeys.wallet && takenOver === null) takenOver = tabB.resumeGame()
  }
  assert.deepEqual(tabA.completeGame(game), { status: 'notOwner' })
  store.write = write
  assert.ok(takenOver)
  assert.equal(tabB.isActiveGameOwner(), true)
  assert.equal(tabB.loadActiveGame()?.gameId, 'g1')

  const completion = tabB.completeGame(takenOver)
  assert.equal(completion.status, 'completed')
  assert.equal(tabB.loadRewards().balance, 49)
  assert.equal(tabB.loadActiveGame(), null)
  assert.deepEqual(tabB.loadProgress().games, { g1: { level: 'easy', correct: 7 } })
})

test('doubling doubles only the answers and stars, once, and a reload does not offer it again', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  const { summary } = completed(save, finished(levelGame('easy', 'g1'), 8))
  // 8 right: 16 for answers, 2 stars 10, Hard unlocked 25.
  assert.equal(summary.coins.total, 51)
  const doubled = save.doubleResult('g1')
  assert.equal(doubled.status, 'doubled')
  if (doubled.status === 'doubled') {
    assert.equal(doubled.bonus, 26)
    assert.equal(doubled.balance, 77)
    assert.equal(doubled.coins.total, 77)
  }
  assert.deepEqual(save.doubleResult('g1'), { status: 'unavailable' })
  const secondTab = new PlayerSave(store, 'tab-b', catalog)
  assert.deepEqual(secondTab.doubleResult('g1'), { status: 'unavailable' })
  assert.equal(secondTab.loadGameCoins('g1')?.doubled, true)
  assert.equal(secondTab.loadRewards().balance, 77)
})

test('there is nothing to double without right answers or stars, and an unknown game cannot be doubled', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  completed(save, finished(levelGame('easy', 'g1'), 0))
  assert.deepEqual(save.doubleResult('g1'), { status: 'unavailable' })
  assert.deepEqual(save.doubleResult('missing'), { status: 'unavailable' })
  assert.equal(save.loadRewards().balance, 0)
})

/** A game at its second question, whose free 50:50 is used, ready to pay for the next. */
function gameWithPaidHelp(save: PlayerSave): GameState {
  let game: GameState = levelGame('easy', 'g1', { startedAtMs: day1 })
  save.startGame(game)
  game = play(game, { type: 'sceneReady', round: 1 }, { type: 'useFiftyFifty', round: 1, elapsedMs: 0 })
  game = play(game, { type: 'choose', round: 1, choiceId: currentStop(game).correctChoiceId, elapsedMs: 0 }, { type: 'next', round: 1 }, { type: 'sceneReady', round: 2 })
  return game
}

test('a payment with coins is saved with the help in one write, and a reload neither refunds nor charges it again', () => {
  const store = memoryStore({ wallet: section(2, { earned: { old: { answers: 100, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} }) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.equal(save.loadRewards().balance, 100)
  let game = gameWithPaidHelp(save)
  game = reduceRun(game, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: { method: 'coins', balance: save.loadRewards().balance } })
  assert.equal(game.coinsSpent, 30)

  const walletBefore = store.values.get('wallet')
  const writes: string[] = []
  const write = store.write
  store.write = (key, value) => {
    writes.push(key)
    write(key, value)
  }
  assert.equal(save.saveGameCheckpoint(game), 'written')
  assert.ok(!writes.includes('wallet'), 'the checkpoint carries the payment, the wallet is not written')
  assert.equal(store.values.get('wallet'), walletBefore)
  assert.equal(save.loadRewards().balance, 72)

  const reloaded = new PlayerSave(store, 'tab-a', catalog)
  assert.equal(reloaded.loadRewards().balance, 72)
  const resumed = reloaded.resumeGame()
  assert.ok(resumed)
  assert.equal(resumed.coinsSpent, 30)
  assert.deepEqual(helpOffer(resumed, 'fiftyFifty', 72), { status: 'unavailable' })
  assert.equal(reduceRun(resumed, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: { method: 'coins', balance: 72 } }).coinsSpent, 30)
  assert.equal(new PlayerSave(store, 'tab-b', catalog).loadRewards().balance, 72)
})

test('paid helps stay paid when the game is discarded or replaced by a new game', () => {
  for (const ending of ['discard', 'replace'] as const) {
    const store = memoryStore({ wallet: section(2, { earned: { old: { answers: 100, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} }) })
    const save = new PlayerSave(store, 'tab-a', catalog)
    let game = gameWithPaidHelp(save)
    game = reduceRun(game, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: { method: 'coins', balance: 100 } })
    save.saveGameCheckpoint(game)
    if (ending === 'discard') assert.equal(save.discardGame(game), 'written')
    else save.startGame(levelGame('hard', 'g2'))
    assert.equal(stored(store, playerSaveKeys.wallet) !== undefined, true)
    assert.equal(new PlayerSave(store, 'tab-b', catalog).loadRewards().balance, 72, ending)
  }
})

test('a discarded or replaced game stays stored with its payments while the wallet cannot be written, so a reload refunds nothing', () => {
  for (const ending of ['discard', 'replace'] as const) {
    const store = memoryStore({ wallet: section(2, { earned: { old: { answers: 100, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} }) })
    const save = new PlayerSave(store, 'tab-a', catalog)
    let game = gameWithPaidHelp(save)
    game = reduceRun(game, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: { method: 'coins', balance: 100 } })
    save.saveGameCheckpoint(game)
    const write = store.write
    store.write = (key, value) => {
      if (key === playerSaveKeys.wallet) throw new Error('quota exceeded')
      write(key, value)
    }
    if (ending === 'discard') assert.equal(save.discardGame(game), 'written')
    else save.startGame(levelGame('hard', 'g2'))
    assert.equal(save.loadActiveGame()?.gameId, ending === 'discard' ? undefined : 'g2', `${ending}: the session goes on without the game`)
    assert.equal(save.loadRewards().balance, 72, ending)
    assert.equal(save.takeUnavailableNotice(), true)
    store.write = write

    const reloaded = new PlayerSave(store, 'tab-a', catalog)
    assert.equal(reloaded.loadActiveGame()?.gameId, 'g1', `${ending}: the stored game keeps the payment`)
    assert.equal(reloaded.loadRewards().balance, 72, ending)
  }
})

test('a game that spent coins settles its payments with its earnings in the write that completes it', () => {
  const store = memoryStore({ wallet: section(2, { earned: { old: { answers: 100, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} }) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  let game = gameWithPaidHelp(save)
  game = reduceRun(game, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: { method: 'coins', balance: 100 } })
  save.saveGameCheckpoint(game)
  const rest = playOutcomes(game, Array.from({ length: 9 }, (): StopOutcome => 'correct'))
  assert.equal(rest.phase, 'summary')
  const completion = save.completeGame(rest)
  assert.equal(completion.status, 'completed')
  if (completion.status !== 'completed') return
  assert.equal(completion.summary.coins.answers, 20)
  assert.equal(save.loadRewards().balance, 100 - 30 + completion.summary.coins.total)
  const wallet = stored(store, playerSaveKeys.wallet) as { helpSpent: Record<string, number> }
  assert.deepEqual(wallet.helpSpent, { g1: 30 })
  assert.equal(new PlayerSave(store, 'tab-b', catalog).loadRewards().balance, 100 - 30 + completion.summary.coins.total)
})

test('buying charges the price once, uses the item at once, and a second tab that still shows it for sale charges nothing', () => {
  const store = memoryStore({ wallet: section(2, { earned: { old: { answers: 120, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} }) })
  const tabA = new PlayerSave(store, 'tab-a', catalog)
  const tabB = new PlayerSave(store, 'tab-b', catalog)
  const bought = tabA.buyAppearance('brass-rail')
  assert.deepEqual(bought, { status: 'bought', balance: 20, appearance: { ...defaultAppearance, frame: 'brass-rail' } })
  assert.deepEqual(tabB.buyAppearance('brass-rail'), { status: 'owned' })
  assert.equal(tabB.loadRewards().balance, 20)
  assert.deepEqual(tabB.loadRewards().appearance, { ...defaultAppearance, frame: 'brass-rail' })
  assert.deepEqual(tabB.buyAppearance('train'), { status: 'insufficient', missingCoins: 30 })
  assert.equal(tabB.loadRewards().balance, 20)
})

test('using an owned appearance changes its slot, an item that is not owned is refused, and a default is always usable', () => {
  const store = memoryStore({ wallet: section(2, { earned: {}, helpSpent: {}, dailyClaims: {}, purchases: { train: 50, yacht: 200 } }) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.equal(save.selectAppearance('yacht'), true)
  assert.equal(save.loadRewards().appearance.marker, 'yacht')
  assert.equal(save.selectAppearance('cable-car'), false)
  assert.equal(save.selectAppearance('plane'), true)
  assert.equal(save.loadRewards().appearance.marker, 'plane')
  assert.equal(save.loadRewards().balance, 0, 'using costs nothing')
})

test('an appearance that is not owned, unknown or of another slot falls back to the default of its slot', () => {
  const store = memoryStore({
    wallet: section(2, { earned: {}, helpSpent: {}, dailyClaims: {}, purchases: { train: 50, ghost: 5, plane: 10 } }),
    appearance: section(2, { marker: 'train', frame: 'train', cardTheme: 'meridians' }),
  })
  const rewards = new PlayerSave(store, 'tab-a', catalog).loadRewards()
  assert.deepEqual(rewards.appearance, { marker: 'train', frame: 'white-border', cardTheme: 'plain-card' })
  assert.deepEqual(rewards.ownedItemIds, ['plane', 'train', 'white-border', 'plain-card'])
})

test('the purchase and the goal count a bought item: the goal is the cheapest item not bought', () => {
  const store = memoryStore({ wallet: section(2, { earned: { old: { answers: 70, stars: 0, pieces: 0, unlock: 0, doubled: false } }, helpSpent: {}, dailyClaims: {}, purchases: {} }) })
  const save = new PlayerSave(store, 'tab-a', catalog)
  assert.deepEqual(save.loadRewards().goal, { itemId: 'train', price: 50, remainingCoins: 0 })
  save.buyAppearance('train')
  assert.deepEqual(save.loadRewards().goal, { itemId: 'brass-rail', price: 100, remainingCoins: 80 })
})

test('the daily reward is claimed from the second day of playing, once a day, in any tab and after a reload', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  save.startGame(levelGame('easy', 'g1', { startedAtMs: day1 }))
  assert.equal(save.dailyRewardOffer('2026-12-02'), null, 'the first day of playing')
  assert.equal(save.claimDailyReward('2026-12-02', 'coins').status, 'unavailable')

  const tabB = new PlayerSave(store, 'tab-b', catalog)
  assert.deepEqual(save.dailyRewardOffer('2026-12-03'), { utcDate: '2026-12-03', day: 1, coins: 10, videoCoins: 20, nextDayCoins: 15 })
  assert.deepEqual(save.claimDailyReward('2026-12-03', 'coins'), { status: 'claimed', coins: 10, balance: 10 })
  assert.deepEqual(tabB.claimDailyReward('2026-12-03', 'video'), { status: 'unavailable' })
  assert.equal(new PlayerSave(store, 'tab-a', catalog).dailyRewardOffer('2026-12-03'), null)
  assert.equal(tabB.loadRewards().balance, 10)
  assert.equal(tabB.dailyRewardOffer('2026-12-04')?.day, 2)
})

test('two tabs claiming the same day at once keep one claim, the higher, credited once, and both report it', () => {
  for (const [methodA, methodB] of [['coins', 'video'], ['video', 'coins']] as const) {
    const store = memoryStore()
    new PlayerSave(store, 'tab-a', catalog).startGame(levelGame('easy', 'g1', { startedAtMs: day1 }))
    const tabB = new PlayerSave(store, 'tab-b', catalog)
    let claimB: ReturnType<PlayerSave['claimDailyReward']> | null = null
    let armed = false
    // Tab A reads the offer from the wallet, then tab B claims before tab A writes its claim.
    const shared: KeyValueStore = {
      read: (key) => {
        const value = store.read(key)
        if (armed && key === playerSaveKeys.wallet) {
          armed = false
          claimB = tabB.claimDailyReward('2026-12-03', methodB)
        }
        return value
      },
      write: (key, value) => store.write(key, value),
    }
    const tabA = new PlayerSave(shared, 'tab-a', catalog)
    assert.ok(tabA.dailyRewardOffer('2026-12-03'))
    armed = true
    const claimA = tabA.claimDailyReward('2026-12-03', methodA)

    const label = `${methodA} in tab A, ${methodB} in tab B`
    const wallet = stored(store, playerSaveKeys.wallet) as { dailyClaims: Record<string, unknown> }
    assert.deepEqual(wallet.dailyClaims, { '2026-12-03': { day: 1, coins: 20, video: true } }, label)
    assert.deepEqual(claimA, { status: 'claimed', coins: 20, balance: 20 }, `${label}: the later tab reports the stored claim`)
    // The tab that finished first reports the claim stored at that moment; without a lock it cannot know a higher one yet.
    const firstStored = methodB === 'video' ? 20 : 10
    assert.deepEqual(claimB, { status: 'claimed', coins: firstStored, balance: firstStored }, label)
    assert.equal(new PlayerSave(store, 'tab-c', catalog).loadRewards().balance, 20, label)
  }
})

test('the video claim pays double instead of the base and a missed day returns to day 1', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  save.startGame(levelGame('easy', 'g1', { startedAtMs: day1 }))
  assert.deepEqual(save.claimDailyReward('2026-12-03', 'video'), { status: 'claimed', coins: 20, balance: 20 })
  assert.equal(save.dailyRewardOffer('2026-12-04')?.day, 2)
  assert.equal(save.dailyRewardOffer('2026-12-05')?.day, 1)
})

test('the day of the daily reward changes at midnight UTC', () => {
  const save = new PlayerSave(memoryStore(), 'tab-a', catalog)
  save.startGame(levelGame('easy', 'g1', { startedAtMs: Date.UTC(2026, 11, 2, 23, 59, 59, 999) }))
  assert.equal(save.dailyRewardOffer('2026-12-02'), null)
  assert.ok(save.dailyRewardOffer('2026-12-03'))
})

test('the first day of playing is kept when the player plays later', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  save.startGame(levelGame('easy', 'g1', { startedAtMs: day1 }))
  save.startGame(levelGame('easy', 'g2', { startedAtMs: day2 }))
  assert.equal(save.dailyRewardOffer('2026-12-03')?.day, 1, 'the second day has its reward even after playing on it')
  assert.equal(stored(store, playerSaveKeys.firstPlayed), '2026-12-02')
})

test('damaged wallet entries are dropped one by one and the valid ones stay', () => {
  const store = memoryStore({
    wallet: section(2, {
      earned: {
        ok: { answers: 4, stars: 0, pieces: 0, unlock: 0, doubled: false },
        bad: { answers: -1, stars: 0, pieces: 0, unlock: 0, doubled: false },
        worse: 'x',
        '': { answers: 1, stars: 0, pieces: 0, unlock: 0, doubled: false },
      },
      helpSpent: { ok: 2, bad: 1.5 },
      dailyClaims: { '2026-12-03': { day: 2, coins: 15, video: false }, '2026-02-30': { day: 1, coins: 10, video: false }, '2026-12-04': { day: 8, coins: 10, video: false } },
      purchases: { train: 5, plane: 9, unknown: 3, yacht: -1 },
    }),
  })
  const rewards = new PlayerSave(store, 'tab-a', catalog).loadRewards()
  // 4 earned and 15 claimed, 5 for the train and 2 for helps.
  assert.equal(rewards.balance, 12)
  assert.deepEqual(rewards.ownedItemIds, ['plane', 'train', 'white-border', 'plain-card'])
  const damaged = new PlayerSave(memoryStore({ wallet: '{"version":2,"data":{' }), 'tab-a', catalog)
  assert.equal(damaged.loadRewards().balance, 0)
  assert.equal(damaged.takeUnavailableNotice(), false)
})

function savedByVersion1(name: keyof typeof version1Saves): TestStore {
  return memoryStore(version1Saves[name])
}

/** What a version 1 build reads from the store, with its own frozen parsers. */
function readByVersion1(store: TestStore) {
  const data = (key: string) => {
    const decoded = decodeVersion1Section(store.values.get(key) ?? null)
    assert.notEqual(decoded.status, 'newer', `version 1 reads ${key}`)
    return decoded.status === 'usable' ? decoded.data : undefined
  }
  return {
    settings: version1.parseSettings(data('settings')),
    progress: {
      correctQuestionIds: version1.parseIdSet(data('correct-questions')),
      playedQuestionIds: version1.parseIdSet(data('played-questions')),
      levelRounds: version1.parseLevelRounds(data('level-rounds'), catalog),
      games: version1.parseGames(data('games')),
      legacyStars: version1.parseLegacyStars(data('legacy-stars')),
      unlockedLevels: version1.parseUnlockedLevels(data('unlocked-levels')),
      legacyPostcardCityIds: version1.parseIdSet(data('legacy-postcards')),
      lastPlayedCity: version1.parseLastPlayedCity(data('last-played-city')),
      lastPlayedLevel: version1.parseLastPlayedLevel(data('last-played-level')),
    },
    dailyScores: version1.parseDailyScores(data('daily-scores')),
    activeGame: version1.parseActiveGame(data('active-game')),
    routeMigration: version1.parseRouteMigration(data('route-migration')),
  }
}

test('a save of version 1 keeps all progress and settings, starts with 0 coins and default looks, and plays on with the stored game', () => {
  const store = savedByVersion1('playedAndPlaying')
  const before = readByVersion1(store)
  const save = new PlayerSave(store, 'tab-b', catalog)
  assert.deepEqual(save.loadProgress(), before.progress)
  // The traveller came after version 1; its save has none and the player starts with the photographer.
  assert.deepEqual(save.loadSettings(), { ...before.settings, traveller: 'fotografka' })
  assert.deepEqual(save.loadDailyScores(), before.dailyScores)
  assert.equal(save.formatNoticePending(), false)
  // The stored game's right answer already counts its coins.
  assert.equal(save.loadRewards().balance, 2)
  assert.deepEqual(save.loadRewards().appearance, defaultAppearance)
  assert.equal(save.dailyRewardOffer('2026-12-04')?.day, 1)

  const resumed = save.resumeGame()
  assert.ok(resumed)
  assert.equal(resumed.gameId, 'g2')
  assert.equal(resumed.coinsSpent, 0)
  assert.equal(resumed.helpAttempt, null)
  assert.deepEqual(resumed.questionHelp, ['extraTime'], 'the +10 s above the time limit counts as used on the question, the 50:50 of the first question does not')
  assert.deepEqual(helpOffer(resumed, 'fiftyFifty', 0), { status: 'paid', price: 30, missingCoins: 30 })
  assert.deepEqual(helpOffer(resumed, 'extraTime', 100), { status: 'unavailable' })
})

test('a player of version 1 is offered the daily reward from the day after the first day the save shows', () => {
  const store = savedByVersion1('playedAndPlaying')
  const save = new PlayerSave(store, 'tab-b', catalog)
  // The save shows the daily result of 2 December and the start of a game on the 3rd.
  assert.equal(save.dailyRewardOffer('2026-12-02'), null)
  assert.equal(save.dailyRewardOffer('2026-12-03')?.day, 1)
  assert.equal(stored(store, playerSaveKeys.firstPlayed), '2026-12-02')
})

test('a player of version 1 who only started the daily challenge yesterday is offered the daily reward today', () => {
  const store = savedByVersion1('dailyStartedOnly')
  const save = new PlayerSave(store, 'tab-b', catalog)
  assert.equal(stored(store, playerSaveKeys.firstPlayed), '2026-12-02')
  assert.equal(save.dailyRewardOffer('2026-12-03')?.day, 1)
})

test('a stored start time beyond the range of a date is skipped by the migration and by the counting of the game', () => {
  const beyondDate = 8_640_000_000_000_001
  const saved = version1Saves.playedAndPlaying
  const activeGame = JSON.parse(saved['active-game']) as { version: number; data: { game: Record<string, unknown> } }
  const store = memoryStore({
    ...saved,
    'last-played-level': section(1, { level: 'hard', gameStartedAtMs: beyondDate }),
    'last-played-city': section(1, { cityId: 'c00', gameStartedAtMs: beyondDate, questionNumber: 1 }),
    'daily-scores': section(1, {}),
    'active-game': section(1, { ...activeGame.data, game: { ...activeGame.data.game, startedAtMs: beyondDate } }),
  })
  const save = new PlayerSave(store, 'tab-b', catalog)
  assert.equal(stored(store, playerSaveKeys.firstPlayed), undefined, 'no date is known')
  assert.equal(save.dailyRewardOffer('2026-12-03'), null)
  const game = save.resumeGame()
  assert.ok(game)
  assert.equal(save.saveGameCheckpoint(play(game, { type: 'resume', round: 2 })), 'written')
  assert.equal(stored(store, playerSaveKeys.firstPlayed), undefined)

  const next = levelGame('easy', 'g3', { startedAtMs: day2 })
  save.startGame(next)
  assert.equal(stored(store, playerSaveKeys.firstPlayed), '2026-12-03')
})

test('a game of version 2 played on by version 1 loads again with its help fields matching the question', () => {
  const store = memoryStore()
  const save = new PlayerSave(store, 'tab-a', catalog)
  const asked = play(levelGame('easy', 'g1', { startedAtMs: day1 }), { type: 'sceneReady', round: 1 }, { type: 'pause', round: 1, elapsedMs: 0 })
  save.startGame(asked)
  const stop = currentStop(asked)
  const storedByVersion1 = (game: Record<string, unknown>) => {
    const record = JSON.parse(store.values.get('active-game') ?? '') as { version: number; data: { game: Record<string, unknown> } }
    const value = section(1, { ...record.data, game: { ...record.data.game, ...game } })
    const decoded = decodeVersion1Section(value)
    assert.ok(decoded.status === 'usable' && version1.parseActiveGame(decoded.data), 'version 1 accepts what it wrote')
    return new PlayerSave(memoryStore({ ...Object.fromEntries(store.values), 'active-game': value }), 'tab-b', catalog).resumeGame()
  }

  // Version 1 hides two wrong choices and adds +10 s, but leaves `questionHelp` as version 2 stored it.
  const helped = storedByVersion1({
    hiddenChoiceIds: stop.choiceIds.filter((choiceId) => choiceId !== stop.correctChoiceId).slice(1),
    remainingMs: stop.timeLimitMs + 10_000,
    usedLifelines: ['fiftyFifty', 'extraTime'],
  })
  assert.ok(helped)
  assert.deepEqual(helped.questionHelp, ['fiftyFifty', 'extraTime'])
  assert.deepEqual(helpOffer(helped, 'fiftyFifty', 100), { status: 'unavailable' })

  // Version 1 keeps a help video pending after a reload and asks for a skip video next to it.
  const pending = storedByVersion1({ helpAttempt: { attemptId: 'video-1', help: 'fiftyFifty' }, skipAttemptId: 'skip-1', usedLifelines: ['fiftyFifty'] })
  assert.ok(pending)
  assert.equal(pending.helpAttempt, null)
  assert.equal(pending.skipAttemptId, null)
})

test('only the reward sections are written as version 2, and a version 1 build reads the rest after playing on version 2', () => {
  const store = savedByVersion1('playedAndPlaying')
  const versions = () => Object.fromEntries([...store.values].map(([key, value]) => [key, (JSON.parse(value) as { version: number }).version]))
  const save = new PlayerSave(store, 'tab-b', catalog)

  // Version 2 finishes the stored game, plays a new one with a paid 50:50, claims the daily reward and changes settings.
  let resumed: GameState | null = save.resumeGame()
  assert.ok(resumed)
  resumed = playOutcomes(play(resumed, { type: 'resume', round: 2 }), Array.from({ length: 9 }, (): StopOutcome => 'correct'))
  assert.equal(save.completeGame(resumed).status, 'completed')
  assert.equal(save.claimDailyReward('2026-12-04', 'coins').status, 'claimed')
  let game = gameWithPaidHelp(save)
  game = reduceRun(game, { type: 'useFiftyFifty', round: 2, elapsedMs: 0, payment: { method: 'coins', balance: save.loadRewards().balance } })
  assert.equal(game.coinsSpent, 30)
  assert.equal(save.saveGameCheckpoint(game), 'written')
  save.saveSettings({ ...save.loadSettings(), volume: 0.7 })

  assert.deepEqual(
    Object.entries(versions())
      .filter(([, version]) => version !== 1)
      .sort(),
    [
      ['first-played', 2],
      ['wallet', 2],
    ],
  )
  const read = readByVersion1(store)
  assert.deepEqual(read.progress, save.loadProgress())
  // Version 1 knows no traveller and reads every other setting as version 2 saved it.
  const { traveller, ...settingsKnownToVersion1 } = save.loadSettings()
  assert.equal(traveller, 'fotografka')
  assert.deepEqual(read.settings, settingsKnownToVersion1)
  assert.deepEqual(read.dailyScores, save.loadDailyScores())
  assert.deepEqual(read.routeMigration, { formatNoticePending: false })
  assert.ok(read.activeGame, 'version 1 continues the game version 2 left')
  assert.equal(read.activeGame.game.gameId, game.gameId)
  assert.deepEqual(read.activeGame.game, game, 'and carries its help fields along')
})

test('a stored game with an inconsistent help state is no game', () => {
  const writer = memoryStore()
  const save = new PlayerSave(writer, 'tab-a', catalog)
  const game = play(levelGame('easy', 'g1'), { type: 'sceneReady', round: 1 }) as PlayState & GameState
  save.startGame(game)
  const record = JSON.parse(writer.values.get('active-game') ?? '') as { data: { game: Record<string, unknown> } }
  const broken = (change: Record<string, unknown>) => {
    const store = memoryStore({ 'active-game': section(2, { ...record.data, game: { ...record.data.game, ...change } }), 'route-migration': section(1, { formatNoticePending: false }) })
    return new PlayerSave(store, 'tab-a', catalog).loadActiveGame()
  }
  assert.ok(broken({}))
  assert.equal(broken({ coinsSpent: -5 }), null)
  assert.equal(broken({ coinsSpent: 'x' }), null)
  assert.equal(broken({ questionHelp: ['skipVideo'] }), null)
  assert.equal(broken({ questionHelp: ['extraTime'] }), null, 'a help the game never used')
  assert.equal(broken({ helpAttempt: { attemptId: '', help: 'fiftyFifty' } }), null)
  assert.equal(broken({ helpAttempt: { attemptId: 'a', help: 'skipVideo' } }), null)
})
