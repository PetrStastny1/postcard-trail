import { helpOfferWindow, helpTitleId, helpUnavailableWindow, helpWaitWindow, setWalletAmount } from '../game/render/helpDialogs.ts'
import { helpPrices } from '../game/logic/rewards.ts'
import { openDialog, topDialog, type OpenDialog } from '../ui/dialog.ts'
import type { LifelineKind } from '../platform/types.ts'
import type { GameController } from './gameController.ts'

/** A spot without a result for this long offers the way back to the question (decision in LOG.md, confirmed by Petr). */
export const hungSpotMs = 90_000

/** The wallet counts down to the new balance in this many steps, then the window waits a moment and closes (FEEL § Odměny). */
const countSteps = 10
const countStepMs = 40
const closeDelayMs = 200

type HelpStep = { name: 'offer' } | { name: 'wait'; hung: boolean } | { name: 'unavailable' } | { name: 'settling' }

export interface HelpOptions {
  controller: GameController
  help: LifelineKind
  /**
   * The portal shows rewarded videos (`rewardedAdsOffered()`); without them the window offers only the coins. It may stop
   * during the session, also by the result of a spot, so it is read each time the offer is drawn.
   */
  videoOffered(): boolean
  reducedMotion: boolean
  /** A new ID for each attempt. */
  createAttemptId(): string
  /** `data-focus-id` of the control the window was opened from; the focus returns there. */
  returnFocusId: string
  /** × and Escape: this window is already closed. 50:50 and +10 s resume the question, the skip opens the pause again. */
  backToGame(): void
  /**
   * The browser closed the window while a video was awaited (a repeated Back gesture of a phone): the spot may still
   * play, so the attempt is given up and the question waits in the pause instead of running under it.
   */
  closedUnderSpot(): void
  /** The window closed for any reason, before `backToGame`, `closedUnderSpot` or `helped`. */
  closed(): void
  /** The help was used (paid or by video) or the question skipped: this window is already closed. */
  helped(): void
}

export interface HelpWindow {
  /** Draws the window again in the current language. */
  redraw(): void
  /** Closes the window without any follow-up, e.g. when the game screen is left. */
  close(): void
}

/**
 * The window of a help that costs: 50:50, +10 s or the skip. It offers coins on the main button and, where the portal
 * has ads, a video below it. While a video is requested the window shows only the loading chip and takes no input; a
 * cancelled or unavailable video costs nothing and ends in a window that leads back to the offer. The question stays
 * paused throughout; only leaving the window or a used help resumes it.
 */
export function openHelp({ controller, help, videoOffered, reducedMotion, createAttemptId, returnFocusId, backToGame, closedUnderSpot, closed, helped }: HelpOptions): HelpWindow {
  const listeners = new AbortController()
  let step: HelpStep = { name: 'offer' }
  let hungTimer: ReturnType<typeof setTimeout> | undefined
  let countTimer: ReturnType<typeof setInterval> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  let dialog: OpenDialog | null = null
  let finished = false

  const price = helpPrices[help]

  function content(): HTMLElement[] {
    if (step.name === 'wait') return helpWaitWindow({ hung: step.hung, onBack: giveUp })
    if (step.name === 'unavailable') return helpUnavailableWindow({ onBack: () => show({ name: 'offer' }, 'help-pay') })
    return helpOfferWindow({
      help,
      balance: balance,
      price,
      onVideo: videoOffered() ? watchVideo : null,
      onPay: pay,
      onClose: leave,
    })
  }

  let balance = controller.balance()

  function show(next: HelpStep, focusId: string): void {
    step = next
    if (next.name === 'offer') balance = controller.balance()
    dialog?.replaceContent(content())
    const sheet = topDialog()
    sheet?.classList.toggle('is-waiting', next.name === 'wait')
    const target = sheet?.querySelector<HTMLElement>(`[data-focus-id="${focusId}"]`)
    // A disabled pay button cannot take the focus; the window's × is the first control left.
    ;(target && !(target instanceof HTMLButtonElement && target.disabled) ? target : sheet?.querySelector<HTMLElement>('[data-focus-id="window-close"]'))?.focus()
  }

  function leave(): void {
    close()
    backToGame()
  }

  function giveUp(): void {
    close()
    controller.abandonVideo()
  }

  function pay(): void {
    if (step.name !== 'offer') return
    if (help === 'skipVideo') {
      if (controller.skipWithCoins()) return finish()
      return show({ name: 'offer' }, 'help-pay')
    }
    const before = balance
    if (!controller.payHelp(help)) return show({ name: 'offer' }, 'help-pay')
    countDown(before, controller.balance())
  }

  function countDown(from: number, to: number): void {
    step = { name: 'settling' }
    const sheet = topDialog()
    if (reducedMotion || sheet === null) return finish()
    let done = 0
    countTimer = setInterval(() => {
      done += 1
      setWalletAmount(sheet, Math.round(from + ((to - from) * done) / countSteps))
      if (done < countSteps) return
      clearInterval(countTimer)
      closeTimer = setTimeout(finish, closeDelayMs)
    }, countStepMs)
  }

  function finish(): void {
    finished = true
    close()
    helped()
  }

  function watchVideo(): void {
    show({ name: 'wait', hung: false }, 'help-wait')
    const spot = {
      // The limit counts from the start of the spot; until then from the request.
      started: waitForSpot,
      finished(outcome: 'completed' | 'cancelled' | 'unavailable') {
        clearTimeout(hungTimer)
        if (outcome === 'completed') return finish()
        show({ name: 'unavailable' }, 'help-back')
      },
    }
    const attemptId = createAttemptId()
    const requested = help === 'skipVideo' ? controller.requestSkip(attemptId, spot) : controller.requestHelp(help, attemptId, spot)
    if (requested) waitForSpot()
    else show({ name: 'offer' }, 'help-pay')
  }

  function waitForSpot(): void {
    clearTimeout(hungTimer)
    hungTimer = setTimeout(() => show({ name: 'wait', hung: true }, 'help-back'), hungSpotMs)
  }

  function close(): void {
    clearTimeout(hungTimer)
    clearTimeout(closeTimer)
    clearInterval(countTimer)
    listeners.abort()
    const closing = dialog
    if (!closing) return
    dialog = null
    closing.close()
    closed()
  }

  // Until the spot has a result nothing on the keyboard acts: Escape would close the window and Tab has nowhere to go.
  // A hung spot keeps Escape blocked too, so the only way out gives the attempt up.
  window.addEventListener(
    'keydown',
    (event) => {
      if (step.name !== 'wait') return
      if (event.key === 'Escape' || (event.key === 'Tab' && !step.hung)) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    },
    { capture: true, signal: listeners.signal },
  )

  if (videoOffered()) controller.videoOffered(help)
  const opened: OpenDialog = openDialog({
    labelledBy: helpTitleId,
    content: content(),
    returnFocusId,
    className: 'help-window game-window',
    holdsOpen: () => step.name === 'wait',
    onClosed: () => {
      // The window hands focus back to its opener, but a skipped question has its result with Next by then and a used
      // help has disabled its button. Next is pinned in view, and scrolling to it would carry the stage past the result
      // to where the pinned row would stand in the flow.
      if (finished && help === 'skipVideo') document.querySelector<HTMLElement>('[data-focus-id="play-next"]')?.focus({ preventScroll: true })
      else if (finished) document.querySelector<HTMLElement>('#question')?.focus()
      if (dialog !== opened) return
      // Escape: the window closed itself, which acts like ×.
      if (step.name !== 'wait') return leave()
      close()
      closedUnderSpot()
    },
  })
  dialog = opened

  return {
    redraw() {
      dialog?.replaceContent(content())
    },
    close,
  }
}
