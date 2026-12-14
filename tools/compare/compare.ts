/**
 * Renders the game screen in fixed states with Playwright and compares the phone frame with the approved picture
 * (docs/design/approved-premium/reference.jpg). Not part of the build or the test suite: a tool for matching the look.
 *
 *   node tools/compare/compare.ts [outDir]
 *
 * The reference is 941 x 1672 (9:16). A 390 x 844 phone is longer (about 9:19.5), so stretching the picture would
 * distort every round element and cropping its top would compare against a layout that has given the extra height
 * to the scene. The score is therefore taken on a 390 x 693 viewport, the reference's own aspect at the phone's width,
 * where every element has to sit where the picture has it; the 390 x 844 render is put beside the reference for the eye.
 */
import { chromium, type Browser, type Page } from '@playwright/test'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { allStops, catalog, continueGame, expectState, gameStartingWith, installClock, pauseClock, seedGame, seedRewards, seedStorage } from '../../e2e/game.ts'

const outDir = resolve(process.argv[2] ?? '/home/claude/pt-premium')
const reference = resolve(import.meta.dirname, '../../docs/design/approved-premium/reference.jpg')
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'

type Shot = 'question' | 'correct' | 'wrong'

/** Two postcards and one silver stamp of Paris and London, a few coins: the counters show real numbers. */
const correctQuestionIds = ['paris', 'london', 'rome'].flatMap((cityId) => {
  const city = catalog.cities.find((entry) => entry.id === cityId)
  return city ? [...city.questionIds.easy.slice(0, 2), ...(cityId === 'paris' ? city.questionIds.hard.slice(0, 2) : [])] : []
})

async function open(browser: Browser, url: string, width: number, height: number, shot: Shot): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await seedStorage(page, {
    settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] },
    'correct-questions': correctQuestionIds,
  })
  await seedRewards(page, { coins: 1284 })
  await seedGame(page, gameStartingWith('P02'))
  await installClock(page)
  await page.goto(url)
  await page.locator('.title-play').waitFor()
  await pauseClock(page)
  await continueGame(page)
  await expectState(page, 'question')
  await page.locator('.scene-art').waitFor()
  await page.evaluate(() => document.fonts.ready)
  if (shot !== 'question') {
    const stop = allStops.get('P02')
    const right = stop?.choices.find((choice) => choice.id === stop.correctChoiceId)?.label.cs ?? ''
    const wrong = stop?.choices.find((choice) => choice.id !== stop.correctChoiceId)?.label.cs ?? ''
    await page.locator('.choice', { hasText: shot === 'correct' ? right : wrong }).click()
    await expectState(page, 'result')
  }
  await page.mouse.move(0, 0)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.waitForTimeout(300)
  return page
}

async function screenshot(browser: Browser, url: string, name: string, width: number, height: number, shot: Shot): Promise<Buffer> {
  const page = await open(browser, url, width, height, shot)
  const png = await page.screenshot({ path: resolve(outDir, name) })
  await page.context().close()
  return png
}

/**
 * Draws the render and the reference side by side with a heat map of their difference, and returns the mean absolute
 * difference per channel (0–255) over the whole frame and in horizontal bands, so a round tells where it still differs.
 */
async function compare(browser: Browser, render: Buffer, name: string, height: number): Promise<{ mean: number; bands: number[] }> {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  const dataUrl = (buffer: Buffer, type: string) => `data:${type};base64,${buffer.toString('base64')}`
  const result = await page.evaluate(
    async ([renderUrl, referenceUrl, frameHeight]) => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((done) => {
          const image = new Image()
          image.onload = () => done(image)
          image.src = src
        })
      const [shot, picture] = await Promise.all([load(renderUrl), load(referenceUrl)])
      const width = 390
      const draw = (image: HTMLImageElement, top: number) => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = frameHeight
        const context = canvas.getContext('2d') as CanvasRenderingContext2D
        context.fillStyle = '#000'
        context.fillRect(0, 0, width, frameHeight)
        const scaledHeight = (image.naturalHeight * width) / image.naturalWidth
        context.drawImage(image, 0, top, width, scaledHeight)
        return context.getImageData(0, 0, width, frameHeight)
      }
      const ours = draw(shot, 0)
      // A longer frame gets the reference centred, as the layout spreads the extra height around the scene.
      const theirs = draw(picture, (frameHeight - (picture.naturalHeight * width) / picture.naturalWidth) / 2)
      const heat = new ImageData(width, frameHeight)
      const bandCount = 8
      const bands = Array.from({ length: bandCount }, () => 0)
      let total = 0
      for (let index = 0; index < ours.data.length; index += 4) {
        const difference = (Math.abs(ours.data[index] - theirs.data[index]) + Math.abs(ours.data[index + 1] - theirs.data[index + 1]) + Math.abs(ours.data[index + 2] - theirs.data[index + 2])) / 3
        total += difference
        bands[Math.floor((index / 4 / width / frameHeight) * bandCount)] += difference
        heat.data[index] = Math.min(255, difference * 2)
        heat.data[index + 1] = 0
        heat.data[index + 2] = 0
        heat.data[index + 3] = 255
      }
      const sheet = document.createElement('canvas')
      sheet.width = width * 3 + 20
      sheet.height = frameHeight
      const context = sheet.getContext('2d') as CanvasRenderingContext2D
      context.fillStyle = '#fff'
      context.fillRect(0, 0, sheet.width, sheet.height)
      context.putImageData(ours, 0, 0)
      context.putImageData(theirs, width + 10, 0)
      context.putImageData(heat, 2 * width + 20, 0)
      const pixels = width * frameHeight
      return { mean: total / pixels, bands: bands.map((sum) => sum / (pixels / bandCount)), sheet: sheet.toDataURL('image/png') }
    },
    [dataUrl(render, 'image/png'), dataUrl(readFileSync(reference), 'image/jpeg'), height] as const,
  )
  writeFileSync(resolve(outDir, name), Buffer.from(result.sheet.split(',')[1], 'base64'))
  await page.close()
  return { mean: result.mean, bands: result.bands }
}

mkdirSync(outDir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: Number(process.env.E2E_PORT ?? 43391), strictPort: true }, logLevel: 'error' })
await server.listen()
const url = `http://127.0.0.1:${server.config.server.port}/`
const browser = await chromium.launch({ executablePath: chrome })
try {
  const nineBySixteen = await screenshot(browser, url, 'phone-916-question.png', 390, 693, 'question')
  const score = await compare(browser, nineBySixteen, 'compare-916-question.png', 693)
  const phone = await screenshot(browser, url, 'phone-question.png', 390, 844, 'question')
  await compare(browser, phone, 'compare-phone-question.png', 844)
  for (const shot of ['correct', 'wrong'] as const) {
    const render = await screenshot(browser, url, `phone-${shot}.png`, 390, 844, shot)
    await compare(browser, render, `compare-phone-${shot}.png`, 844)
  }
  await screenshot(browser, url, 'small-question.png', 320, 568, 'question')
  await screenshot(browser, url, 'desktop-question.png', 1440, 900, 'question')
  process.stdout.write(`mean difference 390x693: ${score.mean.toFixed(1)} / 255; bands top to bottom: ${score.bands.map((band) => band.toFixed(0)).join(' ')}\n`)
} finally {
  await browser.close()
  await server.close()
}
