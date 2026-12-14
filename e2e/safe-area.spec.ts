import { expect, test, type Page } from '@playwright/test'
import { continueGame, expectState, levelGame, seedGame, seedStorage } from './game.ts'
import { continueToSummary, levelGameBeforeLastNext } from './screens.ts'

/**
 * Petr, 14. 12. 2026: a phone in full screen has a cut-out on top, rounded corners and a home bar. The browser reports
 * them as `safe-area-inset-*`, which a test browser cannot simulate, so the four properties built from them
 * (tokens.css § Safe areas) are set to an iPhone with a Dynamic Island: 47 px on top and 34 px below upright, 47 px on
 * either side and 21 px below on its side. No control and no counter may reach into them.
 */
const phones = [
  { name: 'upright', viewport: { width: 390, height: 844 }, insets: { top: 47, right: 0, bottom: 34, left: 0 } },
  { name: 'on its side', viewport: { width: 844, height: 390 }, insets: { top: 0, right: 47, bottom: 21, left: 47 } },
] as const

const watched = 'button, a[href], [role="switch"], .hud-stat, .play-city, .play-count, .trail, .timer, .logo'

async function simulateInsets(page: Page, insets: (typeof phones)[number]['insets']) {
  await page.addInitScript((sides) => {
    // Twice :root, so it wins over tokens.css whatever their order.
    const rule = `:root:root { ${Object.entries(sides).map(([side, px]) => `--safe-${side}: ${px}px;`).join(' ')} }`
    document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: rule })))
  }, insets)
}

/** The parts of the watched elements that show (cut by the scrollers they lie in) and leave the safe box. */
async function intoInsets(page: Page, insets: (typeof phones)[number]['insets']): Promise<string[]> {
  return page.evaluate(
    ([selector, sides]) => {
      const safe = { left: sides.left, top: sides.top, right: innerWidth - sides.right, bottom: innerHeight - sides.bottom }
      const layer: ParentNode = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document
      const found: string[] = []
      for (const node of layer.querySelectorAll<HTMLElement>(selector)) {
        if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        let { left, top, right, bottom } = node.getBoundingClientRect()
        for (let parent = node.parentElement; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent)
          if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
          const clip = parent.getBoundingClientRect()
          left = Math.max(left, clip.left)
          top = Math.max(top, clip.top)
          right = Math.min(right, clip.right)
          bottom = Math.min(bottom, clip.bottom)
        }
        if (right - left < 1 || bottom - top < 1) continue
        if (left < safe.left - 0.5 || top < safe.top - 0.5 || right > safe.right + 0.5 || bottom > safe.bottom + 0.5) {
          const name = node.getAttribute('aria-label') ?? node.textContent?.trim().slice(0, 30) ?? ''
          found.push(`${node.className} "${name}" at ${[left, top, right, bottom].map(Math.round).join(',')}`)
        }
      }
      return found
    },
    [watched, insets] as const,
  )
}

for (const { name, viewport, insets } of phones) {
  test.describe(`a phone ${name} with a cut-out and a home bar`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport)
      await simulateInsets(page, insets)
    })

    test('the title, the levels and the settings keep inside the safe areas', async ({ page }) => {
      await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: [] } })
      await page.goto('/')
      await expect(page.locator('.title-play')).toBeVisible()
      expect(await intoInsets(page, insets), 'title').toEqual([])
      await page.locator('[data-focus-id="title-levels"]').click()
      await expect(page.locator('.level-card').first()).toBeVisible()
      expect(await intoInsets(page, insets), 'levels').toEqual([])
      await page.keyboard.press('Escape')
      await page.locator('[data-focus-id="title-settings"]').click()
      await expect(page.locator('dialog[open]')).toBeVisible()
      expect(await intoInsets(page, insets), 'settings').toEqual([])
    })

    test('the game, its result and the pause keep inside the safe areas', async ({ page }) => {
      await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] } })
      await seedGame(page, levelGame())
      await page.goto('/')
      await continueGame(page)
      await expectState(page, 'question')
      expect(await intoInsets(page, insets), 'question').toEqual([])
      await page.keyboard.press('1')
      await expectState(page, 'result')
      expect(await intoInsets(page, insets), 'result').toEqual([])
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog[open]')).toBeVisible()
      expect(await intoInsets(page, insets), 'pause').toEqual([])
    })

    test('the summary keeps inside the safe areas', async ({ page }) => {
      await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: [] } })
      await seedGame(page, levelGameBeforeLastNext(6))
      await page.goto('/')
      await continueToSummary(page)
      await expect(page.locator('.summary-score-value')).toBeVisible()
      expect(await intoInsets(page, insets), 'summary').toEqual([])
    })
  })
}
