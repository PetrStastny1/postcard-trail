import type { Feedback } from '../game/feedback/index.ts'
import type { PlatformAdapter, RewardPlacement } from '../platform/types.ts'

export interface RewardedVideoRequest<Result extends { status: string }> {
  adapter: PlatformAdapter
  feedback: Feedback
  placement: RewardPlacement
  attemptId: string
  /** Credits the reward once the video was completed. It runs for the first result of the attempt only. */
  reward(): Result
  /** The spot started playing. */
  started(): void
  /** The first result of the attempt: `unavailable` for a video that was not played, else what `reward` returned. */
  finished(result: Result | { status: 'unavailable' }): void
  /** The first result came only after the attempt was given up: the portal takes gameplay signals again. */
  late(): void
}

/**
 * Asks for a rewarded video. Only the first result of the attempt counts: a late, repeated or foreign one changes
 * nothing, so the reward is credited once (and stored once by the save). The sound is muted from the start of the spot
 * to its result. Returns what gives the attempt up, for a spot that never answers.
 */
export function requestRewardedVideo<Result extends { status: string }>({ adapter, feedback, placement, attemptId, reward, started, finished, late }: RewardedVideoRequest<Result>): { giveUp(): void } {
  let answered = false
  let givenUp = false
  adapter.requestRewardedAd({
    attemptId,
    placement,
    onStart() {
      if (answered || givenUp) return
      feedback.muteForAd()
      started()
    },
    onResult(result) {
      if (result.attemptId !== attemptId || answered) return
      answered = true
      if (givenUp) return late()
      feedback.restoreAfterAd()
      adapter.track({ name: 'rewarded_ad_outcome', placement, outcome: result.outcome })
      finished(result.outcome === 'completed' ? reward() : { status: 'unavailable' })
    },
  })
  return {
    giveUp() {
      if (answered || givenUp) return
      givenUp = true
      feedback.restoreAfterAd()
    },
  }
}
