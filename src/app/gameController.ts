import type { Catalog } from '../content/types.ts'
import type { Feedback } from '../game/feedback/index.ts'
import { earnedPieces, type EarnedPiece, type GameSummary } from '../game/logic/collection.ts'
import type { GameState } from '../game/logic/game.ts'
import { canUseSkip, reduceRun, visibleChoiceIds, type RunAction } from '../game/logic/run.ts'
import type { PlayerSave } from '../game/storage/playerSave.ts'
import type { GameMode, PlatformAdapter, RewardedAdOutcome } from '../platform/types.ts'

/** A finished game with the summary its completion saved. */
export interface GameCompletion {
  game: GameState
  summary: GameSummary
}

export interface GameListener {
  /** The game changed and its checkpoint is saved. */
  changed(game: GameState): void
  /** The game is completed and its rewards are saved. */
  finished(completion: GameCompletion): void
  /** Another tab took the game over; this tab writes nothing more. */
  ownerLost(): void
}

/** The measurement mode of a game: its level, or `daily`. */
export function gameMode(game: GameState): GameMode {
  return game.kind === 'daily' ? 'daily' : game.level
}

/** What the skip window needs to hear about the spot of its attempt. */
export interface SkipSpotListener {
  /** The spot started playing. */
  started(): void
  /** The first result of the running attempt, told before the game changes, so the window is gone when a result takes focus. */
  finished(outcome: RewardedAdOutcome): void
}

export interface GameControllerOptions {
  game: GameState
  storage: PlayerSave
  adapter: PlatformAdapter
  feedback: Feedback
  catalog: Catalog
  /** Monotonic milliseconds, `performance.now()` in the browser. */
  now(): number
  listener: GameListener
}

/**
 * Drives one game without the DOM: measures the time between counted actions, saves a checkpoint after every change
 * (which counts every shown result into the progress), tracks the events, plays the cues and sends the gameplay
 * signals. Once stopped (left, finished or taken over by another tab) it ignores everything.
 */
export function createGameController({ game: initialGame, storage, adapter, feedback, catalog, now, listener }: GameControllerOptions) {
  let game = initialGame
  let countedAt = now()
  let stopped = false
  let pausedByZoom = false

  const running = () => game.phase === 'question' && !game.paused

  /** Time since the last counted action; the action that takes it becomes the new start. */
  function takeElapsed(): number {
    const at = now()
    const elapsedMs = at - countedAt
    countedAt = at
    return elapsedMs
  }

  function dispatch(action: RunAction): void {
    if (stopped) return
    const before = game
    const after = reduceRun(before, action)
    if (after === before) return
    game = after
    const resolved = after.results.length > before.results.length
    const piecesBefore = resolved ? earnedPieces(storage.loadProgress(), catalog) : []
    // A tab that lost the game reports and plays nothing for it. The summary phase is saved too, so rewards that fail to
    // reach the store are completed from it after a reload instead of offering the last result again.
    if (storage.saveGameCheckpoint(after) === 'notOwner') return loseOwnership()
    trackChange(before, after)
    // A piece is earned with the result that completes it, so its event goes out then, not with the summary.
    if (resolved) trackNewPieces(piecesBefore, earnedPieces(storage.loadProgress(), catalog))
    if (after.phase === 'summary') return finish()
    const wasRunning = before.phase === 'question' && !before.paused
    if (!wasRunning && running()) adapter.gameplayStart()
    if (!before.paused && after.paused) adapter.gameplayStop()
    listener.changed(after)
  }

  function trackChange(before: GameState, after: GameState): void {
    if (after.results.length > before.results.length) {
      const result = after.results[after.results.length - 1]
      const question = after.stops[after.results.length - 1]
      adapter.track({ name: 'question_resolved', cityId: question.cityId, index: after.results.length, mode: gameMode(after), outcome: result.outcome })
      if (result.outcome === 'correct') feedback.play('correct')
      else if (result.outcome !== 'skipped') feedback.play('wrong')
    }
    for (const lifeline of after.usedLifelines.slice(before.usedLifelines.length)) {
      adapter.track({ name: 'lifeline_used', lifeline, mode: gameMode(after) })
    }
  }

  function trackNewPieces(before: EarnedPiece[], after: EarnedPiece[]): void {
    const isNew = ({ cityId, piece }: EarnedPiece) => !before.some((earned) => earned.cityId === cityId && earned.piece === piece)
    const fresh = after.filter(isNew)
    for (const { cityId, piece } of fresh) {
      if (piece === 'postcard') adapter.track({ name: 'postcard_unlocked', cityId })
      else adapter.track({ name: 'stamp_earned', cityId, stamp: piece })
    }
    if (fresh.length > 0) feedback.play('postcard')
  }

  function finish(): void {
    stopped = true
    adapter.gameplayStop()
    const completion = storage.completeGame(game)
    if (completion.status === 'notOwner') return listener.ownerLost()
    const { summary } = completion
    // The daily challenge never adds stars, so its game reports none.
    adapter.track({ name: 'game_completed', mode: gameMode(game), correct: game.correct, stars: summary.stars ?? 0 })
    if (game.daily !== null) adapter.track({ name: 'daily_completed', utcDate: game.daily.utcDate, correct: game.correct })
    if (summary.newlyUnlockedLevel === 'hard' || summary.newlyUnlockedLevel === 'expert') {
      adapter.track({ name: 'level_unlocked', level: summary.newlyUnlockedLevel })
    }
    listener.finished({ game: game, summary })
  }

  function loseOwnership(): void {
    stopped = true
    // The attempt is abandoned with the tab, so the sound muted for its spot comes back.
    if (game.skipAttemptId !== null) feedback.restoreAfterAd()
    adapter.gameplayStop()
    listener.ownerLost()
  }

  function pause(): void {
    if (game.paused) return
    dispatch({ type: 'pause', round: game.round, elapsedMs: takeElapsed() })
  }

  function resume(): void {
    // The countdown restarts now, so the time spent paused is never counted.
    countedAt = now()
    dispatch({ type: 'resume', round: game.round })
  }

  return {
    get game() {
      return game
    },

    get stopped() {
      return stopped
    },

    /** Time left as the player sees it, including the part not yet counted by an action. */
    remainingMs(): number {
      if (stopped || !running() || game.untimed) return game.remainingMs
      return Math.max(0, game.remainingMs - (now() - countedAt))
    },

    /** The scene is decoded, the choices are drawn and the page is visible: the countdown starts. */
    sceneReady(): void {
      if (game.phase !== 'loading') return
      countedAt = now()
      dispatch({ type: 'sceneReady', round: game.round })
    },

    tick(): void {
      if (running()) dispatch({ type: 'tick', round: game.round, elapsedMs: takeElapsed() })
    },

    choose(choiceId: string): void {
      if (stopped || !running() || !visibleChoiceIds(game).includes(choiceId)) return
      feedback.play('choice')
      dispatch({ type: 'choose', round: game.round, choiceId, elapsedMs: takeElapsed() })
    },

    useFiftyFifty(): void {
      if (running()) dispatch({ type: 'useFiftyFifty', round: game.round, elapsedMs: takeElapsed() })
    },

    useExtraTime(): void {
      if (running()) dispatch({ type: 'useExtraTime', round: game.round, elapsedMs: takeElapsed() })
    },

    pause,
    resume,

    next(): void {
      dispatch({ type: 'next', round: game.round })
    },

    /**
     * Skip for a video: records a new attempt and asks the adapter for its spot. Only the first result of the attempt
     * that is still running counts; a late, repeated or foreign one changes nothing. While the spot runs the adapter owns
     * the gameplay signals, so the game sends none. Returns false when the lifeline is not available now.
     */
    requestSkip(attemptId: string, spot: SkipSpotListener): boolean {
      if (stopped || !canUseSkip(game) || game.skipAttemptId !== null) return false
      dispatch({ type: 'requestSkip', round: game.round, attemptId })
      if (stopped || game.skipAttemptId !== attemptId) return false
      const current = () => !stopped && game.skipAttemptId === attemptId
      let answered = false
      adapter.requestRewardedAd({
        attemptId,
        placement: 'skip',
        onStart() {
          if (!current()) return
          feedback.muteForAd()
          spot.started()
        },
        onResult(result) {
          if (result.attemptId !== attemptId) return
          const first = !answered
          answered = true
          if (!current()) {
            // The adapter drops gameplayStart until the portal has the result, so a question resumed from a hung spot
            // starts gameplay again once it arrives.
            if (first && !stopped && running()) adapter.gameplayStart()
            return
          }
          feedback.restoreAfterAd()
          adapter.track({ name: 'rewarded_ad_outcome', placement: 'skip', outcome: result.outcome })
          spot.finished(result.outcome)
          dispatch({ type: 'adResult', result })
        },
      })
      return true
    },

    /** A spot that never answers: the attempt is given up and the question runs again from its paused time. */
    abandonSkip(): void {
      if (stopped || game.skipAttemptId === null) return
      feedback.restoreAfterAd()
      resume()
    },

    /** The enlarged scene covers the choices, so a running question waits for it to close. */
    zoomOpened(): void {
      if (stopped) return
      if (!running()) return adapter.gameplayStop()
      pausedByZoom = true
      pause()
    },

    /** `resumeQuestion` is false when the zoom closes because the page was hidden; the pause then waits for "Continue". */
    zoomClosed(resumeQuestion: boolean): void {
      if (!pausedByZoom) return
      pausedByZoom = false
      if (resumeQuestion) resume()
    },

    /** The page was hidden: a question that is loading or running pauses, the checkpoint is saved and play stops. */
    pageHidden(): void {
      if (stopped) return
      if (!game.paused && (game.phase === 'loading' || game.phase === 'question')) return pause()
      if (storage.saveGameCheckpoint(game) === 'notOwner') return loseOwnership()
      // During a spot the adapter has stopped play itself and owns the signals.
      if (game.skipAttemptId === null) adapter.gameplayStop()
    },

    /** × or Home: saves the game paused where it is and leaves the game screen. */
    leave(): void {
      if (stopped) return
      if (!game.paused && game.phase !== 'feedback') pause()
      else adapter.gameplayStop()
      if (stopped) return
      stopped = true
      if (storage.saveGameCheckpoint(game) === 'notOwner') return
      adapter.track({ name: 'game_left', mode: gameMode(game), index: game.stopIndex + 1, reason: 'paused' })
    },

    /** `false` from the `storage` event or from `isActiveGameOwner()` stops this tab for good. */
    ownershipChecked(owns: boolean): void {
      if (!owns && !stopped) loseOwnership()
    },
  }
}

export type GameController = ReturnType<typeof createGameController>
