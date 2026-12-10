import type { Stop } from '../content/types.ts'
import type { Feedback } from '../game/feedback/index.ts'
import type { GameState } from '../game/logic/game.ts'
import type { PlayerProgress } from '../game/logic/playerProgress.ts'
import { doublingBonus, type CoinBreakdown } from '../game/logic/rewards.ts'
import type { PlayerSave } from '../game/storage/playerSave.ts'
import type { PlatformAdapter } from '../platform/types.ts'

/**
 * A game saved in its summary phase is already finished; its completion was cut off before the rewards were stored,
 * in another tab. The app takes it over and completes it without "Continue", a summary or `game_started` (decision in
 * LOG.md, carried over to the new format). Completion is idempotent, so nothing is counted twice. Returns whether a
 * game was completed.
 */
export function completeFinishedGame(storage: PlayerSave): boolean {
  if (storage.loadActiveGame()?.phase !== 'summary') return false
  const game = storage.resumeGame()
  if (game === null) return false
  storage.completeGame(game)
  return true
}

/**
 * A saved game points at stops and choices by ID. A game saved by another build or edited by hand may name IDs the
 * loaded routes do not have; the game screen could not draw it, so it is never continued.
 */
export function gameMatchesStops(game: GameState, stops: ReadonlyMap<string, Stop>): boolean {
  const questionsMatch = game.stops.every((question) => {
    const stop = stops.get(question.stopId)
    if (!stop || stop.correctChoiceId !== question.correctChoiceId) return false
    const choiceIds = new Set(stop.choices.map((choice) => choice.id))
    return question.choiceIds.length === choiceIds.size && question.choiceIds.every((choiceId) => choiceIds.has(choiceId))
  })
  return questionsMatch && game.results.every((result, index) => result.chosenChoiceId === null || game.stops[index].choiceIds.includes(result.chosenChoiceId))
}

/**
 * The start time of a new game: now, but never earlier than 1 ms after the last stored game started, since the last
 * played city and level are ordered by it (API.md) and the device clock may go back.
 */
export function nextGameStart(progress: PlayerProgress, nowMs: number): number {
  const lastStart = Math.max(progress.lastPlayedLevel?.gameStartedAtMs ?? -1, progress.lastPlayedCity?.gameStartedAtMs ?? -1)
  return Math.max(Math.floor(nowMs), lastStart + 1)
}

/** What the summary shows of the coins: the stored state of the game, which another tab may have doubled meanwhile. */
export function summaryCoins(storage: PlayerSave, gameId: string, fallback: CoinBreakdown): CoinBreakdown {
  return storage.loadGameCoins(gameId) ?? fallback
}

/** The coins a rewarded video would add to the finished game: 0 without ads, without a credited game and once doubled. */
export function doubleOffer(storage: PlayerSave, adapter: PlatformAdapter, gameId: string): number {
  if (!adapter.rewardedAdsOffered()) return 0
  const coins = storage.loadGameCoins(gameId)
  return coins === null ? 0 : doublingBonus(coins)
}

/** `doubled`: this attempt added the coins. `settled`: the video played but another tab had doubled the game already. */
export type DoubleResult = { status: 'doubled'; bonus: number; coins: CoinBreakdown } | { status: 'settled' } | { status: 'unavailable' }

export interface DoubleRequest {
  storage: PlayerSave
  adapter: PlatformAdapter
  feedback: Feedback
  gameId: string
  attemptId: string
  /** The spot started playing. */
  started(): void
  /** The first result of the attempt, once the coins are stored; later ones never reach it. */
  finished(result: DoubleResult): void
}

/**
 * Asks for the video that doubles the coins of the finished game. Only the first result of the attempt counts: a late,
 * repeated or foreign one changes nothing, and the doubling itself is stored once per game (`doubleResult`), so a
 * reload or a second tab cannot add it again. Returns what gives the attempt up, for a spot that never answers.
 */
export function requestDouble({ storage, adapter, feedback, gameId, attemptId, started, finished }: DoubleRequest): { giveUp(): void } {
  let answered = false
  adapter.requestRewardedAd({
    attemptId,
    placement: 'double',
    onStart() {
      if (answered) return
      feedback.muteForAd()
      started()
    },
    onResult(result) {
      if (result.attemptId !== attemptId || answered) return
      answered = true
      feedback.restoreAfterAd()
      adapter.track({ name: 'rewarded_ad_outcome', placement: 'double', outcome: result.outcome })
      if (result.outcome !== 'completed') return finished({ status: 'unavailable' })
      const doubled = storage.doubleResult(gameId)
      if (doubled.status !== 'doubled') return finished({ status: 'settled' })
      adapter.track({ name: 'coins_earned', amount: doubled.bonus, reason: 'double' })
      feedback.play('coin')
      finished({ status: 'doubled', bonus: doubled.bonus, coins: doubled.coins })
    },
  })
  return {
    giveUp() {
      if (answered) return
      answered = true
      feedback.restoreAfterAd()
    },
  }
}
