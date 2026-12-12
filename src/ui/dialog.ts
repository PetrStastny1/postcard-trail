import { element } from './element.ts'

export interface DialogOptions {
  labelledBy: string
  content: HTMLElement[]
  /** `data-focus-id` of the opener. Looked up on close, so it still works after the opener was re-rendered. */
  returnFocusId: string
  /** Extra class next to `window`, e.g. for a window that fills the whole viewport. */
  className?: string
  /**
   * While it answers `true`, only `close()` closes the window: a close request of the browser (the Back gesture of a
   * phone, Escape) is refused, and a window the browser closes anyway (a repeated gesture) opens again.
   */
  holdsOpen?(): boolean
  onClosed(): void
}

export interface OpenDialog {
  replaceContent(content: HTMLElement[]): void
  close(): void
}

const focusableSelector = 'button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** The modal window on top. Dialogs are appended to the body in the order they open, so it is the last open one. */
export function topDialog(): HTMLDialogElement | null {
  return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? null
}

/** A modal window. Escape closes it like ×, Tab and Shift+Tab stay inside, focus returns to the opener. */
export function openDialog({ labelledBy, content, returnFocusId, className, holdsOpen, onClosed }: DialogOptions): OpenDialog {
  const dialog = element('dialog', { class: className ? `window ${className}` : 'window', 'aria-labelledby': labelledBy }, ...content)
  let closedByApp = false

  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    const focusable = [...dialog.querySelectorAll<HTMLElement>(focusableSelector)]
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  })
  dialog.addEventListener('cancel', (event) => {
    if (holdsOpen?.()) event.preventDefault()
  })
  // Escape fires `cancel` and then `close`; × calls `close()`. Both end here.
  dialog.addEventListener('close', () => {
    if (!closedByApp && holdsOpen?.()) return reopen()
    dialog.remove()
    // The opener lives in the window below: the next open dialog, or the screen when none is left.
    const parent: ParentNode = topDialog() ?? document
    parent.querySelector<HTMLElement>(`[data-focus-id="${returnFocusId}"]`)?.focus()
    onClosed()
  })

  function reopen(): void {
    dialog.showModal()
    // One gesture may close several windows, so a held window above has opened first; closed, it opens again on top.
    for (const open of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) {
      if (dialog.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING) open.close()
    }
  }

  document.body.append(dialog)
  dialog.showModal()
  return {
    // The focus stays on the same control, or on × when the new content has none like it (a loaded window).
    replaceContent(next) {
      const focused = document.activeElement instanceof HTMLElement && dialog.contains(document.activeElement) ? document.activeElement.dataset.focusId : undefined
      dialog.replaceChildren(...next)
      if (focused === undefined) return
      ;(dialog.querySelector<HTMLElement>(`[data-focus-id="${focused}"]`) ?? dialog.querySelector<HTMLElement>('[data-focus-id="window-close"]'))?.focus()
    },
    close() {
      closedByApp = true
      dialog.close()
    },
  }
}
