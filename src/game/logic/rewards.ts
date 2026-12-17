import type { LifelineKind } from '../../platform/types.ts'
import { previousUtcDate, utcDateOf } from './daily.ts'
import type { DailyScores } from './dailyChallenge.ts'
import type { PlayerProgress } from './playerProgress.ts'

export const coinsPerCorrectAnswer = 2
export const coinsPerStar = 5
export const coinsPerNewPiece = 10
export const coinsPerUnlockedLevel = 25

/** Skipping has no free use; 50:50 and +10 s are free the first time in a game. */
export const helpPrices: Record<LifelineKind, number> = { fiftyFifty: 30, extraTime: 20, skipVideo: 60 }

/** Daily reward by day of the series; after the 7th day the series starts again. */
export const dailyRewardSeries: readonly number[] = [10, 15, 20, 25, 30, 40, 100]

/**
 * The coins a finished game earned. `answers` and `stars` are before doubling, which a rewarded video can do once;
 * pieces and the unlocked level are never doubled.
 */
export interface GameCoins {
  answers: number
  stars: number
  pieces: number
  unlock: number
  doubled: boolean
}

/** The breakdown the summary shows; `total` counts the doubling. */
export interface CoinBreakdown extends GameCoins {
  total: number
}

export interface DailyClaim {
  /** 1–7, the day of the series this claim was. */
  day: number
  coins: number
  video: boolean
}

/**
 * Everything the player earned and spent, as entries with a fixed key (game ID, date, item ID), so a merge of two tabs
 * is a union and nothing is counted twice. The balance is derived (`walletBalance`); no number is stored for it.
 */
export interface Wallet {
  /** Game ID → coins the finished game earned. */
  earned: Record<string, GameCoins>
  /** Game ID → coins the game's helps cost; the active game's own `coinsSpent` counts until the game ends. */
  helpSpent: Record<string, number>
  /** UTC date → the daily reward claimed that day. */
  dailyClaims: Record<string, DailyClaim>
  /** Appearance item ID → price paid. */
  purchases: Record<string, number>
}

export const emptyWallet: Wallet = { earned: {}, helpSpent: {}, dailyClaims: {}, purchases: {} }

export interface DailyRewardOffer {
  utcDate: string
  /** 1–7 */
  day: number
  coins: number
  /** A rewarded video pays double instead of the base. */
  videoCoins: number
  nextDayCoins: number
}

export type RewardMethod = 'coins' | 'video'

/** `correct` counts only right answers (a skip earns nothing); `stars` is 0 for the daily challenge. */
export function earnedCoins(game: { correct: number; stars: number; newPieceCount: number; unlockedLevel: boolean }): GameCoins {
  return {
    answers: game.correct * coinsPerCorrectAnswer,
    stars: game.stars * coinsPerStar,
    pieces: game.newPieceCount * coinsPerNewPiece,
    unlock: game.unlockedLevel ? coinsPerUnlockedLevel : 0,
    doubled: false,
  }
}

/** What a doubling adds: the answers and stars part again, `0` when there is nothing to double or it already happened. */
export function doublingBonus(coins: GameCoins): number {
  return coins.doubled ? 0 : coins.answers + coins.stars
}

export function coinBreakdown(coins: GameCoins): CoinBreakdown {
  const doubledPart = coins.doubled ? coins.answers + coins.stars : 0
  return { ...coins, total: coins.answers + coins.stars + coins.pieces + coins.unlock + doubledPart }
}

/**
 * The balance, never below 0. `activeGame` is the stored unfinished game: its payments count at once, because they are
 * saved with the game and reach `helpSpent` only when the game ends.
 */
/**
 * The balance. The coins of each right answer of the active game count at once, before the game is credited (the
 * player sees them land in the bar); once the game is credited under its ID they count from there only, so the summary
 * total and the balance stay the same as before.
 */
export function walletBalance(wallet: Wallet, activeGame: { gameId: string; coinsSpent: number; correct?: number } | null): number {
  const earned = Object.values(wallet.earned).reduce((sum, coins) => sum + coinBreakdown(coins).total, 0)
  const claimed = Object.values(wallet.dailyClaims).reduce((sum, claim) => sum + claim.coins, 0)
  const bought = Object.values(wallet.purchases).reduce((sum, price) => sum + price, 0)
  const settledHelp = Object.values(wallet.helpSpent).reduce((sum, coins) => sum + coins, 0)
  const activeHelp = activeGame === null ? 0 : Math.max(0, activeGame.coinsSpent - (wallet.helpSpent[activeGame.gameId] ?? 0))
  const activeAnswers = activeGame === null || activeGame.gameId in wallet.earned ? 0 : (activeGame.correct ?? 0) * coinsPerCorrectAnswer
  return Math.max(0, earned + claimed + activeAnswers - bought - settledHelp - activeHelp)
}

/** The coins of the right answers alone, for a game that ends without completion: they were in the balance already. */
export function answerCoins(correct: number): GameCoins {
  return { answers: correct * coinsPerCorrectAnswer, stars: 0, pieces: 0, unlock: 0, doubled: false }
}

export function mergeGameCoins(a: GameCoins, b: GameCoins): GameCoins {
  return {
    answers: Math.max(a.answers, b.answers),
    stars: Math.max(a.stars, b.stars),
    pieces: Math.max(a.pieces, b.pieces),
    unlock: Math.max(a.unlock, b.unlock),
    doubled: a.doubled || b.doubled,
  }
}

/** Union by key; the same key saved twice (two tabs) keeps the larger entry, so the merge is commutative and idempotent. */
export function mergeWallet(a: Wallet, b: Wallet): Wallet {
  return {
    earned: mergeByKey(a.earned, b.earned, mergeGameCoins),
    helpSpent: mergeByKey(a.helpSpent, b.helpSpent, Math.max),
    dailyClaims: mergeByKey(a.dailyClaims, b.dailyClaims, laterClaim),
    purchases: mergeByKey(a.purchases, b.purchases, Math.max),
  }
}

/**
 * The reward offered on `todayUtcDate`, or `null` before the second day of playing (`firstPlayedUtcDate`, `null` when the
 * player never played), and when today's reward is already claimed. Day 1 follows a missed day; otherwise it is the day
 * after yesterday's claim, and the 7th is followed by the 1st.
 */
export function dailyRewardOffer(wallet: Wallet, firstPlayedUtcDate: string | null, todayUtcDate: string): DailyRewardOffer | null {
  if (firstPlayedUtcDate === null || firstPlayedUtcDate >= todayUtcDate) return null
  if (Object.hasOwn(wallet.dailyClaims, todayUtcDate)) return null
  const yesterday = wallet.dailyClaims[previousUtcDate(todayUtcDate)]
  const day = yesterday === undefined ? 1 : (yesterday.day % dailyRewardSeries.length) + 1
  const coins = dailyRewardSeries[day - 1]
  return {
    utcDate: todayUtcDate,
    day,
    coins,
    videoCoins: coins * 2,
    nextDayCoins: dailyRewardSeries[day % dailyRewardSeries.length],
  }
}

/**
 * The days of the running daily reward series that are claimed, 0–7: today's claim tells it, otherwise yesterday's
 * while the series goes on to today (a 7th day starts a new series, a missed day ends it).
 */
export function claimedRewardDays(wallet: Wallet, todayUtcDate: string): number {
  const today = wallet.dailyClaims[todayUtcDate]
  if (today !== undefined) return today.day
  const yesterday = wallet.dailyClaims[previousUtcDate(todayUtcDate)]
  return yesterday === undefined || yesterday.day === dailyRewardSeries.length ? 0 : yesterday.day
}

export function claimDailyReward(wallet: Wallet, offer: DailyRewardOffer, method: RewardMethod): Wallet {
  const video = method === 'video'
  const claim: DailyClaim = { day: offer.day, coins: video ? offer.videoCoins : offer.coins, video }
  return mergeWallet(wallet, { ...emptyWallet, dailyClaims: { [offer.utcDate]: claim } })
}

function laterClaim(a: DailyClaim, b: DailyClaim): DailyClaim {
  if (a.coins !== b.coins) return a.coins > b.coins ? a : b
  if (a.day !== b.day) return a.day > b.day ? a : b
  return a.video ? a : b
}

function mergeByKey<Entry>(a: Record<string, Entry>, b: Record<string, Entry>, mergeEntry: (first: Entry, second: Entry) => Entry): Record<string, Entry> {
  const merged: Record<string, Entry> = {}
  for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    merged[key] = Object.hasOwn(a, key) && Object.hasOwn(b, key) ? mergeEntry(a[key], b[key]) : (a[key] ?? b[key])
  }
  return merged
}

/** The earlier of two first-play dates; `null` is not known yet. */
export function mergeFirstPlayed(a: string | null, b: string | null): string | null {
  if (a === null || b === null) return a ?? b
  return a <= b ? a : b
}

/** The highest time `Date` can hold; a stored time beyond it is damaged data. */
const maxEpochMs = 8_640_000_000_000_000

/** The UTC date of a stored game start, `null` for a time `Date` cannot hold. */
export function playedUtcDate(startedAtMs: number): string | null {
  return Math.abs(startedAtMs) <= maxEpochMs ? utcDateOf(startedAtMs) : null
}

/**
 * The first UTC date of playing that the save of a player from before the rewards still shows: a daily result, the
 * start of the last game or of the game left unfinished, since the player played at least on that day. A start time
 * that is no date is skipped.
 */
export function earliestPlayedUtcDate(progress: PlayerProgress, dailyScores: DailyScores, activeGameStartedAtMs: number | null): string | null {
  const dates = [
    ...Object.keys(dailyScores),
    ...[progress.lastPlayedCity?.gameStartedAtMs, progress.lastPlayedLevel?.gameStartedAtMs, activeGameStartedAtMs ?? undefined]
      .filter((startedAtMs) => startedAtMs !== undefined)
      .map(playedUtcDate),
  ]
  return dates.reduce<string | null>((earliest, date) => mergeFirstPlayed(earliest, date), null)
}
