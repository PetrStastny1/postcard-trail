import { expect, test, type Page } from '@playwright/test'
import { seedGame, seedStorage } from './game.ts'
import { continueToSummary, levelGameBeforeLastNext } from './screens.ts'

/**
 * Petr, 14. 12. 2026: the title and the summary show whole on one screen, nothing scrolls and nothing lies over a
 * button, down to 320 × 568, in the lower frame of an artifact (390 × 720) and on a phone on its side.
 */
const frames = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 720 },
  { width: 844, height: 390 },
]

async function expectWholeScreen(page: Page, root: string) {
  const problems = await page.evaluate((selector) => {
    const found: string[] = []
    const scroller = document.scrollingElement ?? document.documentElement
    if (scroller.scrollHeight > scroller.clientHeight + 1) found.push('the page scrolls')
    for (const node of document.querySelectorAll<HTMLElement>(`${selector}, ${selector} *`)) {
      const overflow = getComputedStyle(node).overflowY
      if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1) found.push(`${node.className} scrolls`)
    }
    for (const button of document.querySelectorAll<HTMLElement>(`${selector} button`)) {
      if (!button.checkVisibility({ visibilityProperty: true })) continue
      const box = button.getBoundingClientRect()
      if (box.width < 1) continue
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      if (!hit || !button.contains(hit)) found.push(`"${(button.getAttribute('aria-label') ?? button.textContent ?? '').trim().slice(0, 30)}" is covered by ${hit?.className}`)
      if (box.bottom > innerHeight + 0.5 || box.top < -0.5) found.push(`"${button.textContent?.trim().slice(0, 30)}" leaves the screen`)
    }
    return found
  }, root)
  expect(problems).toEqual([])
}

for (const frame of frames) {
  test(`the title and the summary show whole without scrolling at ${frame.width} × ${frame.height}`, async ({ page }) => {
    await page.setViewportSize(frame)
    await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: [] }, 'correct-questions': ['PAR01', 'LON01'] })
    await seedGame(page, levelGameBeforeLastNext(7))
    await page.goto('/')
    await expect(page.locator('.title-play')).toBeVisible()
    await expectWholeScreen(page, '.title')
    await continueToSummary(page)
    await expect(page.locator('.summary-score-value')).toBeVisible()
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)))
    await expectWholeScreen(page, '.summary-screen')
  })
}
