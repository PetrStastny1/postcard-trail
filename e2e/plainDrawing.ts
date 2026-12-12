import type { Page } from '@playwright/test'

declare global {
  interface Window {
    /** Resolves once an element matches the selector, at once if one does. */
    shown: (selector: string) => Promise<void>
    /** Resolves after the next drawn frame, so after its resize observers, also while the test's clock is paused. */
    drawn: () => Promise<void>
  }
}

/** As large as a scene and a single colour, so it costs next to nothing to decode, scale and blur. */
const plainScene = '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="#6f8fa8"/></svg>'

/**
 * For tests that read boxes, not pixels: the blurs of the glass, the backdrop and the screen change become filters that
 * change nothing, and the scenes one colour. A machine without a GPU draws the page many times faster. The same elements
 * keep a filter, so their stacking and containing blocks, and with them every box and what lies on top, stay as they
 * are in the game. Call before the first navigation.
 */
export async function drawPlainly(page: Page) {
  await page.addInitScript(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(':root { --glass-blur: opacity(1) !important; --screen-blur: opacity(1) !important; --backdrop-blur: opacity(1) !important; --zoom-blur: opacity(1) !important }')
    document.adoptedStyleSheets = [sheet]
  })
  await page.route('**/scenes/*.webp', (route) => route.fulfill({ contentType: 'image/svg+xml', body: plainScene }))
}

/**
 * Lets a test play the real screen from inside the page, in one call instead of one per click, for the tests that go
 * through hundreds of questions. Call before the first navigation and before the clock is installed.
 */
export async function installInPagePlay(page: Page) {
  await page.addInitScript(() => {
    const nextFrame = window.requestAnimationFrame.bind(window)
    window.drawn = () =>
      new Promise((resolve) => {
        nextFrame(() => {
          const { port1, port2 } = new MessageChannel()
          port1.onmessage = () => resolve()
          port2.postMessage(null)
        })
      })
    window.shown = (selector) =>
      new Promise((resolve) => {
        if (document.querySelector(selector)) return resolve()
        const watcher = new MutationObserver(() => {
          if (!document.querySelector(selector)) return
          watcher.disconnect()
          resolve()
        })
        watcher.observe(document, { subtree: true, childList: true, attributes: true })
      })
  })
}
