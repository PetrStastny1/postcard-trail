import { helpTitleId } from '../game/render/helpDialogs.ts'
import type { MessageKey } from '../i18n/index.ts'
import { openDialog, topDialog, type OpenDialog } from '../ui/dialog.ts'
import { videoUnavailableWindow, videoWaitWindow } from '../ui/videoWindows.ts'
import { hungSpotMs } from './help.ts'

export interface VideoWaitOptions<Result extends { status: string }> {
  /** `data-focus-id` of the button the video was asked from. */
  returnFocusId: string
  /** What the window of a video that was not played says the screen below still offers. */
  unavailableText: MessageKey
  /** Starts the attempt; its `started` and `finished` are the ones given. */
  request(handlers: { started(): void; finished(result: Result | { status: 'unavailable' }): void; late(): void }): { giveUp(): void }
  /** The video was played: the window is closed already. */
  done(result: Exclude<Result, { status: 'unavailable' }>): void
  /** The window of a video that was not played closed; the portal may offer no more of them, so the offer is drawn again. */
  notPlayed(): void
}

export interface VideoWait {
  /** A video is being waited for, so nothing else may start under it. */
  readonly active: boolean
  play<Result extends { status: string }>(options: VideoWaitOptions<Result>): void
}

/**
 * The wait for a rewarded video over a blocked screen: input does nothing until the spot has its result, and only a
 * spot that never answers gets the quiet way back (as in the help window). A video that was not played ends in the
 * window "Video unavailable" and the offer stays. While a route loads there is no video, so a game never starts under
 * the spot. `late` hears the result of an attempt the player gave up, which frees the portal's gameplay signals.
 */
export function createVideoWait(root: HTMLElement, late: () => void): VideoWait {
  let active = false
  return {
    get active() {
      return active
    },
    play<Result extends { status: string }>({ returnFocusId, unavailableText, request, done, notPlayed }: VideoWaitOptions<Result>): void {
      if (active || root.hasAttribute('aria-busy')) return
      active = true
      const keys = new AbortController()
      let hungTimer: ReturnType<typeof setTimeout> | undefined
      let dialog: OpenDialog | null = null
      let attempt: { giveUp(): void } | null = null
      let hung = false

      const closeWindow = (): void => {
        const closing = dialog
        dialog = null
        closing?.close()
      }
      const giveUp = (): void => {
        clearTimeout(hungTimer)
        keys.abort()
        active = false
        attempt?.giveUp()
        closeWindow()
      }
      const waitForSpot = (): void => {
        clearTimeout(hungTimer)
        hungTimer = setTimeout(() => {
          hung = true
          dialog?.replaceContent(videoWaitWindow({ hung: true, onBack: giveUp }))
          topDialog()?.querySelector<HTMLElement>('[data-focus-id="help-back"]')?.focus()
        }, hungSpotMs)
      }
      const finished = (result: Result | { status: 'unavailable' }): void => {
        clearTimeout(hungTimer)
        keys.abort()
        active = false
        if (result.status === 'unavailable') {
          dialog?.replaceContent(videoUnavailableWindow({ text: unavailableText, onBack: () => dialog?.close() }))
          const sheet = topDialog()
          sheet?.classList.remove('is-waiting')
          sheet?.querySelector<HTMLElement>('[data-focus-id="help-back"]')?.focus()
          return
        }
        closeWindow()
        done(result as Exclude<Result, { status: 'unavailable' }>)
      }

      // Until the spot has a result nothing on the keyboard acts: Escape would close the window and Tab has nowhere to go.
      // A hung spot keeps Escape blocked too, so the only way out gives the attempt up.
      window.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'Escape' && (event.key !== 'Tab' || hung)) return
          event.preventDefault()
          event.stopImmediatePropagation()
        },
        { capture: true, signal: keys.signal },
      )
      dialog = openDialog({
        labelledBy: helpTitleId,
        content: videoWaitWindow({ hung: false, onBack: giveUp }),
        returnFocusId,
        className: 'help-window game-window is-waiting',
        holdsOpen: () => active,
        onClosed: () => {
          // Left after a video that was not played, or closed by the browser itself (a repeated Back gesture of a phone
          // may close even a held window), which gives the attempt up like "Back".
          if (dialog === null) return
          dialog = null
          giveUp()
          notPlayed()
        },
      })
      attempt = request({ started: waitForSpot, finished, late })
      if (active) waitForSpot()
    },
  }
}
