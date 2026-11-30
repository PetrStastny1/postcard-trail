/**
 * Checks the clickable mockup from file:// in Chromium, WebKit and Firefox and saves the screenshots for review
 * (JPEG, since the real scenes make PNG screenshots about four times larger).
 * Outside playwright.config.ts on purpose: the mockup is not part of the game build.
 *
 * Run from the repository root: node docs/design/mockup-mix/check.mjs [--no-screens]
 * Needs the Playwright browsers: npx playwright install chromium webkit firefox
 */
import { chromium, firefox, webkit } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const pageUrl = pathToFileURL(join(here, 'index.html')).href
const fullUrl = `${pageUrl}?frame=full`
const screensDir = join(here, 'screens')
const takeScreens = !process.argv.includes('--no-screens')
const data = (() => {
  const window = {}
  new Function('window', readFileSync(join(here, 'data.js'), 'utf8'))(window)
  return window.MOCKUP_DATA
})()

const failures = []
const notRun = []
const notes = []
let checks = 0

function expect(condition, message) {
  checks += 1
  if (!condition) failures.push(message)
}

async function jump(page, name) {
  await page.evaluate((jumpName) => document.querySelector(`[data-jump="${jumpName}"]`).click(), name)
  await page.waitForTimeout(120)
}

async function preset(page, name) {
  await page.evaluate((presetName) => document.querySelector(`[data-preset="${presetName}"]`).click(), name)
}

async function stopClock(page) {
  await page.evaluate(() => {
    const box = document.querySelector('[name="clock-stopped"]')
    if (!box.checked) box.click()
  })
}

async function currentStop(page) {
  const src = await page.getAttribute('.scene-art', 'src')
  return data.stops[src.match(/(\w+)\.webp$/)[1]]
}

const cityName = (cityId) => data.cities.find((city) => city.id === cityId).name

/** Everything a player can see or hear on the play screen outside the choices, including the pause window. */
async function playTextOutsideChoices(page) {
  return page.evaluate(() => {
    const play = document.querySelector('.play').cloneNode(true)
    play.querySelector('.choices').remove()
    const attributes = [...play.querySelectorAll('[aria-label], [alt], [title]')].map((node) => `${node.getAttribute('aria-label') ?? ''} ${node.getAttribute('alt') ?? ''}`)
    return `${play.textContent} ${attributes.join(' ')} ${document.getElementById('game-live').textContent}`
  })
}

/** Answers the open question: by key for the first question, by click otherwise. */
async function answer(page, correct, { useKey = false } = {}) {
  const current = await currentStop(page)
  const index = correct ? current.correct : (current.correct + 1) % 4
  if (useKey) await page.keyboard.press(String(index + 1))
  else await page.click(`.choice[data-choice="${index}"]`)
  await page.waitForSelector('.play[data-state="result"]')
  return current
}

/** Next, and how long the flight stays on screen; 0 when there is none. */
async function next(page) {
  const started = Date.now()
  await page.click('[data-action="next"]')
  const flew = await page.waitForSelector('.flight', { timeout: 150 }).then(() => true, () => false)
  if (!flew) return 0
  await page.waitForSelector('.flight', { state: 'detached' })
  return Date.now() - started
}

/** Today's bar on every window that is not covered (src/ui/windowBar.ts): × on the left, the name, Úvod on the right. */
function barProblems() {
  const problems = []
  const box = (node) => node.getBoundingClientRect()
  for (const bar of document.querySelectorAll('#game .window-bar')) {
    if (bar.closest('[inert]')) continue
    const [close, title, home, ...rest] = bar.children
    if (!close?.matches('button.icon-button[data-focus-id="bar-close"]') || !close.getAttribute('aria-label')) problems.push('no × on the left of the bar')
    if (title?.tagName !== 'H2' || !title.textContent.trim()) problems.push('no name in the middle of the bar')
    else if (title.scrollWidth > title.clientWidth + 1) problems.push('name cut in the bar: ' + title.textContent)
    if (!home?.matches('button.window-home[data-action="home"]') || home.textContent.trim() !== 'Úvod') problems.push('no Úvod on the right of the bar')
    if (rest.length) problems.push('more than ×, the name and Úvod in the bar')
    if (close && title && home && !(box(close).right <= box(title).left && box(title).right <= box(home).left)) problems.push('bar out of order')
  }
  return problems
}

/**
 * Review rounds 6 and 7: a window that leaves some of the screen under it in view dims that screen, like the game's
 * dialog backdrop (src/styles/app.css). A window over another window dims both the screen and the window under it,
 * once: only the top layer dims and every layer under it is clear (src/styles/screens.css).
 */
function scrimProblems() {
  const problems = []
  const sample = document.createElement('div')
  sample.style.background = 'var(--color-scrim)'
  document.getElementById('game').append(sample)
  const scrim = getComputedStyle(sample).backgroundColor
  sample.remove()
  const layers = [...document.querySelectorAll('#game .sheet-layer')]
  for (const [index, layer] of layers.slice(0, -1).entries()) {
    if (layer.classList.contains('is-zoom')) continue
    const background = getComputedStyle(layer).backgroundColor
    if (background !== 'rgba(0, 0, 0, 0)') problems.push(`window ${index + 1} under window ${layers.length} dims (${background}): only the top layer dims, or the screen is dimmed twice`)
  }
  const top = layers.at(-1)
  if (!top || top.classList.contains('is-zoom')) return problems
  const frame = top.getBoundingClientRect()
  const sheet = top.querySelector('.sheet').getBoundingClientRect()
  const strips = [
    { width: sheet.left - frame.left, x: (frame.left + sheet.left) / 2, y: frame.top + frame.height / 2 },
    { width: frame.right - sheet.right, x: (sheet.right + frame.right) / 2, y: frame.top + frame.height / 2 },
    { width: sheet.top - frame.top, x: frame.left + frame.width / 2, y: (frame.top + sheet.top) / 2 },
    { width: frame.bottom - sheet.bottom, x: frame.left + frame.width / 2, y: (sheet.bottom + frame.bottom) / 2 },
  ].filter((strip) => strip.width > 1)
  if (!strips.length) return problems
  const background = getComputedStyle(top).backgroundColor
  const what = layers.length > 1 ? 'the window under the top window' : 'the screen beside the window'
  if (background !== scrim) problems.push(`${what} is not dimmed (${background})`)
  for (const strip of strips) if (document.elementFromPoint(strip.x, strip.y) !== top) problems.push(`the dimming top layer is not on top at ${Math.round(strip.x)}, ${Math.round(strip.y)}`)
  return problems
}

/**
 * Review round 6: no text of the open window runs into another text: every line of a text node, measured as the
 * browser draws it, apart from the lines of every other text node.
 */
function textOverlapProblems() {
  const problems = []
  const lines = []
  for (const body of document.querySelectorAll('#game .sheet-layer:not([inert]) .window-body')) {
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode
      if (!text.textContent.trim() || text.parentElement.closest('.visually-hidden')) continue
      if (getComputedStyle(text.parentElement).visibility === 'hidden') continue
      const range = document.createRange()
      range.selectNodeContents(text)
      for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) lines.push({ text, rect })
    }
  }
  for (const [index, first] of lines.entries()) {
    for (const second of lines.slice(index + 1)) {
      if (first.text === second.text) continue
      const across = Math.min(first.rect.right, second.rect.right) - Math.max(first.rect.left, second.rect.left)
      const down = Math.min(first.rect.bottom, second.rect.bottom) - Math.max(first.rect.top, second.rect.top)
      if (across > 1 && down > 1) problems.push(`"${first.text.textContent.trim()}" runs into "${second.text.textContent.trim()}" (${Math.round(across)} × ${Math.round(down)} px)`)
    }
  }
  return [...new Set(problems)]
}

async function layoutProblems(page) {
  return page.evaluate(() => {
    const problems = []
    if (document.documentElement.scrollWidth > window.innerWidth + 1) problems.push(`page scrolls sideways (${document.documentElement.scrollWidth} > ${window.innerWidth})`)
    const game = document.getElementById('game').getBoundingClientRect()
    // Targets in layout pixels: the panel scales the whole frame down to fit the window (fitDevice).
    const scale = game.width / document.getElementById('game').offsetWidth
    for (const node of document.querySelectorAll('#game *')) {
      if (node instanceof SVGElement && node.tagName !== 'svg') continue
      if (node.closest('.visually-hidden')) continue
      const rect = node.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue
      if (rect.right > game.right + 1 || rect.left < game.left - 1) problems.push(`${node.className || node.tagName} sticks out sideways`)
      const style = getComputedStyle(node)
      if (['auto', 'scroll'].includes(style.overflowX) && node.scrollWidth > node.clientWidth + 1) problems.push(`${node.className} scrolls sideways`)
    }
    for (const control of document.querySelectorAll('#game button, #game a')) {
      if (control.closest('[inert]')) continue
      // After the answer the choices are disabled, not targets; the short landscape frame shrinks the unmarked ones.
      if (control.matches('[data-state="result"] .choice:disabled')) continue
      const rect = control.getBoundingClientRect()
      if (rect.width === 0) continue
      if (rect.width / scale < 43.5 || rect.height / scale < 43.5) problems.push(`target ${control.className || control.textContent.trim()} is ${Math.round(rect.width / scale)} × ${Math.round(rect.height / scale)}`)
    }
    return [...new Set(problems)]
  })
}

async function openPage(browser, url, viewport, colorScheme = 'light') {
  const context = await browser.newContext({ viewport, colorScheme })
  const page = await context.newPage()
  const outside = []
  const errors = []
  page.on('request', (request) => {
    if (!request.url().startsWith('file:') && !request.url().startsWith('data:')) outside.push(request.url())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(url)
  await page.waitForLoadState('load')
  return { context, page, outside, errors }
}

/** M3, M4, M5, M6: a new player's first Lehká game with four right answers, the flag question third. */
async function firstGame(browser, name) {
  const { context, page, outside, errors } = await openPage(browser, fullUrl, { width: 375, height: 812 })
  expect(await page.evaluate(() => document.activeElement === document.body), `${name}: no focus ring on "Hrát" after load (V18)`)
  expect((await page.textContent('.title-play')).trim() === 'Hrát · Lehká', `${name}: title offers "Hrát · Lehká"`)
  expect((await page.textContent('.title-progress')).includes('0/20'), `${name}: title shows postcards 0/20`)
  await page.click('[data-action="levels"]')
  const levelsText = await page.textContent('.level-list')
  expect(levelsText.includes('Odemkne se za Lehkou hru s 1 ★') && levelsText.includes('Odemkne se za Těžkou hru se 2 ★'), `${name}: locks with conditions on levels`)
  expect(levelsText.includes('25 s na otázku · kolo 1 · 0 z 80'), `${name}: Lehká shows time and round progress`)
  await page.click('.window-bar [data-action="home"]')
  await page.click('[data-action="play"]')
  await stopClock(page)
  const flights = []
  let correctCount = 0
  for (let index = 0; index < 10; index++) {
    const current = await currentStop(page)
    const title = (await page.textContent('.play-title')).trim()
    const hidden = current.id === 'PAR02' || current.id === 'P01'
    expect(title === (hidden ? `${index + 1}/10` : `${cityName(current.city)} · ${index + 1}/10`), `${name}: header of question ${index + 1} is "${title}"`)
    const visible = await playTextOutsideChoices(page)
    expect(!visible.includes(current.choices[current.correct]), `${name}: ${current.id} names its answer before the result`)
    if (hidden) {
      expect(index === 2, `${name}: the flag question is third`)
      expect(!visible.includes(cityName(current.city)), `${name}: ${current.id} names its city before the result`)
      await page.click('[data-action="pause"]')
      const pauseText = await page.textContent('.sheet')
      expect(!pauseText.includes(cityName(current.city)), `${name}: pause names the city of the flag question`)
      const pauseWays = await page.evaluate(() => [...document.querySelectorAll('.sheet button')].map((button) => button.getAttribute('aria-label') ?? button.textContent.trim()))
      expect(pauseWays.join() === 'Pokračovat ve hře,Úvod,Pokračovat,Nastavení', `${name}: pause has today's bar, × and Úvod, over Pokračovat and Nastavení: ${pauseWays}`)
      // ×, Escape and Pokračovat all go back to the same question.
      for (const [way, resume] of [
        ['×', () => page.click('.sheet .window-bar [data-focus-id="bar-close"]')],
        ['Escape', () => page.keyboard.press('Escape')],
        ['Pokračovat', () => page.click('.sheet [data-focus-id="pause-continue"]')],
      ]) {
        if (!(await page.$('.sheet'))) await page.click('[data-action="pause"]')
        await resume()
        const back = await page.evaluate(() => ({ sheet: !!document.querySelector('.sheet'), title: document.querySelector('.play-title')?.textContent.trim(), state: document.querySelector('.play')?.dataset.state }))
        expect(!back.sheet && back.title === `${index + 1}/10` && back.state === 'question', `${name}: ${way} in the pause returns to the same question (${JSON.stringify(back)})`)
      }
      // Úvod in the pause saves the game and leaves; the game continues at the same question, its city still hidden.
      await page.click('[data-action="pause"]')
      await page.click('.sheet .window-home')
      expect((await page.textContent('.title-play')).trim() === `Pokračovat · Lehká ${index + 1}/10`, `${name}: Úvod in the pause saves the game and goes to the title`)
      await page.click('[data-action="continue"]')
      expect((await page.textContent('.play-title')).trim() === `${index + 1}/10`, `${name}: the saved game continues at the same question`)
    }
    const right = index < 4
    await answer(page, right, { useKey: index === 0 })
    if (right) correctCount += 1
    if (hidden) expect((await page.textContent('.play-title')).includes(cityName(current.city)), `${name}: the city shows with the result of the flag question`)
    const verdict = (await page.textContent('.result-verdict')).trim()
    expect(verdict === (right ? 'Správně!' : 'Tentokrát ne'), `${name}: verdict "${verdict}"`)
    expect((await page.textContent('.result-sentence')).trim() === current.sentence, `${name}: sentence after ${current.id}`)
    if (index === 1) {
      await page.click('[data-action="next"]')
      await page.waitForSelector('.flight')
      const flagFlight = await page.evaluate(() => ({ unknown: !!document.querySelector('.flight-unknown'), names: [...document.querySelectorAll('.flight-name')].map((node) => node.textContent) }))
      expect(flagFlight.unknown && flagFlight.names.length === 1, `${name}: flight to the flag question ends at a question mark without a name (${flagFlight.names})`)
      await page.waitForSelector('.flight', { state: 'detached' })
      continue
    }
    if (index < 9) flights.push(await next(page))
  }
  expect(flights.every((time) => time >= 380 && time < 900), `${name}: flights take about 400 ms (${flights.join(', ')})`)
  await page.click('[data-action="next"]')
  await page.waitForSelector('.summary-screen')
  const summary = await page.textContent('.summary')
  expect(summary.includes(`${correctCount}/10`), `${name}: summary score ${correctCount}/10`)
  expect(summary.includes('1 ze 3 hvězd'), `${name}: four right answers give 1 ★`)
  expect(summary.includes('Odemčeno: Těžká'), `${name}: four right answers unlock Těžká`)
  // V10: on the narrowest phone the unlock icon stays at the start of its text, not alone at the edge.
  await page.setViewportSize({ width: 320, height: 568 })
  const unlock = await page.evaluate(() => {
    const icon = document.querySelector('.summary-unlocked-icon').getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(document.querySelector('.summary-unlocked-text > span'))
    const words = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.left >= icon.right - 1)
    const first = words[0]
    return { gap: first ? first.left - icon.right : Infinity, sameLine: first ? first.top < icon.bottom && first.bottom > icon.top : false }
  })
  expect(unlock.sameLine && unlock.gap <= 12, `${name}: the unlock icon stays beside its text at 320 × 568 (${JSON.stringify(unlock)})`)
  await page.setViewportSize({ width: 375, height: 812 })
  expect((await page.textContent('.summary-stats')).includes('Nejlepší série odpovědí4'), `${name}: best streak 4`)
  expect(!(await page.textContent('.summary-stats')).includes('Hvězdy'), `${name}: the stars are not repeated as a row (V9)`)
  expect((await page.$$('.result-city')).length === 10, `${name}: ten cities in the summary`)
  await page.click('.window-bar [data-action="home"]')
  expect((await page.textContent('.title-progress')).includes('★ 1'), `${name}: the star shows on the title`)
  await page.click('[data-action="map"]')
  await page.click('.city-row[data-city="rome"]')
  expect((await page.$$('.tile[data-tile="correct"]')).length === 1, `${name}: Rome's detail shows its one right answer`)
  await page.click('.tile[data-tile="correct"]')
  expect((await page.textContent('.review-answer')).includes('Koloseum'), `${name}: the played tile shows the answer`)
  expect((await page.$$('span.tile[data-tile="unplayed"]')).length === 9, `${name}: unplayed tiles cannot be opened`)
  // Nested windows: × goes back one level at a time, Úvod straight to the title.
  await page.click('.sheet-layer:last-child [data-focus-id="bar-close"]')
  expect((await page.$$('.sheet')).length === 1 && (await page.isVisible('.city-detail')), `${name}: × of the question detail goes back to the city`)
  await page.click('.sheet [data-focus-id="bar-close"]')
  expect(!(await page.$('.sheet')) && (await page.isVisible('.map-layout')), `${name}: × of the city goes back to the map`)
  await page.click('.city-row[data-city="rome"]')
  await page.click('.tile[data-tile="correct"]')
  await page.click('.sheet-layer:last-child .window-home')
  expect(!(await page.$('.sheet')) && (await page.isVisible('.title')), `${name}: Úvod of the question detail goes to the title`)
  expect(outside.length === 0, `${name}: requests outside the repository: ${outside.join(', ')}`)
  expect(errors.length === 0, `${name}: errors ${errors.join(' | ')}`)
  expect((await page.evaluate(() => localStorage.length)) === 0, `${name}: nothing in localStorage`)
  await context.close()
}

/** M6: a first Lehká game with three right answers does not unlock Těžká. M4: reduced motion has no flight. */
async function weakGame(browser, name) {
  const { context, page } = await openPage(browser, fullUrl, { width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.click('[data-action="play"]')
  await stopClock(page)
  let flights = 0
  for (let index = 0; index < 10; index++) {
    await answer(page, index < 3)
    if (index < 9) flights += (await next(page)) > 0 ? 1 : 0
  }
  expect(flights === 0, `${name}: reduced motion replaces the flight`)
  await page.click('[data-action="next"]')
  const summary = await page.textContent('.summary')
  expect(summary.includes('3/10') && !summary.includes('Odemčeno'), `${name}: three right answers do not unlock Těžká`)
  await page.click('[data-action="levels"]')
  expect((await page.textContent('.level-list')).includes('Odemkne se za Lehkou hru s 1 ★'), `${name}: Těžká stays locked`)
  await context.close()
}

/** M2, M8, M9: the returning player continues a saved game, plays today's daily challenge and sees it everywhere. */
async function returningPlayer(browser, name) {
  const { context, page, errors } = await openPage(browser, fullUrl, { width: 375, height: 812 })
  await preset(page, 'returning')
  expect((await page.textContent('.title-play')).trim() === 'Pokračovat · Těžká 4/10', `${name}: title offers to continue the saved game`)
  await page.click('[data-action="continue"]')
  expect((await page.textContent('.play-title')).includes('4/10'), `${name}: the saved game continues at question 4`)
  await page.click('[data-action="leave"]')
  expect((await page.textContent('.title-play')).includes('Pokračovat'), `${name}: × saves the game`)
  const before = await page.textContent('.title-progress')
  await page.click('[data-action="collection"]')
  expect((await page.textContent('.postcard-card[data-city="prague"]')).includes('čeká na pohlednici'), `${name}: Prague waits for its postcard`)
  expect(await page.isVisible('.postcard-card[data-city="prague"] .card-tag'), `${name}: the waiting card shows its tag`)
  expect(!(await page.textContent('.collection')).includes('bronz'), `${name}: the collection does not speak of bronze (V19)`)
  await page.click('.postcard-card[data-city="london"]')
  expect((await page.textContent('.card-detail')).includes('Tahle zastávka tě ještě čeká.'), `${name}: London's Expert postcard keeps its sentence`)
  await page.click('.sheet [data-focus-id="bar-close"]')
  expect(!(await page.$('.sheet')) && (await page.isVisible('.collection')), `${name}: × of the card goes back one level to the collection`)
  await page.click('.postcard-card[data-city="london"]')
  await page.click('.sheet .window-home')
  expect(await page.isVisible('.title'), `${name}: Úvod of the card goes to the title`)
  await page.click('[data-action="collection"]')
  await page.click('.postcard-card[data-city="dublin"]')
  expect((await page.textContent('.card-detail')).includes(data.stops.DUB10.sentence), `${name}: Dublin's played Expert postcard shows its sentence`)
  await page.keyboard.press('Escape')
  await page.click('.window-bar [data-action="home"]')
  await page.click('[data-action="map"]')
  const copenhagenBefore = await page.textContent('.city-row[data-city="copenhagen"] .city-count')
  await page.click('.window-bar [data-action="home"]')
  await page.click('[data-action="daily"]')
  expect((await page.textContent('.daily')).includes('5 otázek · 5 měst'), `${name}: daily overview`)
  await page.click('[data-action="daily-start"]')
  await stopClock(page)
  const slots = []
  for (let index = 0; index < 5; index++) {
    slots.push((await page.textContent('.difficulty')).trim())
    const timer = (await page.textContent('.timer-seconds')).trim()
    slots.push(timer)
    const current = await answer(page, true)
    expect(current.id === ['CPH02', 'LIS03', 'VIE06', 'HEL07', 'MAD09'][index], `${name}: daily question ${index + 1}`)
    if (index < 4) await next(page)
  }
  expect(slots.join() === 'Lehká,25 s,Lehká,25 s,Těžká,20 s,Těžká,20 s,Expert,18 s', `${name}: daily slots ${slots.join()}`)
  await page.click('[data-action="next"]')
  expect((await page.textContent('.summary')).includes('5/5') && (await page.textContent('.summary')).includes('4 dny'), `${name}: daily result with the streak`)
  expect((await page.$$('.summary .primary')).length === 1 && (await page.textContent('.summary .primary')).trim() === 'Pokračovat · Těžká 4/10', `${name}: the daily result leads on to the saved game (V11)`)
  await page.click('.window-bar [data-action="home"]')
  await page.click('[data-action="daily"]')
  const done = await page.textContent('.daily')
  expect(done.includes('Dnešní výzva je hotová') && done.includes('Dnes, 30. listopadu'), `${name}: daily done today`)
  expect((await page.$$('.daily .result-city')).length === 5 && (await page.$$('.daily .primary')).length === 1, `${name}: done today shows the five cities and one way on (V11)`)
  await page.click('.window-bar [data-action="home"]')
  expect((await page.textContent('.title-progress')) !== before, `${name}: the title totals change after the daily challenge`)
  await page.click('[data-action="map"]')
  const copenhagenAfter = await page.textContent('.city-row[data-city="copenhagen"] .city-count')
  expect(Number.parseInt(copenhagenAfter) === Number.parseInt(copenhagenBefore) + 1, `${name}: the daily answer shows on the map (${copenhagenBefore} → ${copenhagenAfter})`)
  expect(errors.length === 0, `${name}: errors ${errors.join(' | ')}`)
  await context.close()
}

/** Windows, the map zoom, the confirmation before a new game and the clock running out. */
async function interactions(browser, name, { clock }) {
  const { context, page, errors } = await openPage(browser, fullUrl, { width: 375, height: 812 })
  await preset(page, 'returning')
  await page.click('[data-action="levels"]')
  await page.click('[data-action="level-play"][data-level="L"]')
  expect((await page.textContent('.sheet')).includes('Zahodit rozehranou hru?'), `${name}: a new game asks before it discards the saved one`)
  await page.click('[data-focus-id="confirm-keep"]')
  expect(await page.evaluate(() => document.activeElement.dataset.focusId === 'level-L'), `${name}: focus returns to the level after the window closes`)
  await page.click('[data-action="level-play"][data-level="L"]')
  await page.click('[data-action="discard-start"]')
  expect((await page.textContent('.difficulty')).trim() === 'Lehká', `${name}: discard and start opens a Lehká game`)
  await page.click('.zoom-button')
  expect(await page.isVisible('.zoom-art'), `${name}: the scene enlarges`)
  await page.keyboard.press('Escape')
  expect(!(await page.isVisible('.zoom-art')), `${name}: Escape closes the enlarged scene`)
  const questionTitle = await page.textContent('.play-title')
  await page.click('.zoom-button')
  await page.click('.sheet [data-focus-id="bar-close"]')
  expect(!(await page.isVisible('.zoom-art')) && (await page.textContent('.play-title')) === questionTitle, `${name}: × of the enlarged scene returns to the question`)
  await page.click('.zoom-button')
  await page.click('.sheet .window-home')
  expect((await page.textContent('.title-play')).trim().startsWith('Pokračovat · Lehká'), `${name}: Úvod of the enlarged scene saves the game and goes to the title`)
  await page.click('[data-action="continue"]')
  expect((await page.textContent('.play-title')) === questionTitle, `${name}: the game continues at the same question`)
  await page.click('[data-action="fifty"]')
  expect((await page.$$('.choice.is-removed')).length === 2, `${name}: 50:50 takes away two choices`)
  const before = Number.parseInt(await page.textContent('.timer-seconds'))
  await page.click('[data-action="extra"]')
  expect(Number.parseInt(await page.textContent('.timer-seconds')) >= before + 9, `${name}: +10 s adds time`)
  await page.click('[data-action="leave"]')
  await page.click('[data-action="map"]')
  const cluster = await page.$('.map-cluster')
  if (cluster) {
    await cluster.click()
    expect(await page.isVisible('.map-zoom-out'), `${name}: a group zooms the map in`)
    expect((await page.$$('.map-label')).length > 0, `${name}: zoomed in, the cities have names`)
    expect((await page.evaluate(barProblems)).length === 0 && !(await page.$('.window-bar .map-zoom-out')), `${name}: zoomed in, the bar stays × / Mapa / Úvod`)
    await page.click('.map-zoom-out')
    expect(!(await page.$('.map-zoom-out')), `${name}: Oddálit shows the whole map again`)
  }
  if (clock) {
    await page.click('.window-bar [data-action="home"]')
    await page.click('[data-action="continue"]')
    await page.waitForSelector('.play[data-state="result"]', { timeout: 45000 })
    expect((await page.textContent('.result-verdict')).includes('Čas vypršel'), `${name}: the clock runs out to "Čas vypršel"`)
  }
  expect(errors.length === 0, `${name}: errors ${errors.join(' | ')}`)
  await context.close()
}

const screens = [
  ['title', async () => {}],
  ['levels', (page) => jump(page, 'levels')],
  ['confirm', (page) => page.click('[data-action="level-play"][data-level="L"]')],
  ['question', (page) => jump(page, 'question')],
  ['result', (page) => jump(page, 'result')],
  ['result-wrong', async (page) => {
    await jump(page, 'question')
    await answer(page, false)
  }],
  ['flight-flag', async (page) => {
    await jump(page, 'flag')
    await page.evaluate(() => {
      document.querySelector('[data-action="next"]').click()
    })
    await page.waitForSelector('.flight')
    await page.waitForTimeout(250)
  }],
  ['flag-question', async (page) => {
    await page.waitForSelector('.flight', { state: 'detached' })
  }],
  ['pause', (page) => jump(page, 'pause')],
  ['summary', async (page) => {
    await jump(page, 'summary')
    await page.waitForTimeout(700)
  }],
  ['map', (page) => jump(page, 'map')],
  ['city', (page) => jump(page, 'city')],
  ['review', (page) => jump(page, 'review')],
  ['collection', (page) => jump(page, 'collection')],
  ['card-waiting', (page) => jump(page, 'cardWaiting')],
  ['card-expert', (page) => jump(page, 'cardExpert')],
  ['card-complete', (page) => jump(page, 'cardComplete')],
  ['daily', (page) => jump(page, 'daily')],
  ['daily-question', (page) => jump(page, 'dailyPlay')],
  // The third daily question is VIE06, a placeholder scene with its description under it.
  ['placeholder-question', async (page) => {
    for (let step = 0; step < 2; step++) {
      await answer(page, true)
      await next(page)
    }
  }],
  ['daily-result', async (page) => {
    await jump(page, 'dailyResult')
    await page.waitForTimeout(700)
  }],
]

/** Opens an element's box and the box it has to stay inside, both in page pixels. */
const boxes = `
  const box = (node) => node.getBoundingClientRect()
  const inside = (inner, outer, slack = 1) => inner.left >= outer.left - slack && inner.right <= outer.right + slack && inner.top >= outer.top - slack && inner.bottom <= outer.bottom + slack
  const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
`

/** What each screen must keep at every size, on top of layoutProblems: the fixes of the visual review (V1–V20b). */
const screenChecks = {
  // V17: each title total stays whole on its line.
  title: () => `
    const problems = []
    const progress = [...document.querySelectorAll('.title-progress li')]
    if (progress.some((item) => item.getClientRects().length > 1 || item.scrollWidth > item.clientWidth + 1)) problems.push('a title total breaks')
    return problems`,
  // V5: the level declined with "hru".
  confirm: () => `
    const text = document.querySelector('.sheet').textContent
    const problems = []
    if (!text.includes('rozehranou těžkou hru') || !text.includes('začít lehkou hru')) problems.push('confirm text: ' + text.trim())
    if (/(lehká|těžká|expert) hru/i.test(text)) problems.push('level not declined')
    return problems`,
  // V1, V13: the whole result in view: verdict, sentence and Next, the choice keeps its number.
  result: () => resultInView,
  'result-wrong': () => resultInView,
  // V2, V14: the flight's map, line, marks and names inside the area under the bar; names at --text-small.
  'flight-flag': () => `${boxes}
    const area = box(document.querySelector('.flight'))
    const problems = []
    for (const mark of document.querySelectorAll('.flight-city, .flight-name, .flight-unknown, .flight-line')) if (!inside(box(mark), area, 2)) problems.push(mark.getAttribute('class') + ' outside the flight')
    for (const name of document.querySelectorAll('.flight-name')) if (Math.abs(box(name).height - 17) > 4) problems.push('name ' + Math.round(box(name).height) + ' px high')
    if (!document.querySelector('.flight-unknown')) problems.push('no question mark')
    const mark = box(document.querySelector('.flight-unknown text'))
    if (!document.elementFromPoint(mark.left + mark.width / 2, mark.top + mark.height / 2)?.closest('.flight-unknown')) problems.push('question mark covered')
    return problems`,
  // V4: "Další hra" in view without scrolling, the new pieces as thumbnails smaller than the score.
  summary: () => `${boxes}
    const problems = []
    const next = document.querySelector('[data-action="next-game"]')
    if (!inside(box(next), view)) problems.push('Další hra below the fold')
    const score = parseFloat(getComputedStyle(document.querySelector('.summary-score-value')).fontSize)
    for (const city of document.querySelectorAll('.new-item-city')) if (parseFloat(getComputedStyle(city).fontSize) >= score / 1.4) problems.push('new piece as large as the score')
    if (document.querySelector('.summary-stats').textContent.includes('Hvězdy')) problems.push('stars repeated as a row')
    // N4: one goal of the collection per line.
    const goals = [...document.querySelectorAll('.goal-list li')]
    if (new Set(goals.map((goal) => Math.round(box(goal).top))).size !== goals.length) problems.push('goals share a line')
    for (const goal of goals) if (box(goal).height > parseFloat(getComputedStyle(goal).lineHeight) * 1.5) problems.push('goal breaks: ' + goal.textContent)
    return problems`,
  // V3, V15: most cities on their own, groups in words, marks inside the map.
  map: () => `${boxes}
    const problems = []
    const frame = box(document.querySelector('#map-frame'))
    const single = document.querySelectorAll('.map-point:not(.map-cluster)').length
    const least = innerWidth >= 375 && innerHeight >= 568 ? 10 : 5
    if (single < least) problems.push(single + ' cities on their own, expected ' + least)
    for (const group of document.querySelectorAll('.map-group')) if (!/^[0-9]+ (města|měst)$/.test(group.textContent)) problems.push('group "' + group.textContent + '"')
    for (const mark of document.querySelectorAll('#map-frame :is(.map-dot, .map-pips, .map-group)')) if (!inside(box(mark), frame)) problems.push('mark outside the map')
    for (const pip of document.querySelectorAll('.map-pip')) if (box(pip).width < 7.5) problems.push('stamp dot ' + box(pip).width + ' px')
    if (!document.querySelector('.map-key')) problems.push('no legend')
    return [...new Set(problems)]`,
  // V7: four tiles of a level in one row; V20b: the stamp lines with their conditions.
  city: () => `
    const problems = []
    for (const row of document.querySelectorAll('.tile-row')) if (new Set([...row.querySelectorAll('.tile')].map((tile) => Math.round(tile.getBoundingClientRect().top))).size > 1) problems.push('tiles wrap')
    if (document.querySelectorAll('.sheet .stamp-line-condition').length !== 3) problems.push('stamp lines without conditions')
    ${stampStateOnItsLine}
    return problems`,
  'card-waiting': () => `const problems = []; ${stampStateOnItsLine}; return problems`,
  'card-expert': () => `const problems = []; ${stampStateOnItsLine}; return problems`,
  'card-complete': () => `const problems = []; ${stampStateOnItsLine}; return problems`,
  // V6: every slot holds its level and time.
  daily: () => `${boxes}
    const problems = []
    for (const slot of document.querySelectorAll('.daily-slots li')) {
      if (slot.scrollWidth > slot.clientWidth + 1) problems.push('slot overflows')
      for (const part of slot.children) if (!inside(box(part), box(slot), 0)) problems.push(part.textContent + ' sticks out of its slot')
    }
    if (!document.querySelector('.daily-date').textContent.startsWith('Dnes, ')) problems.push('date')
    // N6: Start in view without scrolling, pinned with the shadow while the overview continues under it.
    const start = document.querySelector('.daily .window-actions .primary')
    if (!inside(box(start), view)) problems.push('Start below the fold')
    const body = document.querySelector('.daily-screen .window-body')
    if (body.scrollHeight > body.clientHeight + 1 && body.scrollTop + body.clientHeight < body.scrollHeight - 1 && !start.parentElement.classList.contains('has-more')) problems.push('no shadow over Start while the overview continues')
    return problems`,
}

/** N3: the state of each stamp (získáno, 1/2) stays whole on the line of the stamp's name. */
const stampStateOnItsLine = `
    for (const line of document.querySelectorAll('.sheet .stamp-line')) {
      const name = line.querySelector('.stamp-line-name').getBoundingClientRect()
      const count = line.querySelector('.stamp-line-count')
      const state = count.getBoundingClientRect()
      if (count.getClientRects().length > 1 || state.height > name.height * 1.5 || state.top >= name.bottom || state.bottom <= name.top || state.left < name.right) problems.push('stamp state off its name line: ' + line.textContent.trim())
    }`

/** The visible part of the scroller after an answer and the lines of the sentence after the answer. */
const resultArea = `${boxes}
  const scroller = [...document.querySelectorAll('.panel, .play-main')].find((node) => ['auto', 'scroll'].includes(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight + 1)
  const row = document.querySelector('.action-row')
  const pinned = getComputedStyle(row).position === 'sticky'
  const frame = scroller ? box(scroller) : view
  const visible = { left: Math.max(0, frame.left), right: Math.min(innerWidth, frame.right), top: Math.max(0, frame.top), bottom: Math.min(innerHeight, frame.bottom) }
  const range = document.createRange()
  range.selectNodeContents(document.querySelector('.result-sentence'))
  // One box per line of the sentence, so a line beside Next and a line under it are told apart.
  const sentenceLines = [...range.getClientRects()].reduce((lines, rect) => {
    const line = lines.find((other) => Math.abs(other.top - rect.top) < 2)
    if (line) Object.assign(line, { left: Math.min(line.left, rect.left), right: Math.max(line.right, rect.right), bottom: Math.max(line.bottom, rect.bottom) })
    else lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom })
    return lines
  }, [])
`

/** Review round 4: how many lines of the sentence after the answer are whole in view, out of how many. */
const sentenceLinesInView = `${resultArea}
  return { lines: sentenceLines.length, inView: sentenceLines.filter((line) => line.top >= visible.top - 1 && line.bottom <= visible.bottom + 1).length }`

/**
 * N1, review round 3: after an answer the marked choices whole with their ✓ and × badges, the verdict on its own line
 * and Next beside it, all in the visible part of the scroller (above a pinned result row in portrait). The sentence
 * may continue under the bottom edge only with the has-more shade over it.
 */
const resultInView = `${resultArea}
  const problems = []
  const overChoices = pinned ? { ...visible, bottom: Math.min(visible.bottom, box(row).top) } : visible
  const marked = [...document.querySelectorAll('.choice.is-correct, .choice.is-wrong')]
  if (!marked.some((choice) => choice.classList.contains('is-correct'))) problems.push('no correct choice marked')
  for (const choice of marked) {
    const mark = choice.querySelector('.choice-mark')
    const whole = [box(choice), box(mark)].reduce((all, part) => ({ left: Math.min(all.left, part.left), right: Math.max(all.right, part.right), top: Math.min(all.top, part.top), bottom: Math.max(all.bottom, part.bottom) }))
    const label = (choice.classList.contains('is-correct') ? 'correct' : 'chosen') + ' choice ' + choice.querySelector('.choice-label').textContent
    if (!inside(whole, overChoices)) problems.push(label + ' not whole in view (' + Math.round(whole.top) + '–' + Math.round(whole.bottom) + ' in ' + Math.round(overChoices.top) + '–' + Math.round(overChoices.bottom) + ')')
    if (!choice.querySelector('.choice-key') || getComputedStyle(choice.querySelector('.choice-key')).display === 'none') problems.push(label + ' lost its number')
  }
  const verdict = box(document.querySelector('.result-verdict'))
  const next = box(document.querySelector('.next'))
  const sentence = box(document.querySelector('.result-sentence'))
  if (!inside(verdict, visible)) problems.push('verdict not in view')
  if (!inside(next, visible)) problems.push('Next not in view')
  if (next.left < verdict.right) problems.push('Next not beside the verdict')
  if (sentence.top < verdict.bottom - 1) problems.push('verdict not on its own line')
  if (sentenceLines.some((line) => line.right > next.left && line.bottom > next.top && line.top < next.bottom)) problems.push('sentence runs under Next')
  if (sentence.top < visible.top - 1) problems.push('sentence starts above the edge')
  const continues = scroller && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1
  const shaded = pinned ? row.classList.contains('has-more') : document.querySelector('.panel').classList.contains('has-more')
  if (sentence.bottom > visible.bottom + 1 && !(continues && shaded)) problems.push('sentence cut without the has-more shade')
  if (continues && !shaded) problems.push('panel continues without the has-more shade')
  return problems`

const screensWithoutBar = new Set(['title', 'question', 'result', 'result-wrong', 'flight-flag', 'flag-question', 'daily-question', 'placeholder-question'])

const viewports = [
  [320, 568],
  [375, 812],
  [568, 320],
  [1440, 900],
]

/**
 * Review round 3: every result of every question the levels play, each answered right, wrong (the choice farthest from
 * the correct one) and by the clock running out, with 50:50 on the first wrong answer of each game. A fake clock runs
 * the time out. The bar of each level's summary is checked on the way. Daily questions are the same stops, on the
 * same screen.
 */
async function allResults(browser, name, [width, height]) {
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto(fullUrl)
  const size = `${name} ${width}×${height}`
  const modes = ['correct', 'wrong', 'timeout']
  const seen = new Map()
  const failing = new Set()
  let results = 0
  let fifties = 0
  let sentenceWhole = 0
  let shades = 0
  const sentenceCut = new Set()
  const sentenceFirstLineOnly = []
  for (const level of ['L', 'T', 'E']) {
    const stops = Object.values(data.stops).filter((stop) => !stop.leftOut && stop.level === level)
    const done = () => stops.every((stop) => seen.get(stop.id)?.size === 3)
    if (level === 'L') await page.click('[data-action="play"]')
    else {
      await page.click('[data-action="levels"]')
      await page.click(`[data-action="level-play"][data-level="${level}"]`)
    }
    for (let games = 0; !done() && games < 40; games++) {
      let fiftyUsed = false
      for (let index = 0; index < 10; index++) {
        const current = await currentStop(page)
        const modesSeen = seen.get(current.id) ?? new Set()
        seen.set(current.id, modesSeen)
        const mode = modes.find((candidate) => !modesSeen.has(candidate)) ?? 'correct'
        modesSeen.add(mode)
        if (mode === 'timeout') await page.clock.runFor((current.level === 'L' ? 25 : current.level === 'T' ? 20 : 18) * 1000 + 300)
        else {
          let choice = mode === 'correct' ? current.correct : current.correct < 2 ? 3 : 0
          if (mode === 'wrong' && !fiftyUsed) {
            fiftyUsed = true
            fifties += 1
            await page.click('[data-action="fifty"]')
            const left = await page.$$eval('.choice:not(.is-removed)', (nodes) => nodes.map((node) => Number(node.dataset.choice)))
            choice = left.find((candidate) => candidate !== current.correct)
          }
          await page.click(`.choice[data-choice="${choice}"]`)
        }
        await page.waitForSelector('.play[data-state="result"]')
        const problems = await page.evaluate(`(() => {${resultInView}})()`)
        problems.push(...(await layoutProblems(page)))
        problems.push(...(await page.evaluate(pinnedRowProblems)))
        if (await page.$('#game .panel.has-more')) shades += 1
        results += 1
        if (width === 568 && height === 320) {
          const lines = await page.evaluate(`(() => {${sentenceLinesInView}})()`)
          if (lines.inView === lines.lines) sentenceWhole += 1
          else {
            sentenceCut.add(current.id)
            if (lines.inView <= 1) sentenceFirstLineOnly.push(`${current.id} ${mode} ${lines.inView}/${lines.lines}`)
          }
        }
        if (problems.length) {
          failing.add(current.id)
          expect(false, `${size} result of ${current.id} (${mode}): ${problems.join('; ')}`)
        }
        await page.click('[data-action="next"]')
      }
      await page.waitForSelector('.summary-screen')
      const bar = await page.evaluate(barProblems)
      expect(bar.length === 0, `${size} summary of ${level}: ${bar.join('; ')}`)
      if (!done()) await page.click('[data-action="next-game"]')
    }
    const missing = stops.filter((stop) => seen.get(stop.id)?.size !== 3).map((stop) => stop.id)
    expect(missing.length === 0, `${size}: ${level} questions without all three answers: ${missing.join(', ')}`)
    await page.click('[data-action="home"]')
  }
  expect(errors.length === 0, `${size}: errors ${errors.join(' | ')}`)
  notes.push(`${size}: ${results} results of ${seen.size} questions checked (${fifties} after 50:50), ${failing.size} questions failing`)
  if (width === 568 && height === 320) {
    expect(shades > 0, `${size}: the has-more shade of the panel measured where the sentence is cut (${shades} results)`)
    expect(sentenceFirstLineOnly.length === 0, `${size}: at least two lines of a cut sentence after the answer in view: ${sentenceFirstLineOnly.join(', ')}`)
    notes.push(`${size}: the sentence after the answer whole in view in ${sentenceWhole} of ${results} results (cut in some result of ${sentenceCut.size} questions), at most its first line in ${sentenceFirstLineOnly.length}${sentenceFirstLineOnly.length ? ': ' + sentenceFirstLineOnly.join(', ') : ''}`)
  }
  await context.close()
}

/**
 * R2, N2: the names of every flight in four Lehká games lie whole in the flight's area at every size, the flights to
 * and from Reykjavík and Helsinky among them; the flight to the flag question ends with the question mark on top.
 * Review round 6: also in the panel's phone preview scaled to fit a 1024 × 768 window.
 */
async function flightNames(browser, name, save) {
  const frames = [...viewports.map(([width, height]) => ({ width, height, url: fullUrl, size: `${width}×${height}` })), { width: 1024, height: 768, url: pageUrl, preview: 'phone' }]
  for (const frame of frames) {
    const { width, height } = frame
    const { context, page } = await openPage(browser, frame.url, { width, height })
    let size = frame.size
    if (frame.preview) {
      await page.click(`[data-preview="${frame.preview}"]`)
      await twoFrames(page)
      const scale = await page.evaluate(() => document.getElementById('device').getBoundingClientRect().width / document.getElementById('device').offsetWidth)
      size = `${width}×${height} ${frame.preview} preview at ${Math.round(scale * 100)} %`
      expect(scale < 0.999, `${name} ${size}: the flight names are checked in a scaled frame`)
    }
    await page.click('[data-action="play"]')
    await stopClock(page)
    const edges = new Set()
    for (let index = 0; index < 40; index++) {
      await answer(page, true)
      if (index % 10 === 9) {
        await page.click('[data-action="next"]')
        await page.click('[data-action="next-game"]')
        continue
      }
      await page.click('[data-action="next"]')
      await page.waitForSelector('.flight')
      const flight = await page.evaluate(() => {
        const box = (node) => node.getBoundingClientRect()
        const area = box(document.querySelector('.flight svg'))
        const clip = box(document.querySelector('.flight'))
        const names = [...document.querySelectorAll('.flight-name')].map((text) => ({ text: text.textContent, rect: box(text) }))
        const outside = names.filter(({ rect }) => rect.left < area.left - 1 || rect.right > area.right + 1 || rect.top < clip.top + 2 || rect.bottom > clip.bottom - 2)
        return { names: names.map(({ text }) => text), outside: outside.map(({ text, rect }) => `${text} ${Math.round(rect.left)}–${Math.round(rect.right)} in ${Math.round(area.left)}–${Math.round(area.right)}`) }
      })
      expect(flight.outside.length === 0, `${name} ${size}: flight names cut: ${flight.outside.join('; ')}`)
      for (const [position, cityName] of flight.names.entries()) {
        for (const edge of ['Reykjavík', 'Helsinky']) {
          if (cityName !== edge) continue
          const key = `${position === 0 ? 'from' : 'to'} ${edge}`
          if (save && !frame.preview && !edges.has(key)) await page.screenshot({ path: join(screensDir, `flight-${position === 0 ? 'from' : 'to'}-${edge === 'Reykjavík' ? 'reykjavik' : 'helsinki'}.${width}x${height}.jpg`), quality: 85 })
          edges.add(key)
        }
      }
      await page.waitForSelector('.flight', { state: 'detached' })
    }
    for (const key of ['from Reykjavík', 'to Reykjavík', 'from Helsinky', 'to Helsinky']) expect(edges.has(key), `${name} ${size}: a flight ${key} was checked`)
    // The flag flight: on every frame the question mark is the topmost thing at its centre.
    await preset(page, 'returning')
    await jump(page, 'flag')
    const covered = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const frames = []
          document.querySelector('[data-action="next"]').click()
          const look = () => {
            const mark = document.querySelector('.flight-unknown text')
            if (!mark) return resolve(frames)
            const rect = mark.getBoundingClientRect()
            const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
            frames.push(!!top?.closest('.flight-unknown'))
            requestAnimationFrame(look)
          }
          requestAnimationFrame(look)
        }),
    )
    expect(covered.length > 3 && covered.every(Boolean), `${name} ${size}: the question mark stays visible to the end of the flag flight (${covered.filter((seen) => !seen).length} of ${covered.length} frames covered)`)
    await context.close()
  }
}

/** M11: every screen of the returning player at the four sizes, without sideways overflow and with 44 px targets. */
async function layouts(browser, name, save) {
  for (const [width, height] of viewports) {
    const { context, page, errors } = await openPage(browser, fullUrl, { width, height })
    await preset(page, 'returning')
    await stopClock(page)
    for (const [screen, open] of screens) {
      await open(page)
      await page.waitForTimeout(80)
      const problems = await layoutProblems(page)
      if (screenChecks[screen]) problems.push(...(await page.evaluate(`(() => {${screenChecks[screen]()}})()`)))
      // The arbiter's decision: every window has today's bar, at every size including the floating sheet.
      problems.push(...(await page.evaluate(barProblems)))
      problems.push(...(await page.evaluate(scrimProblems)))
      if (!screensWithoutBar.has(screen) && !(await page.$('#game .window-bar'))) problems.push('no window bar')
      expect(problems.length === 0, `${name} ${width}×${height} ${screen}: ${problems.join('; ')}`)
      if (save) await page.screenshot({ path: join(screensDir, `${screen}.${width}x${height}.jpg`), quality: 85 })
    }
    expect(errors.length === 0, `${name} ${width}×${height}: errors ${errors.join(' | ')}`)
    await context.close()
  }
}

/**
 * Review rounds 6 and 7: the windows over a screen in the short landscape frames from 640 px wide, where the city
 * detail and the card detail lay the card beside the tiles, and in the desktop preview, in the full frame and in the
 * panel's previews, scaled or not. Every screen of the returning player: the layout as in layouts, the dimmed screen
 * beside a window in every preview, and no text running into other text in the city detail, the review and the card
 * details.
 */
async function windowsOverScreens(browser, name) {
  const frames = [
    { width: 640, height: 360, url: fullUrl },
    { width: 844, height: 390, url: fullUrl },
    ...['phone', 'landscape', 'desktop'].map((preview) => ({ width: 1280, height: 720, url: pageUrl, preview })),
    { width: 1024, height: 768, url: pageUrl, preview: 'landscape' },
    // Review round 7: the question detail over the city detail in the desktop preview, scaled and full size.
    { width: 1024, height: 768, url: pageUrl, preview: 'desktop' },
    { width: 1440, height: 900, url: pageUrl, preview: 'desktop' },
  ]
  const detailScreens = new Set(['city', 'review', 'card-waiting', 'card-expert', 'card-complete'])
  for (const frame of frames) {
    const { width, height } = frame
    const { context, page, errors } = await openPage(browser, frame.url, { width, height })
    let size = `${width}×${height}`
    if (frame.preview) {
      await page.click(`[data-preview="${frame.preview}"]`)
      await twoFrames(page)
      const scale = await page.evaluate(() => document.getElementById('device').getBoundingClientRect().width / document.getElementById('device').offsetWidth)
      size += ` ${frame.preview} preview at ${Math.round(scale * 100)} %`
    }
    await preset(page, 'returning')
    await stopClock(page)
    let windowsSeen = 0
    for (const [screen, open] of screens) {
      await open(page)
      await page.waitForTimeout(80)
      const problems = await layoutProblems(page)
      problems.push(...(await page.evaluate(scrimProblems)))
      if (detailScreens.has(screen)) {
        problems.push(...(await page.evaluate(textOverlapProblems)))
        problems.push(...(await page.evaluate(`(() => {const problems = []; ${stampStateOnItsLine}; return problems})()`)))
      }
      if (await page.$('#game .sheet-layer')) windowsSeen += 1
      expect(problems.length === 0, `${name} ${size} ${screen}: ${problems.join('; ')}`)
    }
    expect(windowsSeen >= 6, `${name} ${size}: windows over a screen checked (${windowsSeen})`)
    expect(errors.length === 0, `${name} ${size}: errors ${errors.join(' | ')}`)
    await context.close()
  }
}

/** The page as Petr opens it: the panel beside the phone frame, and the light palette under a dark system scheme. */
async function overview(browser, name) {
  const { context, page } = await openPage(browser, pageUrl, { width: 1440, height: 900 })
  await page.screenshot({ path: join(screensDir, `mockup-panel.${name}.1440x900.jpg`), quality: 85 })
  await page.click('[data-preview="desktop"]')
  await page.screenshot({ path: join(screensDir, `mockup-desktop-preview.${name}.1440x900.jpg`), quality: 85 })
  await context.close()
  const dark = await openPage(browser, fullUrl, { width: 375, height: 812 }, 'dark')
  await preset(dark.page, 'returning')
  await stopClock(dark.page)
  await jump(dark.page, 'question')
  const background = await dark.page.evaluate(() => getComputedStyle(document.querySelector('.game')).backgroundColor)
  expect(background === 'rgb(255, 244, 224)', `${name}: light paper under a dark system scheme (${background})`)
  await dark.page.screenshot({ path: join(screensDir, `question.375x812.dark.${name}.jpg`), quality: 85 })
  await dark.context.close()
}

/** The panel lays the frame out again on the next frame after a switch (requestAnimationFrame), and resize observers follow. */
async function twoFrames(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

/**
 * Review round 5: every row pinned to the bottom of a scroller (the action row, Start, Další hra) sits where position:
 * sticky puts it, at its own place in the content or on the scroller's bottom edge, whichever is higher. Measured
 * against the row's place with sticky off, so a row lifted off the edge in a scaled frame shows.
 * Review round 6: the landscape panel's has-more shade (.panel.has-more::after) is pinned the same way. A pseudo-element
 * has no box a script can measure, so a stand-in with its computed position, inset, size and margins takes its place
 * at the end of the panel for the measurement. The shade shows where the sentence after the answer is cut, which the
 * games of scaledFrames do not reach in the 812 × 375 landscape preview, so allResults measures it at 568 × 320.
 */
function pinnedRowProblems() {
  const problems = []
  const pinnedBoxes = [...document.querySelectorAll('#game .action-row, #game .window-actions.is-pinned')].map((row) => ({ node: row, name: row.className }))
  for (const panel of document.querySelectorAll('#game .panel.has-more')) {
    const shade = getComputedStyle(panel, '::after')
    const standIn = document.createElement('div')
    for (const property of ['position', 'bottom', 'flex', 'height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left']) standIn.style.setProperty(property, shade.getPropertyValue(property))
    panel.append(standIn)
    pinnedBoxes.push({ node: standIn, name: 'panel has-more shade', standIn: true })
  }
  for (const { node, name, standIn } of pinnedBoxes) {
    if (node.closest('[inert]') || getComputedStyle(node).position !== 'sticky') continue
    let scroller = node.parentElement
    while (!['auto', 'scroll'].includes(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    const frame = scroller.getBoundingClientRect()
    const scale = frame.height / scroller.offsetHeight
    const edge = frame.top + (scroller.clientTop + scroller.clientHeight - parseFloat(getComputedStyle(scroller).paddingBottom)) * scale
    const pinned = node.getBoundingClientRect().bottom
    node.style.position = 'static'
    const own = node.getBoundingClientRect().bottom
    if (standIn) node.style.position = 'sticky'
    else node.style.removeProperty('position')
    const expected = Math.min(own, edge)
    if (Math.abs(pinned - expected) > 1) problems.push(`${name} ends at ${Math.round(pinned)}, not at ${Math.round(expected)} (bottom edge ${Math.round(edge)})`)
  }
  for (const { node, standIn } of pinnedBoxes) {
    if (standIn) node.remove()
  }
  return problems
}

/**
 * Review round 8: the enlarged scene, as in the game, is centred under the bar both ways and as large as the area
 * allows. The drawn square (object-fit: contain) together with the caption of a placeholder scene sits in the middle of
 * the area under the bar, and its longer side reaches the area's width less the side margins or its height less the
 * top and bottom margins (--side and --space-2 from the tokens). Measured in page pixels, so the margins are scaled
 * with the panel's frame.
 */
function zoomProblems() {
  const problems = []
  const body = document.querySelector('.sheet-layer.is-zoom .window-body')
  const art = body.querySelector('.zoom-art')
  const caption = body.querySelector('.scene-caption')
  const scale = body.getBoundingClientRect().width / body.offsetWidth
  const style = getComputedStyle(body.querySelector('.zoom-scene'))
  const side = parseFloat(style.getPropertyValue('--side')) * scale
  const edge = parseFloat(style.getPropertyValue('--space-2')) * scale
  const area = body.getBoundingClientRect()
  const box = art.getBoundingClientRect()
  const drawn = Math.min(box.width, box.height)
  const square = { left: box.left + (box.width - drawn) / 2, right: box.right - (box.width - drawn) / 2, top: box.top + (box.height - drawn) / 2 }
  const bottom = caption ? caption.getBoundingClientRect().bottom : square.top + drawn
  const round = (value) => Math.round(value)
  if (Math.abs((square.left + square.right) / 2 - (area.left + area.right) / 2) > 1.5) problems.push(`scene not centred across (${round(square.left)}–${round(square.right)} in ${round(area.left)}–${round(area.right)})`)
  if (Math.abs((square.top + bottom) / 2 - (area.top + area.bottom) / 2) > 1.5) problems.push(`scene not centred down (${round(square.top)}–${round(bottom)} in ${round(area.top)}–${round(area.bottom)})`)
  if (square.left < area.left + side - 1 || square.right > area.right - side + 1 || square.top < area.top + edge - 1 || bottom > area.bottom - edge + 1) problems.push('scene runs into the margins')
  const fillsWidth = drawn >= area.width - 2 * side - 2
  const fillsHeight = bottom - square.top >= area.height - 2 * edge - 2
  if (!fillsWidth && !fillsHeight) problems.push(`scene ${round(drawn)} px does not fill the area ${round(area.width)} × ${round(area.height)}`)
  if (body.scrollHeight > body.clientHeight + 1) problems.push('area under the bar scrolls')
  return problems
}

/**
 * Review round 8: the enlarged scene from the question, from the result and of a placeholder scene with its caption,
 * in the full frame at every checked size and in each of the panel's previews.
 */
async function zoomedScenes(browser, name) {
  const frames = [
    ...[...viewports, [640, 360], [844, 390]].map(([width, height]) => ({ width, height, url: fullUrl })),
    ...['phone', 'landscape', 'desktop'].flatMap((preview) => [
      { width: 1280, height: 720, url: pageUrl, preview },
      { width: 1440, height: 900, url: pageUrl, preview },
    ]),
  ]
  const openZoom = async (page) => {
    await page.click('#game [data-action="zoom"]:visible')
    await page.waitForSelector('.zoom-art')
    await page.evaluate(() => document.querySelector('.zoom-art').decode())
  }
  const closeZoom = async (page) => {
    await page.click('.sheet [data-focus-id="bar-close"]')
    await page.waitForSelector('.zoom-art', { state: 'detached' })
  }
  for (const frame of frames) {
    const { width, height } = frame
    const { context, page, errors } = await openPage(browser, frame.url, { width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    let size = `${width}×${height}`
    if (frame.preview) {
      await page.click(`[data-preview="${frame.preview}"]`)
      await twoFrames(page)
      size += ` ${frame.preview} preview`
    }
    await stopClock(page)
    const failing = []
    const look = async (where) => {
      await openZoom(page)
      const problems = await page.evaluate(zoomProblems)
      if (problems.length) failing.push(`${where}: ${problems.join('; ')}`)
      await closeZoom(page)
    }
    await jump(page, 'question')
    await look('question')
    await answer(page, false)
    await look('result')
    await jump(page, 'dailyPlay')
    for (let step = 0; step < 2; step++) {
      await answer(page, true)
      await next(page)
    }
    expect(await page.$('.scene-caption'), `${name} ${size}: the third daily question is a placeholder scene`)
    await look('placeholder question')
    expect(failing.length === 0, `${name} ${size} enlarged scene: ${failing.join(' | ')}`)
    expect(errors.length === 0, `${name} ${size}: errors ${errors.join(' | ')}`)
    await context.close()
  }
}

/**
 * Review round 5: in the panel's frame scaled to fit a laptop window, in Chromium and WebKit, for each preview: the
 * pinned rows on every question and result of a new player's Lehká game (all wrong, 50:50 on the first) and of the
 * returning player's Těžká game after Pokračovat, the result conditions (resultInView), the pinned Další hra of the
 * summary and the rows of the screens the panel jumps to.
 */
async function scaledFrames(browser, name) {
  const scaled = new Set()
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
    [1024, 768],
  ]) {
    for (const preview of ['phone', 'landscape', 'desktop']) {
      const { context, page, errors } = await openPage(browser, pageUrl, { width, height })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await stopClock(page)
      await page.click(`[data-preview="${preview}"]`)
      await twoFrames(page)
      const scale = await page.evaluate(() => document.getElementById('device').getBoundingClientRect().width / document.getElementById('device').offsetWidth)
      if (scale < 0.999) scaled.add(preview)
      const size = `${name} ${width}×${height} ${preview} at ${Math.round(scale * 100)} %`
      const failing = []
      const look = async (where, result) => {
        const problems = await page.evaluate(pinnedRowProblems)
        if (result) problems.push(...(await page.evaluate(`(() => {${resultInView}})()`)))
        if (problems.length) failing.push(`${where}: ${problems.join('; ')}`)
      }
      const playOut = async (label) => {
        let fiftyUsed = false
        while (await page.$('.play')) {
          const current = await currentStop(page)
          await look(`${label} ${current.id} question`, false)
          let choice = current.correct < 2 ? 3 : 0
          if (!fiftyUsed) {
            fiftyUsed = true
            await page.click('[data-action="fifty"]')
            const left = await page.$$eval('.choice:not(.is-removed)', (nodes) => nodes.map((node) => Number(node.dataset.choice)))
            choice = left.find((candidate) => candidate !== current.correct)
          }
          await page.click(`.choice[data-choice="${choice}"]`)
          await page.waitForSelector('.play[data-state="result"]')
          await look(`${label} ${current.id} result`, true)
          await page.click('[data-action="next"]')
          await page.waitForSelector('.play[data-state="question"], .summary-screen')
        }
        await look(`${label} summary`, false)
      }
      await page.click('#game [data-action="play"]')
      await playOut('Lehká')
      await preset(page, 'returning')
      await page.click('#game [data-action="continue"]')
      await playOut('Těžká after Pokračovat')
      for (const screen of ['result', 'summary', 'daily', 'dailyResult']) {
        await jump(page, screen)
        await look(`jump to ${screen}`, screen === 'result')
      }
      expect(failing.length === 0, `${size}: ${failing.join(' | ')}`)
      expect(errors.length === 0, `${size}: errors ${errors.join(' | ')}`)
      await context.close()
    }
  }
  expect(scaled.size === 3, `${name}: every preview checked in a scaled frame (${[...scaled].join(', ')})`)
}

/**
 * Review round 4: a result opened in the phone preview of the panel stays whole in view after the switch to the
 * landscape preview and back, for each question of a game answered wrong.
 */
async function previewSwitch(browser, name) {
  const { context, page, errors } = await openPage(browser, pageUrl, { width: 1600, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await stopClock(page)
  await page.click('[data-action="play"]')
  const failing = []
  for (let index = 0; index < 10; index++) {
    const current = await currentStop(page)
    await page.click(`.choice[data-choice="${current.correct < 2 ? 3 : 0}"]`)
    await page.waitForSelector('.play[data-state="result"]')
    for (const preview of ['landscape', 'phone']) {
      await page.click(`[data-preview="${preview}"]`)
      await twoFrames(page)
      const problems = await page.evaluate(`(() => {${resultInView}})()`)
      if (problems.length) failing.push(`${current.id} in ${preview}: ${problems.join('; ')}`)
    }
    await page.click('[data-action="next"]')
  }
  expect(failing.length === 0, `${name}: the result after a preview switch: ${failing.join(' | ')}`)
  expect(errors.length === 0, `${name}: preview switch errors ${errors.join(' | ')}`)
  await context.close()
}

/** Keyboard: Tab reaches the controls with a visible focus ring, Escape closes a window. */
async function keyboard(browser, name) {
  const { context, page } = await openPage(browser, fullUrl, { width: 375, height: 812 })
  // Safari moves Tab between buttons only with Option, as its default setting.
  const tab = name === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  const ring = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement)
    return { tag: document.activeElement.tagName, outline: style.outlineStyle, width: style.outlineWidth }
  })
  expect(ring.tag === 'BUTTON' && ring.outline !== 'none', `${name}: focus ring on Tab (${JSON.stringify(ring)})`)
  // Nothing has focus after load, so the first Tab lands on "Hrát" and the second on "Úrovně".
  await page.keyboard.press(tab)
  expect(await page.evaluate(() => document.activeElement.dataset.action === 'levels'), `${name}: the second Tab reaches Úrovně`)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.levels-screen')
  // Focus moves to the window's name; Úvod follows it in the bar and × sits before it, both with a visible ring.
  const barFocus = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.activeElement)
      return { id: document.activeElement.dataset.focusId, outline: style.outlineStyle, width: style.outlineWidth }
    })
  await page.keyboard.press(tab)
  const home = await barFocus()
  expect(home.id === 'bar-home' && home.outline !== 'none' && home.width !== '0px', `${name}: Tab reaches Úvod in the bar with a focus ring (${JSON.stringify(home)})`)
  await page.keyboard.press(name === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab')
  const close = await barFocus()
  expect(close.id === 'bar-close' && close.outline !== 'none' && close.width !== '0px', `${name}: Shift+Tab reaches × in the bar with a focus ring (${JSON.stringify(close)})`)
  await page.keyboard.press('Enter')
  expect(await page.isVisible('.title'), `${name}: × closes the levels by keyboard`)
  // In a floating window (the pause at 1440 × 900) the bar keeps the same ring.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.click('[data-action="play"]')
  await page.click('[data-action="pause"]')
  await page.keyboard.press(tab)
  const pauseHome = await barFocus()
  expect(pauseHome.id === 'bar-home' && pauseHome.outline !== 'none', `${name}: Tab reaches Úvod in the floating pause (${JSON.stringify(pauseHome)})`)
  await page.keyboard.press('Enter')
  expect((await page.textContent('.title-play')).trim().startsWith('Pokračovat'), `${name}: Úvod in the pause saves the game by keyboard`)
  await context.close()
}

// M10: no question the mockup plays names its answer in the question or in the scene description (alt text, caption).
for (const stop of Object.values(data.stops)) {
  if (stop.leftOut) continue
  const answerText = stop.choices[stop.correct].toLowerCase()
  expect(!stop.question.toLowerCase().includes(answerText) && !stop.scene.toLowerCase().includes(answerText), `${stop.id} names its answer before the result`)
}

if (takeScreens) mkdirSync(screensDir, { recursive: true })
for (const [name, type] of [
  ['chromium', chromium],
  ['webkit', webkit],
  ['firefox', firefox],
]) {
  const browser = await type.launch().catch((error) => {
    notRun.push(`${name}: ${error.message.split('\n').find((line) => line.includes('[err]') && !line.includes('headless')) ?? error.message.split('\n')[0]}`)
    return null
  })
  if (!browser) continue
  await firstGame(browser, name)
  await weakGame(browser, name)
  await returningPlayer(browser, name)
  await keyboard(browser, name)
  await previewSwitch(browser, name)
  await scaledFrames(browser, name)
  await windowsOverScreens(browser, name)
  await zoomedScenes(browser, name)
  await interactions(browser, name, { clock: name === 'chromium' })
  for (const viewport of name === 'chromium' ? viewports : [[568, 320]]) await allResults(browser, name, viewport)
  await flightNames(browser, name, takeScreens && name === 'chromium')
  await layouts(browser, name, takeScreens && name === 'chromium')
  if (takeScreens) await overview(browser, name)
  await browser.close()
}

console.log(`${checks} checks, ${failures.length} failed`)
for (const line of notRun) console.log(`NOT RUN ${line}`)
for (const line of notes) console.log(`NOTE ${line}`)
for (const failure of failures) console.log(`FAIL ${failure}`)
process.exitCode = failures.length ? 1 : 0
