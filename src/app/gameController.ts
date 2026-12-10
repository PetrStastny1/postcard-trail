import type { Catalog } from '../content/types.ts'
import type { Feedback } from '../game/feedback/index.ts'
import { earnedPieces, type EarnedPiece, type GameSummary } from '../game/logic/collection.ts'
import type { GameState } from '../game/logic/game.ts'
import { reduceRun, visibleChoiceIds, type QuestionHelp, type RunAction } from '../game/logic/run.ts'
import type { PlayerSave } from '../game/storage/playerSave.ts'
import type { CoinEarnReason, CoinSpendReason, GameMode, LifelineKind, PlatformAdapter, RewardedAdOutcome, RewardPlacement } from '../platform/types.ts'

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
  /** The result of a video given up earlier arrived, perhaps after this game ended: the portal takes gameplay signals again. */
  portalFreed(): void
}

/** The measurement mode of a game: its level, or `daily`. */
export function gameMode(game: GameState): GameMode {
  return game.kind === 'daily' ? 'daily' : game.level
}

/** The spot a rewarded video is offered for, and what the coins of the same help are counted as. */
const helpPlacements: Record<LifelineKind, RewardPlacement> = { fiftyFifty: 'help_fifty', extraTime: 'help_time', skipVideo: 'skip' }
const helpSpendReasons: Record<LifelineKind, CoinSpendReason> = { fiftyFifty: 'help_fifty', extraTime: 'help_time', skipVideo: 'skip' }

/** What the help window needs to hear about the spot of its attempt. */
export interface VideoSpotListener {
  /** The spot started playing. */
  started(): void
  /**
   * The first result of the running attempt, told once the game has applied it (a completed spot's help or skip) and
   * before anything else happens, so the window shows the outcome and closes before the resumed question takes focus.
   */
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
  const pendingAttemptId = () => game.skipAttemptId ?? game.helpAttempt?.attemptId ?? null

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
    // A paid help is used again after the first one of the game, so it is read from the question's helps, not from the
    // lifelines the game has used at all. Skipping has no help of its own on the question.
    const usedHelps: LifelineKind[] = [
      ...(after.round === before.round ? after.questionHelp.slice(before.questionHelp.length) : []),
      ...after.usedLifelines.slice(before.usedLifelines.length).filter((lifeline) => lifeline === 'skipVideo'),
    ]
    for (const lifeline of usedHelps) adapter.track({ name: 'lifeline_used', lifeline, mode: gameMode(after) })
    const spentCoins = after.coinsSpent - before.coinsSpent
    if (spentCoins > 0 && usedHelps.length === 1) {
      adapter.track({ name: 'coins_spent', amount: spentCoins, reason: helpSpendReasons[usedHelps[0]] })
      feedback.play('coin')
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
    const { answers, stars, pieces, unlock } = summary.coins
    const earned: [CoinEarnReason, number][] = [['answer', answers], ['star', stars], ['collection', pieces], ['level_unlock', unlock]]
    for (const [reason, amount] of earned) if (amount > 0) adapter.track({ name: 'coins_earned', amount, reason })
    listener.finished({ game: game, summary })
  }

  function loseOwnership(): void {
    stopped = true
    // The attempt is abandoned with the tab, so the sound muted for its spot comes back.
    if (pendingAttemptId() !== null) feedback.restoreAfterAd()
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

  /** The portal may take signals again after a spot: it hears of a question that runs by now. */
  function signalGameplay(): void {
    if (!stopped && running()) adapter.gameplayStart()
  }

  function requestVideo(help: LifelineKind, action: RunAction, attemptId: string, spot: VideoSpotListener): boolean {
    if (stopped) return false
    dispatch(action)
    if (stopped || pendingAttemptId() !== attemptId) return false
    const placement = helpPlacements[help]
    const current = () => !stopped && pendingAttemptId() === attemptId
    let answered = false
    adapter.requestRewardedAd({
      attemptId,
      placement,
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
          // The adapter drops gameplayStart until the portal has the result, so a question that runs by then, of this
          // game or of a later one, starts gameplay again.
          if (first) listener.portalFreed()
          return
        }
        feedback.restoreAfterAd()
        adapter.track({ name: 'rewarded_ad_outcome', placement, outcome: result.outcome })
        // The reward is applied before the window closes: closing it resumes the question and gives the attempt up. A
        // video moves no coins, so it plays no coin cue (FEEL.md, BRIEF §11).
        dispatch({ type: 'adResult', result })
        spot.finished(result.outcome)
      },
    })
    return true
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

    pause,
    resume,
    signalGameplay,

    next(): void {
      dispatch({ type: 'next', round: game.round })
    },

    /** The balance of the save, which the help window shows and the payment is checked against. */
    balance(): number {
      return storage.loadRewards().balance
    },

    /** A free help (the first 50:50 or +10 s of the game) on the running question; a paid one goes through the help window. */
    useFiftyFifty(): void {
      if (running()) dispatch({ type: 'useFiftyFifty', round: game.round, elapsedMs: takeElapsed() })
    },

    useExtraTime(): void {
      if (running()) dispatch({ type: 'useExtraTime', round: game.round, elapsedMs: takeElapsed() })
    },

    /**
     * Pays the help in the open help window with the balance read from the save just now, so another tab's payment
     * counts. The question stays paused; the window resumes it. Returns false when the help was not applied.
     */
    payHelp(help: QuestionHelp): boolean {
      if (stopped) return false
      const before = game
      const payment = { method: 'coins', balance: storage.loadRewards().balance } as const
      const elapsedMs = running() ? takeElapsed() : 0
      dispatch(help === 'fiftyFifty' ? { type: 'useFiftyFifty', round: game.round, elapsedMs, payment } : { type: 'useExtraTime', round: game.round, elapsedMs, payment })
      return !stopped && game.coinsSpent > before.coinsSpent
    },

    /** Skips the paused question for coins; false when the skip is not available or the balance does not cover it. */
    skipWithCoins(): boolean {
      if (stopped) return false
      const before = game
      dispatch({ type: 'skipWithCoins', round: game.round, balance: storage.loadRewards().balance })
      return !stopped && game.results.length > before.results.length
    },

    /** The video button of a help window was shown (only when the portal offers rewarded videos). */
    videoOffered(help: LifelineKind): void {
      adapter.track({ name: 'rewarded_ad_offered', placement: helpPlacements[help] })
    },

    /**
     * Skip for a video: records a new attempt and asks the adapter for its spot. Only the first result of the attempt
     * that is still running counts; a late, repeated or foreign one changes nothing. While the spot runs the adapter owns
     * the gameplay signals, so the game sends none. Returns false when the lifeline is not available now.
     */
    requestSkip(attemptId: string, spot: VideoSpotListener): boolean {
      return requestVideo('skipVideo', { type: 'requestSkip', round: game.round, attemptId }, attemptId, spot)
    },

    /** 50:50 or +10 s for a video, asked in the help window; the question stays paused until the window resumes it. */
    requestHelp(help: QuestionHelp, attemptId: string, spot: VideoSpotListener): boolean {
      return requestVideo(help, { type: 'requestHelp', round: game.round, help, attemptId }, attemptId, spot)
    },

    /** A spot that never answers: the attempt is given up and the question runs again from its paused time. */
    abandonVideo(): void {
      if (stopped || pendingAttemptId() === null) return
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
      if (pendingAttemptId() === null) adapter.gameplayStop()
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
