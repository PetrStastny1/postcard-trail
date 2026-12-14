/**
 * Renders the three CrazyGames covers from tools/release/cover.html: the game's own pictures (the scenes, the
 * photographer, the props of the table) and its title as the only text. 1920 × 1080, 800 × 1200 and 800 × 800,
 * drawn at twice the size and scaled down, so nothing is blurry.
 *
 *   node tools/release/covers.ts [outDir]
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const outDir = resolve(process.argv[2] ?? resolve(import.meta.dirname, '../../docs/design/covers'))
mkdirSync(outDir, { recursive: true })
const page = pathToFileURL(resolve(import.meta.dirname, 'cover.html')).href
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] })
for (const [shape, width, height] of [
  ['landscape', 1920, 1080],
  ['portrait', 800, 1200],
  ['square', 800, 800],
] as const) {
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 })
  await tab.goto(`${page}?shape=${shape}`)
  await tab.evaluate(() => document.fonts.ready)
  await tab.waitForTimeout(300)
  await tab.screenshot({ path: resolve(outDir, `cover-${shape}@2x.png`) })
  await tab.close()
}
await browser.close()
