import { expect, test, type Page, type Request, type Response } from '@playwright/test'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { build, preview, type PreviewServer, type Rolldown } from 'vite'
import type { GameState } from '../src/game/logic/game.ts'
import { catalog, correctChoice, readRoute, stopById, storageKey } from './game.ts'

// D4, brief §14: the production build served by `vite preview`, as a portal or GitHub Pages would serve it.

const repoRoot = path.resolve(import.meta.dirname, '..')
const maxStartBytes = 1_250_000
// Brief §14: CrazyGames takes at most 250 MB in 1500 files; Poki and CrazyGames want the first download below 8 MB.
const maxBuildBytes = 250_000_000
const maxBuildFiles = 1500
const maxFirstQuestionBytes = 8_000_000
// The preview looks for a port from the one after the dev server's, so worktrees with their own E2E_PORT never meet.
// It is not strict: on Linux that port lies in the ephemeral range, where any open client connection may hold it.
const previewPort = Number(process.env.E2E_PORT ?? '43301') + 1
const base = '/postcard-trail/'

let origin = ''
let outDir = ''
let server: PreviewServer | undefined
/** Built file names of the route files, by city ID. */
const routeChunks = new Map<string, string>()

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  test.setTimeout(120_000)
  outDir = mkdtempSync(path.join(tmpdir(), 'postcard-trail-dist-'))
  const result = (await build({ root: repoRoot, logLevel: 'silent', build: { outDir, emptyOutDir: true } })) as Rolldown.RolldownOutput
  for (const city of catalog.cities) {
    const routeModule = path.join(repoRoot, 'src/content/routes', `${city.id}.json`)
    // Each route is fetched as its own JSON file (src/content/index.ts).
    const file = result.output.find((output): output is Rolldown.OutputAsset => output.type === 'asset' && output.originalFileNames.some((name) => path.resolve(repoRoot, name) === routeModule))
    if (!file) throw new Error(`No file holds the ${city.id} route.`)
    routeChunks.set(city.id, file.fileName)
  }
  server = await preview({ root: repoRoot, logLevel: 'silent', build: { outDir }, preview: { host: '127.0.0.1', port: previewPort, strictPort: false } })
  const address = server.httpServer.address()
  if (address === null || typeof address === 'string') throw new Error('The preview server listens on no TCP port.')
  origin = `http://127.0.0.1:${address.port}`
})

test.afterAll(async () => {
  await server?.close()
  if (outDir) rmSync(outDir, { recursive: true, force: true })
})

/** Measurements go to the test output and the report. */
function report(line: string) {
  test.info().annotations.push({ type: 'performance', description: line })
  process.stdout.write(`${line}\n`)
}

const kilobytes = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`

function directoryFiles(directory: string) {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .map((file) => statSync(path.join(directory, file)))
    .filter((stats) => stats.isFile())
}

function directoryBytes(directory: string): number {
  return directoryFiles(directory).reduce((total, stats) => total + stats.size, 0)
}

/** Every request the page makes, by path below the base. */
function recordRequests(page: Page): string[] {
  const paths: string[] = []
  page.on('request', (request) => paths.push(new URL(request.url()).pathname.replace(base, '')))
  return paths
}

/**
 * Resolves once no request has been open for 500 ms, as Playwright's `networkidle` would, but at any point of the
 * page's life: that load state is reached once per document and never waited for again.
 */
function trackNetwork(page: Page): () => Promise<void> {
  let open = 0
  let lastChange = Date.now()
  const change = (step: number) => () => {
    open += step
    lastChange = Date.now()
  }
  page.on('request', change(1))
  page.on('requestfinished', change(-1))
  page.on('requestfailed', change(-1))
  return () => expect.poll(() => open === 0 && Date.now() - lastChange >= 500, { message: 'the network goes quiet', intervals: [100] }).toBe(true)
}

const routeRequests = (paths: string[]) => [...routeChunks].filter(([, file]) => paths.includes(file)).map(([cityId]) => cityId)
const sceneRequests = (paths: string[]) => [...new Set(paths.filter((file) => file.startsWith('scenes/') && file.endsWith('.webp')).map((file) => path.basename(file, '.webp')))].sort()

test('the start payload of the title stays within 1250 kB gzip, the build within 250 MB and 1500 files, and no route or scene loads', async ({ page }) => {
  const responses: Response[] = []
  page.on('response', (response) => responses.push(response))
  const paths = recordRequests(page)
  await page.goto(`${origin}${base}`)
  await expect(page.locator('[data-focus-id="title-play"]')).toBeVisible()
  await page.waitForLoadState('networkidle')

  // Everything the title fetched, each body gzipped as a static host would send it.
  let startBytes = 0
  for (const response of responses) {
    const body = await response.body()
    const gzipped = gzipSync(body).length
    startBytes += gzipped
    report(`  ${new URL(response.url()).pathname}: ${kilobytes(body.length)}, gzip ${kilobytes(gzipped)}`)
  }
  report(`start payload: ${responses.length} files, gzip ${kilobytes(startBytes)} of ${kilobytes(maxStartBytes)}`)
  expect(startBytes).toBeLessThanOrEqual(maxStartBytes)
  expect(routeRequests(paths)).toEqual([])
  expect(sceneRequests(paths)).toEqual([])
  expect(paths.filter((file) => file.includes('placeholders.json'))).toEqual([])
  // Of the title's illustrations only the first is part of the start; the others come while it holds.
  expect(paths.filter((file) => file.startsWith('title/'))).toEqual(['title/CPH06.webp'])

  const buildBytes = directoryBytes(outDir)
  const buildFiles = directoryFiles(outDir).length
  report(`whole build: ${kilobytes(buildBytes)} of ${kilobytes(maxBuildBytes)}, ${buildFiles} of ${maxBuildFiles} files`)
  expect(buildBytes).toBeLessThanOrEqual(maxBuildBytes)
  expect(buildFiles).toBeLessThanOrEqual(maxBuildFiles)

  // The entry module the HTML names carries the catalog (with each city's postcard sentence) but nothing else of any
  // route: no question, choice, feedback or scene description. The postcard sentence is the feedback of its stop, and
  // a sentence may name a choice, so a text the catalog holds itself is left out. So are two-letter choices (metro
  // lines M1–M4), which any minified code contains.
  const html = readFileSync(path.join(outDir, 'index.html'), 'utf8')
  const entry = html.match(/<script type="module"[^>]*src="([^"]+)"/)?.[1]
  expect(entry).toBeDefined()
  const entryCode = readFileSync(path.join(outDir, (entry ?? '').replace(base, '')), 'utf8')
  expect(entryCode).toContain(catalog.cities[0].name.en)
  const routeTexts = catalog.cities.flatMap((city) =>
    readRoute(city.id).stops.flatMap((stop) =>
      [stop.question, stop.feedback, stop.sceneAlt, ...stop.choices.map((choice) => choice.label)].flatMap((text) => [text.en, text.cs]),
    ),
  )
  expect(routeTexts.length).toBe(catalog.cities.length * 10 * 7 * 2)
  const catalogTexts = catalog.cities.flatMap((city) => [city.name.en, city.name.cs, city.postcard.sentence.en, city.postcard.sentence.cs])
  const routeOnly = routeTexts.filter((text) => text.length > 2 && !catalogTexts.some((catalogText) => catalogText.includes(text)))
  report(`route texts checked against the entry chunk: ${routeOnly.length} of ${routeTexts.length}`)
  expect(routeOnly.filter((text) => entryCode.includes(text) || entryCode.includes(JSON.stringify(text).slice(1, -1)))).toEqual([])
})

test('the title fetches each later illustration while the one before it holds, and moves on once it is decoded', async ({ page }) => {
  // Paused from the start, the title's time moves only by `runFor`; a running clock counted the load of the page too,
  // which on a busy machine took the 3 s of the first half-hold past the first look below.
  const start = Date.now()
  await page.clock.install({ time: start })
  await page.clock.pauseAt(start)
  const paths = recordRequests(page)
  await page.goto(`${origin}${base}`)
  await expect(page.locator('[data-focus-id="title-play"]')).toBeVisible()
  const titleShots = () => paths.filter((file) => file.startsWith('title/'))
  await page.clock.runFor(2_900)
  expect(titleShots()).toEqual(['title/CPH06.webp'])
  // Halfway through the first hold the second illustration is fetched, and shown at the end of the hold.
  await page.clock.runFor(200)
  await expect.poll(titleShots).toEqual(['title/CPH06.webp', 'title/LIS08.webp'])
  await expect(page.locator('.title-shot')).toHaveCount(2)
  await page.clock.runFor(3_000)
  await expect(page.locator('.title-shot.is-shown')).toHaveAttribute('src', /LIS08\.webp$/)
  expect(sceneRequests(paths)).toEqual([])
})

/** The saved game, read in the page as the game stored it. */
const storedGame = (page: Page): Promise<GameState> => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null').data.game, storageKey('active-game'))

/** The two largest scene files: a new game's first question and its preloaded second could be any two scenes. */
const largestTwoScenes = readdirSync(path.join(repoRoot, 'public/scenes'))
  .filter((file) => file.endsWith('.webp'))
  .map((file) => statSync(path.join(repoRoot, 'public/scenes', file)).size)
  .sort((a, b) => b - a)
  .slice(0, 2)
  .reduce((total, size) => total + size, 0)

test('everything transferred up to the first question of a new game, music and the preloaded scene included, stays below 8 MB', async ({ page }) => {
  const requests: Request[] = []
  page.on('requestfinished', (request) => requests.push(request))
  const networkQuiet = trackNetwork(page)
  await page.goto(`${origin}${base}`)
  await page.locator('[data-focus-id="title-play"]').click()
  await expect(page.locator('.play')).toHaveAttribute('data-state', 'question')
  await networkQuiet()
  const game = await storedGame(page)
  let transferred = 0
  let scenes = 0
  for (const request of requests) {
    const { responseHeadersSize, responseBodySize } = await request.sizes()
    transferred += responseHeadersSize + responseBodySize
    if (/scenes\/\w+\.webp$/.test(request.url())) scenes += responseBodySize
  }
  const paths = requests.map((request) => new URL(request.url()).pathname.replace(base, ''))
  expect(sceneRequests(paths)).toEqual([game.stops[0].stopId, game.stops[1].stopId].sort())
  expect(routeRequests(paths).sort()).toEqual(game.stops.map((question) => question.cityId).sort())
  expect(paths.filter((file) => file.startsWith('music/')).length).toBeGreaterThan(0)
  // The game is dealt at random, so the bound takes the two largest scenes of all in place of the two it loaded.
  const worstCase = transferred - scenes + largestTwoScenes
  report(`first question of a new game: ${requests.length} requests, ${kilobytes(transferred)} transferred, ${kilobytes(worstCase)} with the two largest scenes, of ${kilobytes(maxFirstQuestionBytes)}`)
  expect(worstCase).toBeLessThan(maxFirstQuestionBytes)
})

test('the routes load only when the game starts, and each question has fetched exactly the next scene', async ({ page }) => {
  const paths = recordRequests(page)
  const networkQuiet = trackNetwork(page)
  await page.goto(`${origin}${base}`)
  await expect(page.locator('[data-focus-id="title-play"]')).toBeVisible()
  expect(routeRequests(paths)).toEqual([])
  await page.locator('[data-focus-id="title-play"]').click()
  await expect(page.locator('.play')).toHaveAttribute('data-state', 'question')
  const game = await storedGame(page)
  for (let index = 0; index < 4; index++) {
    await expect(page.locator('.play')).toHaveAttribute('data-state', 'question')
    const expected = game.stops.slice(0, index + 2).map((question) => question.stopId).sort()
    await expect.poll(() => sceneRequests(paths), `scenes during question ${index + 1}`).toEqual(expected)
    if (index === 3) {
      // A preload of the question after next would come after the expected one; once nothing is loading, it is not there.
      await networkQuiet()
      expect(sceneRequests(paths), `scenes once question ${index + 1} has finished loading`).toEqual(expected)
      break
    }
    await correctChoice(page, stopById(game.stops[index].stopId)).click()
    await page.locator('.next').click()
  }
  expect(routeRequests(paths).sort()).toEqual(game.stops.map((question) => question.cityId).sort())
})

test('the daily challenge loads the routes of its five cities at Start and preloads only its own next question', async ({ page }) => {
  const today = '2026-12-05'
  await page.clock.install({ time: new Date(`${today}T08:00:00Z`) })
  const paths = recordRequests(page)
  const networkQuiet = trackNetwork(page)
  await page.goto(`${origin}${base}`)
  await page.locator('[data-focus-id="title-daily"]').click()
  await expect(page.locator('[data-focus-id="daily-start"]')).toBeVisible()
  expect(routeRequests(paths)).toEqual([])
  await page.locator('[data-focus-id="daily-start"]').click()
  await expect(page.locator('.play')).toHaveAttribute('data-state', 'question')
  const game = await storedGame(page)
  for (const [index, question] of game.stops.entries()) {
    await expect(page.locator('.play')).toHaveAttribute('data-state', 'question')
    await expect(page.locator('.play-pill')).toHaveText(new RegExp(`Question ${index + 1} of 5$`))
    // The fifth question has no next one in the challenge, so nothing more is fetched.
    const expected = game.stops.slice(0, Math.min(index + 2, 5)).map((each) => each.stopId).sort()
    await expect.poll(() => sceneRequests(paths), `scenes during question ${index + 1}`).toEqual(expected)
    if (index === 4) {
      await networkQuiet()
      expect(sceneRequests(paths), `scenes once question ${index + 1} has finished loading`).toEqual(expected)
    }
    await correctChoice(page, stopById(question.stopId)).click()
    await page.locator('.next').click()
  }
  expect(routeRequests(paths).sort()).toEqual([...new Set(game.stops.map((question) => question.cityId))].sort())
})

test('at 5 Mb/s with 100 ms round trips the title is interactive within 3 s', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 5_000_000 / 8, uploadThroughput: 5_000_000 / 8 })
  const requests = recordRequests(page)
  await page.goto(`${origin}${base}`, { waitUntil: 'commit' })
  // Measured in the page from the start of the navigation to the first frame with Play enabled and the boot screen gone.
  const interactiveMs = await page.waitForFunction(
    () => {
      const play = document.querySelector<HTMLButtonElement>('[data-focus-id="title-play"]')
      return play !== null && !play.disabled && document.getElementById('boot') === null ? performance.now() : null
    },
    undefined,
    { polling: 'raf', timeout: 15_000 },
  )
  const elapsed = Math.round(Number(await interactiveMs.jsonValue()))
  report(`interactive title at 5 Mb/s, 100 ms RTT: ${elapsed} ms after navigation start, ${requests.length} requests`)
  expect(elapsed).toBeLessThanOrEqual(3_000)
})
