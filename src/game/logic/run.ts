import type { LifelineKind, RewardedAdResult } from '../../platform/types.ts'
import { helpPrices } from './rewards.ts'

export type RunPhase = 'loading' | 'question' | 'feedback' | 'summary'

export type StopOutcome = 'correct' | 'wrong' | 'timeout' | 'skipped'

/** What the reducer needs of a question; level games and the daily challenge add their own fields. */
export interface PlayStop {
  stopId: string
  timeLimitMs: number
  /** Displayed order. */
  choiceIds: string[]
  correctChoiceId: string
}

export interface StopResult {
  stopId: string
  outcome: StopOutcome
  chosenChoiceId: string | null
}

export interface DailyRunInfo {
  utcDate: string
  catalogEffectiveUtcDate: string
}

/** The helps that apply to one question; each is available once per question. Skipping is once per game. */
export type QuestionHelp = 'fiftyFifty' | 'extraTime'

/** A rewarded video the player was asked to watch for a help; its result is matched to `attemptId`. */
export interface HelpAttempt {
  attemptId: string
  help: QuestionHelp
}

/** Paying with coins; `balance` is the player's balance, which the logic cannot read itself. A video is paid by `requestHelp`. */
export interface CoinPayment {
  method: 'coins'
  balance: number
}

export type HelpOffer = { status: 'unavailable' } | { status: 'free' } | { status: 'paid'; price: number; missingCoins: number }

/** The state `reduceRun` plays; the `GameState` of a level game or the daily challenge extends it. */
export interface PlayState {
  untimed: boolean
  stops: PlayStop[]
  stopIndex: number
  round: number
  phase: RunPhase
  remainingMs: number
  paused: boolean
  hiddenChoiceIds: string[]
  usedLifelines: LifelineKind[]
  skipAttemptId: string | null
  /** Helps used on the current question, so a help can be used once per question. */
  questionHelp: QuestionHelp[]
  /** Coins paid for helps in this game; the save counts them once, so a reload neither refunds nor charges again. */
  coinsSpent: number
  helpAttempt: HelpAttempt | null
  results: StopResult[]
  correct: number
  streak: number
  bestStreak: number
}

/** The route-era state: the same, without the fields of paid helps. Only the migration still reads it. */
export type LegacyPlayState = Omit<PlayState, 'questionHelp' | 'coinsSpent' | 'helpAttempt'>

export type RunAction =
  | { type: 'sceneReady'; round: number }
  | { type: 'tick'; round: number; elapsedMs: number }
  | { type: 'choose'; round: number; choiceId: string; elapsedMs: number }
  | { type: 'useFiftyFifty'; round: number; elapsedMs: number; payment?: CoinPayment }
  | { type: 'useExtraTime'; round: number; elapsedMs: number; payment?: CoinPayment }
  | { type: 'pause'; round: number; elapsedMs: number }
  | { type: 'resume'; round: number }
  | { type: 'requestSkip'; round: number; attemptId: string }
  | { type: 'skipWithCoins'; round: number; balance: number }
  | { type: 'requestHelp'; round: number; help: QuestionHelp; attemptId: string }
  | { type: 'adResult'; result: RewardedAdResult }
  | { type: 'next'; round: number }

const extraTimeMs = 10_000

/** Skip for a video is offered from the third stop of a game, in a level game and in the daily challenge alike. */
const firstSkippableStopIndex = 2

/** The first question loading, no lifelines, results or streak yet. */
export function initialPlayState<Stop extends PlayStop>(stops: Stop[], untimed: boolean): PlayState & { stops: Stop[] } {
  return {
    untimed,
    stops,
    stopIndex: 0,
    round: 1,
    phase: 'loading',
    remainingMs: stops[0].timeLimitMs,
    paused: false,
    hiddenChoiceIds: [],
    usedLifelines: [],
    skipAttemptId: null,
    questionHelp: [],
    coinsSpent: 0,
    helpAttempt: null,
    results: [],
    correct: 0,
    streak: 0,
    bestStreak: 0,
  }
}

export function reduceRun<State extends PlayState>(run: State, action: RunAction): State {
  // An empty ID would not survive the save, and `null` already means no attempt.
  if ((action.type === 'requestSkip' || action.type === 'requestHelp') && action.attemptId === '') throw new Error('An ad attempt ID must not be empty.')
  if (run.phase === 'summary') return run
  if (action.type === 'adResult') return applyAdResult(run, action.result)
  if (action.round !== run.round) return run

  switch (action.type) {
    case 'sceneReady':
      return run.phase === 'loading' ? { ...run, phase: 'question' } : run

    case 'tick':
      return isRunning(run) ? elapse(run, action.elapsedMs) : run

    case 'choose': {
      if (!isRunning(run)) return run
      const elapsed = elapse(run, action.elapsedMs)
      if (elapsed.phase !== 'question' || !visibleChoiceIds(elapsed).includes(action.choiceId)) return elapsed
      const outcome = action.choiceId === currentStop(elapsed).correctChoiceId ? 'correct' : 'wrong'
      return resolveStop(elapsed, outcome, action.choiceId)
    }

    case 'useFiftyFifty':
      return useHelp(run, 'fiftyFifty', action.elapsedMs, action.payment)

    case 'useExtraTime':
      return useHelp(run, 'extraTime', action.elapsedMs, action.payment)

    case 'pause': {
      if (run.paused) return run
      if (!isRunning(run)) return { ...run, paused: true }
      // A pause that reaches the deadline still pauses the feedback, so a hidden page waits for resume.
      return { ...elapse(run, action.elapsedMs), paused: true }
    }

    case 'resume':
      // Leaving the pause abandons a pending ad attempt, so a late result cannot skip a running question.
      return run.paused ? { ...run, paused: false, skipAttemptId: null, helpAttempt: null } : run

    case 'requestSkip':
      return canUseSkip(run) && !hasPendingAttempt(run) ? { ...run, skipAttemptId: action.attemptId } : run

    case 'skipWithCoins': {
      if (!canUseSkip(run) || hasPendingAttempt(run) || action.balance < helpPrices.skipVideo) return run
      return resolveStop(
        {
          ...run,
          paused: false,
          usedLifelines: [...run.usedLifelines, 'skipVideo'],
          coinsSpent: run.coinsSpent + helpPrices.skipVideo,
        },
        'skipped',
        null,
      )
    }

    case 'requestHelp': {
      if (!run.paused || hasPendingAttempt(run) || helpAvailability(run, action.help) !== 'paid') return run
      return { ...run, helpAttempt: { attemptId: action.attemptId, help: action.help } }
    }

    case 'next': {
      if (run.phase !== 'feedback' || run.paused) return run
      const nextStopIndex = run.stopIndex + 1
      if (nextStopIndex === run.stops.length) return { ...run, phase: 'summary' }
      return {
        ...run,
        stopIndex: nextStopIndex,
        round: run.round + 1,
        phase: 'loading',
        remainingMs: run.stops[nextStopIndex].timeLimitMs,
        hiddenChoiceIds: [],
        questionHelp: [],
      }
    }
  }
}

/** A saved run always comes back paused; an ad interrupted by the reload counts as not completed; paid helps stay paid. */
export function restoreRun<State extends PlayState>(run: State): State {
  return { ...run, paused: run.phase !== 'summary', skipAttemptId: null, helpAttempt: null }
}

export function currentStop<State extends PlayState>(run: State): State['stops'][number] {
  return run.stops[run.stopIndex]
}

export function visibleChoiceIds(run: PlayState): string[] {
  return currentStop(run).choiceIds.filter((choiceId) => !run.hiddenChoiceIds.includes(choiceId))
}

export function canUseSkip(run: PlayState): boolean {
  return (
    run.phase === 'question' &&
    run.paused &&
    run.stopIndex >= firstSkippableStopIndex &&
    !run.usedLifelines.includes('skipVideo')
  )
}

/**
 * What the player can do with a help now. Skipping is paid only and needs the pause; 50:50 and +10 s are free the
 * first time in a game and paid after that, once per question. Offers do not know whether the portal shows ads.
 */
export function helpOffer(run: PlayState, help: LifelineKind, balance: number): HelpOffer {
  if (help === 'skipVideo') return canUseSkip(run) ? paidOffer(help, balance) : { status: 'unavailable' }
  if (run.phase !== 'question') return { status: 'unavailable' }
  const availability = helpAvailability(run, help)
  if (availability === 'free') return { status: 'free' }
  return availability === 'paid' ? paidOffer(help, balance) : { status: 'unavailable' }
}

function paidOffer(help: LifelineKind, balance: number): HelpOffer {
  const price = helpPrices[help]
  return { status: 'paid', price, missingCoins: Math.max(0, price - balance) }
}

function helpAvailability(run: PlayState, help: QuestionHelp): 'free' | 'paid' | null {
  if (help === 'extraTime' && run.untimed) return null
  if (run.questionHelp.includes(help)) return null
  return run.usedLifelines.includes(help) ? 'paid' : 'free'
}

function hasPendingAttempt(run: PlayState): boolean {
  return run.skipAttemptId !== null || run.helpAttempt !== null
}

/**
 * A free help needs a running question. A paid one also works in the pause, where the help window holds the time, but
 * only with coins that cover the price; whatever is not allowed leaves the state as it is (after counting the time).
 */
function useHelp<State extends PlayState>(run: State, help: QuestionHelp, elapsedMs: number, payment: CoinPayment | undefined): State {
  const running = isRunning(run)
  if (!running && (payment === undefined || run.phase !== 'question')) return run
  const elapsed = running ? elapse(run, elapsedMs) : run
  if (elapsed.phase !== 'question') return elapsed
  const availability = helpAvailability(elapsed, help)
  if (availability === null || (availability === 'free' && !running)) return elapsed
  if (availability === 'free') return applyHelp(elapsed, help, 0)
  if (payment === undefined || payment.balance < helpPrices[help]) return elapsed
  return applyHelp(elapsed, help, helpPrices[help])
}

function applyHelp<State extends PlayState>(run: State, help: QuestionHelp, price: number): State {
  const used = {
    ...run,
    usedLifelines: run.usedLifelines.includes(help) ? run.usedLifelines : [...run.usedLifelines, help],
    questionHelp: [...run.questionHelp, help],
    coinsSpent: run.coinsSpent + price,
  }
  if (help === 'extraTime') return { ...used, remainingMs: run.remainingMs + extraTimeMs }
  const stop = currentStop(run)
  const wrongChoiceIds = stop.choiceIds.filter((choiceId) => choiceId !== stop.correctChoiceId)
  return { ...used, hiddenChoiceIds: wrongChoiceIds.slice(1) }
}

function isRunning(run: PlayState): boolean {
  return run.phase === 'question' && !run.paused
}

/** Counts the time before the action itself; reaching zero ends the question before the action applies. */
function elapse<State extends PlayState>(run: State, elapsedMs: number): State {
  if (run.untimed) return run
  if (elapsedMs >= run.remainingMs) return resolveStop({ ...run, remainingMs: 0 }, 'timeout', null)
  return { ...run, remainingMs: run.remainingMs - elapsedMs }
}

function applyAdResult<State extends PlayState>(run: State, result: RewardedAdResult): State {
  const helpAttempt = run.helpAttempt
  if (helpAttempt !== null && result.attemptId === helpAttempt.attemptId) {
    const cleared = { ...run, helpAttempt: null }
    // The pause stays, as the window does until the player leaves it.
    return result.outcome === 'completed' && helpAvailability(cleared, helpAttempt.help) === 'paid'
      ? applyHelp(cleared, helpAttempt.help, 0)
      : cleared
  }
  if (run.skipAttemptId === null || result.attemptId !== run.skipAttemptId) return run
  if (result.outcome !== 'completed') return { ...run, skipAttemptId: null }
  return resolveStop(
    { ...run, paused: false, skipAttemptId: null, usedLifelines: [...run.usedLifelines, 'skipVideo'] },
    'skipped',
    null,
  )
}

function resolveStop<State extends PlayState>(run: State, outcome: StopOutcome, chosenChoiceId: string | null): State {
  const streak = outcome === 'correct' ? run.streak + 1 : outcome === 'skipped' ? run.streak : 0
  return {
    ...run,
    phase: 'feedback',
    results: [...run.results, { stopId: currentStop(run).stopId, outcome, chosenChoiceId }],
    correct: outcome === 'correct' ? run.correct + 1 : run.correct,
    streak,
    bestStreak: Math.max(run.bestStreak, streak),
  }
}
