/**
 * Photographs every screen of the game in the premium look, on a phone and on a computer, for the design review.
 *
 *   node tools/compare/screens.ts [outDir]
 */
import { chromium, type Browser, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { continueGame, expectState, gameStartingWith, installClock, pauseClock, seedGame, seedRewards, seedStorage } from '../../e2e/game.ts'
import { continueToSummary, levelGameBeforeLastNext, mapDrawn } from '../../e2e/screens.ts'

const outDir = resolve(process.argv[2] ?? '/home/claude/pt-premium/screens')
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'
const sizes = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 }, small: { width: 320, height: 568 }, side: { width: 844, height: 390 }, low: { width: 568, height: 320 }, frame: { width: 390, height: 720 } } as const
const settings = { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] }
const progress = { 'correct-questions': ['PAR01', 'PAR02', 'LON01', 'LON02', 'PAR05', 'PAR06'], 'played-questions': ['PAR01', 'PAR02', 'LON01', 'LON02', 'PAR05', 'PAR06'], 'unlocked-levels': ['easy', 'hard'] }

type Shot = (page: Page) => Promise<void>

const openTitle: Shot = async (page) => {
  await page.goto('/')
  await page.locator('.title-play').waitFor()
}
const fromTitle = (focusId: string, ready: string): Shot => async (page) => {
  await openTitle(page)
  await page.locator(`[data-focus-id="${focusId}"]`).click()
  await page.locator(ready).first().waitFor()
}

const shots: Record<string, { seed?: (page: Page) => Promise<void>; open: Shot }> = {
  title: { open: openTitle },
  levels: { open: fromTitle('title-levels', '.level-card') },
  daily: { open: fromTitle('title-daily', '.daily-calendar') },
  map: {
    open: async (page) => {
      await fromTitle('title-map', '.map-frame')(page)
      await mapDrawn(page)
    },
  },
  collection: { open: fromTitle('title-collection', '.collection-count') },
  settings: { open: fromTitle('title-settings', 'dialog[open]') },
  shop: { open: fromTitle('title-shop', '.shop-action, [data-focus-id="shop-action"]') },
  'daily-reward': {
    seed: (page) => seedRewards(page, { coins: 120, firstPlayed: '2026-12-03' }),
    open: async (page) => {
      await page.goto('/')
      await page.locator('dialog[open]').waitFor()
    },
  },
  'game-question': {
    seed: (page) => seedGame(page, gameStartingWith('P02')),
    open: async (page) => {
      await openTitle(page)
      await pauseClock(page)
      await continueGame(page)
      await expectState(page, 'question')
      await page.locator('.scene-art').waitFor()
    },
  },
  pause: {
    seed: (page) => seedGame(page, gameStartingWith('P02')),
    open: async (page) => {
      await openTitle(page)
      await pauseClock(page)
      await continueGame(page)
      await expectState(page, 'question')
      await page.keyboard.press('Escape')
      await page.locator('dialog[open]').waitFor()
    },
  },
  summary: {
    seed: (page) => seedGame(page, levelGameBeforeLastNext(7)),
    open: async (page) => {
      await openTitle(page)
      await continueToSummary(page)
      await page.locator('.summary-score-value').waitFor()
    },
  },
}

async function shoot(browser: Browser, url: string, name: string, size: keyof typeof sizes) {
  const context = await browser.newContext({ baseURL: url, viewport: sizes[size], reducedMotion: 'reduce' })
  const page = await context.newPage()
  await seedStorage(page, { settings, ...progress })
  const shot = shots[name]
  if (!shot.seed) await seedRewards(page, { coins: 1284 })
  else await shot.seed(page)
  await installClock(page)
  await shot.open(page)
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  await page.screenshot({ path: resolve(outDir, `${name}-${size}.png`) })
  await context.close()
}

mkdirSync(outDir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: Number(process.env.E2E_PORT ?? 43394), strictPort: true }, logLevel: 'error' })
await server.listen()
const url = `http://127.0.0.1:${server.config.server.port}`
const browser = await chromium.launch({ executablePath: chrome })
const only = process.env.ONLY?.split(',')
try {
  for (const name of Object.keys(shots).filter((key) => !only || only.includes(key))) {
    for (const size of (process.env.SIZES?.split(',') ?? ['phone', 'desktop']) as (keyof typeof sizes)[]) {
      try {
        await shoot(browser, url, name, size)
      } catch (error) {
        process.stdout.write(`${name}-${size}: ${(error as Error).message.split('\n')[0]}\n`)
      }
    }
  }
} finally {
  await browser.close()
  await server.close()
}
