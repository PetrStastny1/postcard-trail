import type { Feedback } from '../game/feedback/index.ts'
import { appearanceItem, type AppearanceSlot } from '../game/logic/appearances.ts'
import type { PlayerSave, PurchaseOutcome } from '../game/storage/playerSave.ts'
import type { CosmeticSlot, PlatformAdapter } from '../platform/types.ts'
import { requestRewardedVideo } from './rewardedAd.ts'

export interface RewardServices {
  storage: PlayerSave
  adapter: PlatformAdapter
  feedback: Feedback
}

const cosmeticSlots: Record<AppearanceSlot, CosmeticSlot> = { marker: 'marker', frame: 'frame', cardTheme: 'card' }

/** Buys the appearance for the stored balance and uses it; the events and the cue are for a purchase that went through. */
export function buyCosmetic({ storage, adapter, feedback }: RewardServices, itemId: string): PurchaseOutcome {
  const outcome = storage.buyAppearance(itemId)
  if (outcome.status !== 'bought') return outcome
  const { price, slot } = appearanceItem(itemId)
  adapter.track({ name: 'coins_spent', amount: price, reason: 'cosmetic' })
  adapter.track({ name: 'cosmetic_bought', cosmeticId: itemId, price })
  adapter.track({ name: 'cosmetic_equipped', cosmeticId: itemId, slot: cosmeticSlots[slot] })
  feedback.play('coin')
  return outcome
}

/** Uses an owned appearance; `false` when the save does not own it. */
export function useCosmetic({ storage, adapter, feedback }: RewardServices, itemId: string): boolean {
  if (!storage.selectAppearance(itemId)) return false
  adapter.track({ name: 'cosmetic_equipped', cosmeticId: itemId, slot: cosmeticSlots[appearanceItem(itemId).slot] })
  feedback.play('choice')
  return true
}

/** `claimed`: this attempt credited the reward. `settled`: the video played but another tab had claimed the day already. */
export type DailyResult = { status: 'claimed'; day: number; coins: number; balance: number } | { status: 'settled' } | { status: 'unavailable' }

/**
 * Claims the reward of `todayUtcDate`, which the caller takes from the clock at the moment of the claim, not from when
 * the window opened. The stored wallet decides: a day another tab claimed gives `unavailable`, and the coins reported
 * are the stored claim's. A video pays double instead of the base.
 */
export function claimDaily({ storage, adapter, feedback }: RewardServices, todayUtcDate: string, method: 'coins' | 'video'): DailyResult {
  const offer = storage.dailyRewardOffer(todayUtcDate)
  if (offer === null) return { status: 'unavailable' }
  const claim = storage.claimDailyReward(todayUtcDate, method)
  if (claim.status !== 'claimed') return { status: 'unavailable' }
  adapter.track({ name: 'daily_reward_claimed', day: offer.day as 1 | 2 | 3 | 4 | 5 | 6 | 7, coins: claim.coins, doubled: claim.coins === offer.videoCoins })
  adapter.track({ name: 'coins_earned', amount: claim.coins, reason: 'daily' })
  feedback.play('coin')
  return { status: 'claimed', day: offer.day, coins: claim.coins, balance: claim.balance }
}

export interface DailyVideoRequest extends RewardServices {
  /** Taken when the video has been played, so a day that changed under the video is the day that is claimed. */
  today(): string
  attemptId: string
  started(): void
  finished(result: DailyResult): void
  /** The result of an attempt that was given up. */
  late(): void
}

/** Asks for the video that pays the reward of the day double. Nothing is claimed for a video that was not played. */
export function requestDailyVideo({ today, attemptId, started, finished, late, ...services }: DailyVideoRequest): { giveUp(): void } {
  return requestRewardedVideo<DailyResult>({
    adapter: services.adapter,
    feedback: services.feedback,
    placement: 'daily',
    attemptId,
    started,
    finished,
    late,
    reward() {
      const claimed = claimDaily(services, today(), 'video')
      return claimed.status === 'claimed' ? claimed : { status: 'settled' }
    },
  })
}
