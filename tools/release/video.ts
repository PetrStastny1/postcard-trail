/**
 * Records the CrazyGames gameplay preview: the title, a switch of the traveller in settings (its hat as the preview),
 * Play (a new Easy game), two questions with the flight between them and the new traveller's reactions, in English,
 * without sound and without a cursor. The raw recording goes to `outDir/raw-*.webm`;
 * tools/release/video.sh puts the cover in front, cuts it to 15–20 s and encodes the two sizes.
 *
 *   node tools/release/video.ts landscape|portrait outDir
 */
import { chromium } from '@playwright/test'
import { mkdirSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { currentQuestion, realFlightTimes, seedRewards, seedStorage } from '../../e2e/game.ts'

const [orientation = 'landscape', outArg = '/tmp/pt-video'] = process.argv.slice(2)
const outDir = resolve(outArg)
mkdirSync(outDir, { recursive: true })
const landscape = orientation === 'landscape'
const viewport = landscape ? { width: 1280, height: 720 } : { width: 540, height: 810 }
const size = landscape ? { width: 1920, height: 1080 } : { width: 1080, height: 1620 }

const server = await createServer({ server: { host: '127.0.0.1', port: 43400, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' })
const context = await browser.newContext({ viewport, deviceScaleFactor: landscape ? 1.5 : 2, locale: 'en-US', recordVideo: { dir: outDir, size } })
const page = await context.newPage()
await realFlightTimes(page)
await seedStorage(page, {
  settings: { locale: 'en', soundEnabled: false, musicEnabled: false, vibrationEnabled: false, reducedMotion: false, untimed: false, shownHintIds: ['fifty-fifty', 'skip-video'] },
  'correct-questions': ['LON01', 'ROM01'],
})
await seedRewards(page, { coins: 240 })
const started = Date.now()
await page.goto('http://127.0.0.1:43400/')
await page.locator('.title-play').waitFor()
await page.evaluate(() => document.fonts.ready)
// The title's illustration in its postcard, decoded, before the title counts as shown.
await page.locator('.title-shot.is-shown').evaluate((image: HTMLImageElement) => image.decode())
const titleShown = Date.now() - started
await page.waitForTimeout(1000)
// The photographer's medal opens the choice; the professor tips his hat and takes the medal of the title.
await page.locator('.title-avatar').click()
await page.locator('dialog.settings-window [data-focus-id="settings-avatar-profesor"]').waitFor()
await page.waitForTimeout(700)
await page.locator('dialog.settings-window [data-focus-id="settings-avatar-profesor"]').click()
await page.waitForTimeout(2200)
await page.keyboard.press('Escape')
await page.waitForTimeout(1300)
await page.locator('.title-play').click()
// A new Easy game, as a new player starts it; the right choice is read from the saved game, never from the page.
const answer = async (right: boolean) => {
  await page.locator('.play[data-state="question"] .scene-art').waitFor()
  const { stop } = await currentQuestion(page)
  await page.waitForTimeout(1600)
  const label = stop.choices.find((choice) => (choice.id === stop.correctChoiceId) === right)?.label.en ?? ''
  await page.locator('.choice', { hasText: label }).first().click()
  await page.waitForTimeout(2600)
}
await answer(true)
await page.locator('.next').click()
await answer(false)
await page.waitForTimeout(400)
const video = page.video()
await context.close()
await browser.close()
await server.close()
const raw = resolve(outDir, `raw-${orientation}.webm`)
if (video) renameSync(await video.path(), raw)
process.stdout.write(`${raw} title-at-ms=${titleShown}\n`)
