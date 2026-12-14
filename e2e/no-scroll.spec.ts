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

/** Long lists scroll inside their own panel, never the screen: the map's key and cities, the postcards, the shop. */
const listPanels = '.map-side, .city-list, .postcard-grid, .shop-sections'

async function expectWholeScreen(page: Page, root: string) {
  const problems = await page.evaluate(([selector, panels]) => {
    const found: string[] = []
    const scroller = document.scrollingElement ?? document.documentElement
    if (scroller.scrollHeight > scroller.clientHeight + 1) found.push('the page scrolls')
    for (const node of document.querySelectorAll<HTMLElement>(`${selector}, ${selector} *`)) {
      const overflow = getComputedStyle(node).overflowY
      if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1 && !node.matches(panels)) found.push(`${node.className} scrolls`)
    }
    for (const button of document.querySelectorAll<HTMLElement>(`${selector} button`)) {
      if (!button.checkVisibility({ visibilityProperty: true }) || button.closest(panels)) continue
      const box = button.getBoundingClientRect()
      if (box.width < 1) continue
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      if (!hit || !button.contains(hit)) found.push(`"${(button.getAttribute('aria-label') ?? button.textContent ?? '').trim().slice(0, 30)}" is covered by ${hit?.className}`)
      if (box.bottom > innerHeight + 0.5 || box.top < -0.5) found.push(`"${button.textContent?.trim().slice(0, 30)}" leaves the screen`)
    }
    return found
  }, [root, listPanels] as const)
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

const screens = [
  { focusId: 'title-levels', root: '.levels-screen' },
  { focusId: 'title-daily', root: '.daily-screen' },
  { focusId: 'title-map', root: '.map-screen' },
  { focusId: 'title-collection', root: '.collection-screen' },
  { focusId: 'title-shop', root: '.shop-screen' },
  { focusId: 'title-settings', root: 'dialog[open]' },
]

for (const frame of frames) {
  test(`every screen of the title shows whole, its long lists scroll in their panels, at ${frame.width} × ${frame.height}`, async ({ page }) => {
    await page.setViewportSize(frame)
    await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: [] }, 'correct-questions': ['PAR01', 'LON01'] })
    await page.goto('/')
    for (const { focusId, root } of screens) {
      await page.locator(`[data-focus-id="${focusId}"]`).click()
      await expect(page.locator(root)).toBeVisible()
      await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)))
      await expectWholeScreen(page, root)
      await page.keyboard.press('Escape')
      await expect(page.locator('.title-play')).toBeVisible()
    }
  })
}
