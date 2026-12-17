import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appearanceItems, buyAppearance, defaultAppearance, ownedAppearanceIds, rewardGoal, selectAppearance } from './appearances.ts'
import {
  answerCoins,
  claimDailyReward,
  claimedRewardDays,
  coinBreakdown,
  coinsPerCorrectAnswer,
  dailyRewardOffer,
  doublingBonus,
  earnedCoins,
  emptyWallet,
  mergeWallet,
  walletBalance,
  type DailyRewardOffer,
  type Wallet,
} from './rewards.ts'

const noGame = { correct: 0, stars: 0, newPieceCount: 0, unlockedLevel: false }

test('a finished game earns 2 coins per right answer, 5 per star, 10 per new piece and 25 for an unlocked level', () => {
  // The example of STYLE.md: Hard 8/10, 2 stars, two new stamps, Expert unlocked.
  const coins = coinBreakdown(earnedCoins({ correct: 8, stars: 2, newPieceCount: 2, unlockedLevel: true }))
  assert.deepEqual(coins, { answers: 16, stars: 10, pieces: 20, unlock: 25, doubled: false, total: 71 })
  assert.equal(coinBreakdown(earnedCoins(noGame)).total, 0)
  assert.equal(coinBreakdown(earnedCoins({ ...noGame, correct: 5 })).total, 10, 'a daily game has no stars')
})

test('doubling adds the answers and stars part once and never the pieces or the unlock', () => {
  const coins = earnedCoins({ correct: 8, stars: 2, newPieceCount: 2, unlockedLevel: true })
  assert.equal(doublingBonus(coins), 26)
  const doubled = { ...coins, doubled: true }
  assert.equal(coinBreakdown(doubled).total, 71 + 26)
  assert.equal(doublingBonus(doubled), 0)
  assert.equal(doublingBonus(earnedCoins({ ...noGame, newPieceCount: 1, unlockedLevel: true })), 0, 'nothing to double')
})

test('the balance is earned plus daily rewards minus purchases and paid helps, and counts the active game at once', () => {
  const wallet: Wallet = {
    earned: { g1: earnedCoins({ correct: 10, stars: 3, newPieceCount: 1, unlockedLevel: false }), g2: { ...earnedCoins({ ...noGame, correct: 5 }), doubled: true } },
    helpSpent: { g1: 10 },
    dailyClaims: { '2026-12-02': { day: 1, coins: 10, video: false } },
    purchases: { train: 50 },
  }
  // g1: 20 + 15 + 10, g2: 10 doubled to 20, daily 10, minus the train 50 and 10 for helps
  assert.equal(walletBalance(wallet, null), 45 + 20 + 10 - 50 - 10)
  assert.equal(walletBalance(wallet, { gameId: 'g3', coinsSpent: 5 }), 10)
  assert.equal(walletBalance(wallet, { gameId: 'g1', coinsSpent: 10 }), 15, 'a game already settled counts once')
  assert.equal(walletBalance(wallet, { gameId: 'g1', coinsSpent: 50 }), 0, 'never below zero')
  assert.equal(walletBalance(emptyWallet, null), 0)
})

test('merging two wallets is a union that is commutative, idempotent and counts an entry once', () => {
  const a: Wallet = { ...emptyWallet, earned: { g1: earnedCoins({ ...noGame, correct: 4 }) }, helpSpent: { g1: 30 }, purchases: { train: 50 } }
  const b: Wallet = {
    ...emptyWallet,
    earned: { g1: { ...earnedCoins({ ...noGame, correct: 4 }), doubled: true }, g2: earnedCoins({ ...noGame, correct: 1 }) },
    helpSpent: { g1: 60 },
    dailyClaims: { '2026-12-02': { day: 1, coins: 10, video: false } },
  }
  assert.deepEqual(mergeWallet(a, b), mergeWallet(b, a))
  assert.deepEqual(mergeWallet(mergeWallet(a, b), b), mergeWallet(a, b))
  assert.deepEqual(mergeWallet(a, a), a)
  assert.equal(mergeWallet(a, b).earned.g1.doubled, true)
  assert.equal(mergeWallet(a, b).helpSpent.g1, 60)
})

function claimed(wallet: Wallet, utcDate: string, firstPlayed: string, method: 'coins' | 'video' = 'coins'): Wallet {
  const offer = dailyRewardOffer(wallet, firstPlayed, utcDate)
  assert.ok(offer)
  return claimDailyReward(wallet, offer, method)
}

test('the daily reward is offered from the second day of playing, never on the first or without a game', () => {
  assert.equal(dailyRewardOffer(emptyWallet, null, '2026-12-02'), null)
  assert.equal(dailyRewardOffer(emptyWallet, '2026-12-02', '2026-12-02'), null)
  assert.deepEqual(dailyRewardOffer(emptyWallet, '2026-12-02', '2026-12-03'), {
    utcDate: '2026-12-03',
    day: 1,
    coins: 10,
    videoCoins: 20,
    nextDayCoins: 15,
  } satisfies DailyRewardOffer)
  assert.equal(dailyRewardOffer(emptyWallet, '2026-12-02', '2026-12-30')?.day, 1, 'any later day, not only the next')
})

test('the series is 10, 15, 20, 25, 30, 40, 100 and starts again after the 7th day', () => {
  let wallet = emptyWallet
  const coins: number[] = []
  const days: number[] = []
  for (let day = 2; day <= 9; day++) {
    const utcDate = `2026-12-${String(day).padStart(2, '0')}`
    const offer = dailyRewardOffer(wallet, '2026-12-01', utcDate)
    assert.ok(offer)
    days.push(offer.day)
    coins.push(offer.coins)
    wallet = claimDailyReward(wallet, offer, 'coins')
  }
  assert.deepEqual(days, [1, 2, 3, 4, 5, 6, 7, 1])
  assert.deepEqual(coins, [10, 15, 20, 25, 30, 40, 100, 10])
  assert.equal(dailyRewardOffer(wallet, '2026-12-01', '2026-12-09'), null, 'claimed once a day')
  assert.equal(dailyRewardOffer(wallet, '2026-12-01', '2026-12-10')?.nextDayCoins, 20)
})

test('a missed day returns the series to day 1', () => {
  let wallet = claimed(claimed(emptyWallet, '2026-12-02', '2026-12-01'), '2026-12-03', '2026-12-01')
  assert.equal(dailyRewardOffer(wallet, '2026-12-01', '2026-12-04')?.day, 3)
  assert.equal(dailyRewardOffer(wallet, '2026-12-01', '2026-12-05')?.day, 1)
  wallet = claimed(wallet, '2026-12-05', '2026-12-01')
  assert.equal(dailyRewardOffer(wallet, '2026-12-01', '2026-12-06')?.day, 2)
})

test('the day changes at midnight UTC: 23:59:59.999 is still the same day, 00:00:00.000 the next', () => {
  const claimedToday = claimed(emptyWallet, '2026-12-31', '2026-12-01')
  const before = new Date('2026-12-31T23:59:59.999Z').toISOString().slice(0, 10)
  const after = new Date('2027-01-01T00:00:00.000Z').toISOString().slice(0, 10)
  assert.equal(dailyRewardOffer(claimedToday, '2026-12-01', before), null)
  assert.equal(dailyRewardOffer(claimedToday, '2026-12-01', after)?.day, 2, 'over the end of the year')
})

test('a rewarded video pays double instead of the base, and the day of the series advances either way', () => {
  const wallet = claimed(emptyWallet, '2026-12-02', '2026-12-01', 'video')
  assert.deepEqual(wallet.dailyClaims['2026-12-02'], { day: 1, coins: 20, video: true })
  assert.equal(walletBalance(wallet, null), 20)
  assert.equal(dailyRewardOffer(wallet, '2026-12-01', '2026-12-03')?.day, 2)
})

test('the shop has 3 slots, 3 free defaults owned from the start and 7 paid items for 1 700 coins', () => {
  assert.equal(appearanceItems.length, 10)
  assert.deepEqual(
    appearanceItems.filter((item) => item.price === 0).map((item) => item.id),
    Object.values(defaultAppearance),
  )
  assert.deepEqual(appearanceItems.filter((item) => item.price > 0).map((item) => item.price), [50, 200, 400, 100, 500, 150, 300])
  assert.equal(appearanceItems.reduce((sum, item) => sum + item.price, 0), 1700)
  assert.equal(new Set(appearanceItems.map((item) => item.id)).size, 10)
  assert.deepEqual(ownedAppearanceIds({}), Object.values(defaultAppearance))
})

test('buying charges the price, uses the item at once, refuses what the balance does not cover and charges an owned item nothing', () => {
  const refused = buyAppearance(emptyWallet, defaultAppearance, 'brass-rail', 99)
  assert.deepEqual(refused, { status: 'insufficient', missingCoins: 1 })
  const bought = buyAppearance(emptyWallet, defaultAppearance, 'brass-rail', 100)
  assert.equal(bought.status, 'bought')
  if (bought.status !== 'bought') return
  assert.deepEqual(bought.wallet.purchases, { 'brass-rail': 100 })
  assert.deepEqual(bought.appearance, { ...defaultAppearance, frame: 'brass-rail' })
  assert.deepEqual(buyAppearance(bought.wallet, bought.appearance, 'brass-rail', 0), { status: 'owned' })
  assert.deepEqual(buyAppearance(emptyWallet, defaultAppearance, 'plane', 0), { status: 'owned' }, 'a default is always owned')
  assert.throws(() => buyAppearance(emptyWallet, defaultAppearance, 'gold-stamp', 999), Error)
})

test('using an owned item changes its slot only, an item that is not owned changes nothing', () => {
  const purchases = { train: 50, ticket: 150 }
  const trained = selectAppearance(defaultAppearance, purchases, 'train')
  assert.deepEqual(trained, { ...defaultAppearance, marker: 'train' })
  assert.deepEqual(selectAppearance(trained ?? defaultAppearance, purchases, 'plane'), defaultAppearance)
  assert.equal(selectAppearance(defaultAppearance, purchases, 'yacht'), null)
})

test('the goal is the cheapest item not bought yet, the first of the catalog among equals, and none when all are bought', () => {
  assert.deepEqual(rewardGoal({}, 20), { itemId: 'train', price: 50, remainingCoins: 30 })
  assert.deepEqual(rewardGoal({ train: 50 }, 20), { itemId: 'brass-rail', price: 100, remainingCoins: 80 })
  assert.deepEqual(rewardGoal({ train: 50 }, 500), { itemId: 'brass-rail', price: 100, remainingCoins: 0 })
  const all = Object.fromEntries(appearanceItems.filter((item) => item.price > 0).map((item) => [item.id, item.price]))
  assert.equal(rewardGoal(all, 0), null)
  const withoutBrass = { ...all }
  delete withoutBrass['brass-rail']
  assert.equal(rewardGoal(withoutBrass, 0)?.itemId, 'brass-rail')
})

test('the claimed days of the daily reward series come from today, or from yesterday while the series goes on', () => {
  const claims = (entries: Record<string, number>): Wallet => ({
    ...emptyWallet,
    dailyClaims: Object.fromEntries(Object.entries(entries).map(([date, day]) => [date, { day, coins: 10, video: false }])),
  })
  assert.equal(claimedRewardDays(emptyWallet, '2026-12-10'), 0)
  assert.equal(claimedRewardDays(claims({ '2026-12-09': 2, '2026-12-10': 3 }), '2026-12-10'), 3)
  assert.equal(claimedRewardDays(claims({ '2026-12-09': 3 }), '2026-12-10'), 3)
  // A missed day ends the series, the 7th day closes it.
  assert.equal(claimedRewardDays(claims({ '2026-12-08': 3 }), '2026-12-10'), 0)
  assert.equal(claimedRewardDays(claims({ '2026-12-09': 7 }), '2026-12-10'), 0)
  assert.equal(claimedRewardDays(claims({ '2026-12-10': 7 }), '2026-12-10'), 7)
})

test('the coins of each right answer of the active game count at once, and once the game is credited only from there', () => {
  const before = walletBalance(emptyWallet, null)
  assert.equal(walletBalance(emptyWallet, { gameId: 'g1', coinsSpent: 0, correct: 3 }), before + 3 * coinsPerCorrectAnswer)
  // The credited game holds the same answer coins: the balance does not jump when the summary credits them.
  const credited = { ...emptyWallet, earned: { g1: earnedCoins({ correct: 3, stars: 0, newPieceCount: 0, unlockedLevel: false }) } }
  assert.equal(walletBalance(credited, { gameId: 'g1', coinsSpent: 0, correct: 3 }), 3 * coinsPerCorrectAnswer)
  assert.deepEqual(answerCoins(3), { answers: 3 * coinsPerCorrectAnswer, stars: 0, pieces: 0, unlock: 0, doubled: false })
})
