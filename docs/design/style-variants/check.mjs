/**
 * Checks the style variants page from file:// and saves its screenshots (JPEG) into screens/.
 * Outside playwright.config.ts on purpose: the page is a design proposal, not part of the game build.
 *
 * Run from the repository root: node docs/design/style-variants/check.mjs [--no-screens]
 * Needs the Playwright browsers: npx playwright install chromium webkit
 */
import { chromium, webkit } from '@playwright/test'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..', '..', '..')
const pageUrl = pathToFileURL(join(here, 'index.html')).href
const screensDir = join(here, 'screens')
const takeScreens = !process.argv.includes('--no-screens')
const dataSource = readFileSync(join(here, 'data.js'), 'utf8')
const data = JSON.parse(dataSource.slice(dataSource.indexOf('{')))

const variants = ['a', 'b', 'c']
const screens = ['title', 'question', 'result', 'summary', 'map', 'collection']
const sizes = [
  [375, 812],
  [568, 320],
  [1440, 900],
]
const introFrames = [500, 6800, 12800]

const failures = []
const notRun = []
let checks = 0

function expect(condition, message) {
  checks += 1
  if (!condition) failures.push(message)
}

const url = (variant, screen, extra = '') => `${pageUrl}?frame=full&variant=${variant}&screen=${screen}${extra}`

/** Every request stays inside the repository on file://; no CDN, font service or other network access. */
function watchRequests(page, label) {
  const repoUrl = pathToFileURL(repoRoot).href
  page.on('request', (request) => expect(request.url().startsWith(repoUrl), `${label}: request outside the repository: ${request.url()}`))
  page.on('pageerror', (error) => expect(false, `${label}: page error ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') expect(false, `${label}: console error ${message.text()}`)
  })
}

async function settle(page) {
  await page.evaluate(() => Promise.all([...document.images].map((image) => (image.complete ? null : image.decode().catch(() => null)))))
  await page.waitForTimeout(150)
}

/** Measures the open screen: overflow, 44 px targets, text contrast and the answer rule. Runs in the page. */
function measure() {
  const game = document.getElementById('game')
  const parse = (value) => {
    const match = value.match(/rgba?\(([^)]+)\)/)
    if (!match) return null
    const parts = match[1].split(/[\s,/]+/).filter(Boolean).map(Number)
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
  }
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  })
  const luminance = ({ r, g, b }) => {
    const [x, y, z] = [r, g, b].map((value) => value / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    return 0.2126 * x + 0.7152 * y + 0.0722 * z
  }
  const ratio = (first, second) => {
    const [light, dark] = [luminance(first), luminance(second)].sort((p, q) => q - p)
    return (light + 0.05) / (dark + 0.05)
  }
  /** The colour behind an element: its own and its ancestors' background colours, composed down to the first opaque one. */
  const backgroundOf = (element) => {
    const layers = []
    for (let node = element; node; node = node.parentElement) {
      const colour = parse(getComputedStyle(node).backgroundColor)
      if (colour && colour.a > 0) {
        layers.push(colour)
        if (colour.a >= 1) break
      }
    }
    return layers.reduceRight((below, layer) => over(layer, below), { r: 255, g: 255, b: 255, a: 1 })
  }
  const visible = (element) => {
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return false
    for (let node = element; node && node !== game; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false
    }
    return true
  }
  const screen = [...game.querySelectorAll('.screen')].pop()
  const result = { overflowX: false, smallTargets: [], lowContrast: [], text: '', alts: [] }
  // Only what a player could scroll sideways: the page and the scrolling parts of the screen (clipped decoration is fine).
  const scrollers = [...game.querySelectorAll('*')].filter((element) => ['auto', 'scroll'].includes(getComputedStyle(element).overflowX))
  for (const scroller of [document.scrollingElement, ...scrollers]) {
    if (scroller.scrollWidth > scroller.clientWidth + 1) result.overflowX = `${scroller.className || 'page'} ${scroller.scrollWidth} > ${scroller.clientWidth}`
  }
  for (const target of screen.querySelectorAll('button, a')) {
    if (!visible(target)) continue
    const box = target.getBoundingClientRect()
    if (box.width < 43.5 || box.height < 43.5) result.smallTargets.push(`${target.className} "${target.textContent.trim()}" ${Math.round(box.width)}×${Math.round(box.height)}`)
  }
  const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement
    if (!node.textContent.trim() || element.closest('.visually-hidden, [aria-disabled="true"], .is-used') || !visible(element)) continue
    const colour = parse(getComputedStyle(element).color)
    const contrast = ratio(colour, backgroundOf(element))
    const style = getComputedStyle(element)
    const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700)
    if (contrast < (large ? 3 : 4.5)) result.lowContrast.push(`"${node.textContent.trim().slice(0, 30)}" ${contrast.toFixed(2)}`)
  }
  result.text = [...screen.querySelectorAll('*:not(.choices *)')].filter((element) => !element.children.length).map((element) => element.textContent).join(' ')
  result.alts = [...screen.querySelectorAll('[alt], [aria-label]')].map((element) => element.getAttribute('alt') || element.getAttribute('aria-label'))
  return result
}

async function checkScreen(page, label, screen) {
  const found = await page.evaluate(measure)
  expect(!found.overflowX, `${label}: horizontal overflow ${found.overflowX}`)
  expect(found.smallTargets.length === 0, `${label}: targets under 44 px: ${found.smallTargets.join('; ')}`)
  expect(found.lowContrast.length === 0, `${label}: text under WCAG AA: ${found.lowContrast.join('; ')}`)
  expect(!/\p{Extended_Pictographic}/u.test(found.text), `${label}: emoji in the text`)
  if (screen === 'question') {
    const stop = data.stops[3]
    const answer = stop.choices.find((choice) => choice.id === stop.correctChoiceId).label
    expect(!found.text.includes(answer) && !found.alts.some((alt) => alt.includes(answer)), `${label}: the answer "${answer}" shows outside the choices`)
  }
}

/** Freezes every running animation at `time` ms of the page timeline, so a frame of the title animation can be saved. */
async function freezeAt(page, time) {
  await page.evaluate((at) => {
    for (const animation of document.getAnimations()) {
      animation.pause()
      animation.currentTime = at
    }
  }, time)
}

function staticChecks() {
  for (const file of readdirSync(here).filter((name) => /\.(html|css|js)$/.test(name))) {
    const source = readFileSync(join(here, file), 'utf8')
    expect(!/https?:\/\//.test(source.replaceAll('http://www.w3.org/2000/svg', '')), `${file}: links outside the repository`)
    expect(!/@import|@font-face|type="module"|\bfetch\(/.test(source), `${file}: imports, web fonts, modules or fetch`)
    expect(!/\p{Extended_Pictographic}/u.test(source), `${file}: emoji`)
  }
}

async function runChromium() {
  const browser = await chromium.launch()
  if (takeScreens) mkdirSync(screensDir, { recursive: true })

  for (const variant of variants) {
    for (const [width, height] of sizes) {
      const page = await browser.newPage({ viewport: { width, height } })
      watchRequests(page, `${variant} ${width}×${height}`)
      for (const screen of screens) {
        const label = `${variant} ${screen} ${width}×${height}`
        // The title is shown in motion, frozen at 3 s; the other screens with reduced motion, so nothing is mid-transition.
        await page.goto(url(variant, screen, screen === 'title' ? '' : '&motion=reduced'))
        await settle(page)
        if (screen === 'title') {
          await page.waitForTimeout(400)
          await freezeAt(page, 3000)
        }
        await checkScreen(page, label, screen)
        if (screen === 'result') {
          const shown = await page.evaluate(() => {
            const inside = (selector) => {
              const box = document.querySelector(selector).getBoundingClientRect()
              const bar = document.querySelector('.bar').getBoundingClientRect()
              return box.top >= bar.bottom - 1 && box.bottom <= innerHeight + 1
            }
            const covered = document.querySelector('.choice-item.is-correct').getBoundingClientRect().bottom > document.querySelector('.actions').getBoundingClientRect().top + 1
            return [...['.verdict', '.feedback', '.next', '.choice-item.is-correct'].filter((selector) => !inside(selector)), ...(covered ? ['correct choice under the result row'] : [])]
          })
          expect(shown.length === 0, `${label}: result parts outside the visible area: ${shown.join(', ')}`)
        }
        if (takeScreens) await page.screenshot({ path: join(screensDir, `${variant}-${screen}.${width}x${height}.jpg`), type: 'jpeg', quality: 72 })
      }
      await page.close()
    }

    const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
    watchRequests(page, `${variant} motion`)

    // The title animation runs only on finished illustrations and loops.
    await page.goto(url(variant, 'title'))
    await settle(page)
    const art = await page.evaluate(() => ({
      images: [...document.querySelectorAll('.title-art img')].map((image) => image.getAttribute('src')),
      vectors: document.querySelectorAll('.title-art svg').length,
      animations: document.getAnimations().filter((animation) => animation.effect.target.closest('.title-art')).length,
      infinite: document.getAnimations().some((animation) => animation.effect.getTiming().iterations === Infinity),
    }))
    expect(art.images.length >= 3 && art.images.every((src) => /public\/scenes\/\w+\.webp$/.test(src)), `${variant}: title art is not made of the finished scenes`)
    expect(art.vectors === 0, `${variant}: title art draws vectors`)
    expect(art.animations > 0 && art.infinite, `${variant}: title art does not loop`)
    for (const time of introFrames) {
      await freezeAt(page, time)
      if (takeScreens) await page.screenshot({ path: join(screensDir, `${variant}-intro-${time}ms.375x812.jpg`), type: 'jpeg', quality: 72 })
    }

    // Transitions: title to question, the answer, the flight to the next city and the arrival of its scene.
    await page.goto(url(variant, 'title'))
    await settle(page)
    await page.click('[data-action="play"]')
    expect((await page.locator('.screen.play.is-entering').count()) === 1, `${variant}: the question does not enter with a transition`)
    await page.waitForTimeout(700)
    await page.click(`[data-choice="${data.stops[3].correctChoiceId}"]`)
    expect((await page.locator('.verdict.is-correct').count()) === 1, `${variant}: no verdict after the answer`)
    await page.click('[data-action="next"]')
    expect((await page.locator('.flight').count()) === 1, `${variant}: no flight between the questions`)
    await page.waitForTimeout(200)
    if (takeScreens) await page.screenshot({ path: join(screensDir, `${variant}-transition-flight.375x812.jpg`), type: 'jpeg', quality: 72 })
    await page.waitForSelector('.screen.play.is-arriving')
    await page.waitForTimeout(120)
    if (takeScreens) await page.screenshot({ path: join(screensDir, `${variant}-transition-arrive.375x812.jpg`), type: 'jpeg', quality: 72 })
    await page.waitForTimeout(900)
    const nextCity = data.cities.find((city) => city.id === data.stops[4].cityId).name
    expect((await page.textContent('.bar-title')).includes(`${nextCity} · 5/10`), `${variant}: the next question is not ${nextCity} · 5/10`)
    expect((await page.locator('.flight').count()) === 0, `${variant}: the flight stays after the arrival`)

    // Reduced motion from the system: a still title and immediate changes.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(url(variant, 'title'))
    await settle(page)
    expect((await page.getAttribute('#game', 'data-motion')) === 'reduced', `${variant}: prefers-reduced-motion is not followed`)
    expect((await page.evaluate(() => document.getAnimations().length)) === 0, `${variant}: animations run with reduced motion`)
    if (takeScreens) await page.screenshot({ path: join(screensDir, `${variant}-intro-reduced.375x812.jpg`), type: 'jpeg', quality: 72 })
    await page.click('[data-action="play"]')
    await page.click(`[data-choice="${data.stops[3].correctChoiceId}"]`)
    await page.click('[data-action="next"]')
    expect((await page.locator('.flight').count()) === 0, `${variant}: the flight runs with reduced motion`)
    expect((await page.textContent('.bar-title')).includes('5/10'), `${variant}: the question does not change at once with reduced motion`)
    await page.close()
  }

  // The map reaches every city: alone or in a group, and every group zooms in.
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  watchRequests(page, 'map')
  await page.goto(url('a', 'map', '&motion=reduced'))
  await settle(page)
  const reached = await page.evaluate(() => [...document.querySelectorAll('.map-point, .map-group')].length)
  expect(reached > 0, 'map: no city targets')
  const group = page.locator('.map-group').first()
  if ((await group.count()) > 0) {
    await group.click()
    expect((await page.locator('.map-zoom-out').count()) === 1, 'map: a group does not zoom in')
  }
  expect((await page.locator('.map-row').count()) === data.cities.length, 'map: the list does not hold every city')

  // The page with its panel: every variant has its description with the palette read from its tokens.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(pageUrl)
  for (const variant of variants) {
    await page.click(`[data-variant-pick="${variant}"]`)
    await settle(page)
    await page.waitForTimeout(400)
    const swatches = await page.locator('.swatch code').allTextContents()
    expect(swatches.length >= 9 && swatches.every((text) => /#[0-9A-F]{6}$/.test(text)), `${variant}: the palette in the panel lacks hex values`)
    for (const heading of ['Písmo', 'Tlačítka', 'Animace', 'Vazba na ilustrace']) {
      expect((await page.locator('.spec h3', { hasText: heading }).count()) === 1, `${variant}: the description lacks ${heading}`)
    }
    if (takeScreens) await page.screenshot({ path: join(screensDir, `page-${variant}.1440x900.jpg`), type: 'jpeg', quality: 72 })
  }
  await browser.close()
}

/** A smoke run in WebKit (Safari engine): each screen of each variant opens without errors, overflow or small targets. */
async function runWebkit() {
  let browser
  try {
    browser = await webkit.launch()
  } catch (error) {
    notRun.push(`WebKit: ${error.message.split('\n')[0]}`)
    return
  }
  for (const variant of variants) {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
    watchRequests(page, `webkit ${variant}`)
    for (const screen of screens) {
      await page.goto(url(variant, screen, '&motion=reduced'))
      await settle(page)
      await checkScreen(page, `webkit ${variant} ${screen}`, screen)
    }
    await page.close()
  }
  await browser.close()
}

staticChecks()
await runChromium()
await runWebkit()

console.log(`${checks} checks, ${failures.length} failed`)
for (const failure of failures) console.log(`FAIL ${failure}`)
for (const skipped of notRun) console.log(`NOT RUN ${skipped}`)
process.exitCode = failures.length ? 1 : 0
