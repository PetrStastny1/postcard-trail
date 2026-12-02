import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { statSync } from 'node:fs'
import { dailyGame, expectState, levelGame, savedGame, seedGame, seededStops } from './game.ts'

// The worst case of the first download (docs/game/BRIEF.md §14) counts each music file once. On a slow network the
// player moves on while the menu track still downloads; a scene the game waits for then stops that download, which
// later asks only for the bytes it lacks (`Range`), so the file still arrives once in all.

const musicFiles = ['menu-loop-v2.mp3', 'window-seat-loop-v2.mp3'] as const
const musicFileBytes = (file: string) => statSync(new URL(`../public/music/${file}`, import.meta.url)).size

// CDP's `dataReceived` reports only the bytes handed to the page, and in the measured runs a stopped request brought
// none beyond them (0 B). The network layer may still have read one more chunk of at most 64 KiB from the socket when
// the stop arrives; on another Chromium build or under load it could be reported, so each stopped request may bring
// that much on top without the test calling it a second download.
const bytesLostPerStoppedRequest = 64 * 1024

const dailyDate = '2027-03-09'

interface Transfer {
  file: string
  range: string | undefined
  /** CDP monotonic seconds. */
  sentAt: number
  endedAt: number | undefined
  status: number | undefined
  bodyBytes: number
}

const fileOf = (url: string) => new URL(url).pathname.split('/').pop() ?? ''

/** Every music file and scene the page asks for, with its body bytes and when it started and ended. */
async function recordTransfers(page: Page): Promise<{ cdp: CDPSession; transfers: Transfer[] }> {
  const cdp = await page.context().newCDPSession(page)
  const byId = new Map<string, Transfer>()
  const transfers: Transfer[] = []
  cdp.on('Network.requestWillBeSent', ({ requestId, request, timestamp }) => {
    const file = fileOf(request.url)
    if (!request.url.includes('/music/') && !file.endsWith('.webp')) return
    const transfer: Transfer = { file, range: request.headers.Range, sentAt: timestamp, endedAt: undefined, status: undefined, bodyBytes: 0 }
    byId.set(requestId, transfer)
    transfers.push(transfer)
  })
  cdp.on('Network.responseReceived', ({ requestId, response }) => {
    const transfer = byId.get(requestId)
    if (transfer) transfer.status = response.status
  })
  cdp.on('Network.dataReceived', ({ requestId, dataLength }) => {
    const transfer = byId.get(requestId)
    if (transfer) transfer.bodyBytes += dataLength
  })
  for (const ended of ['Network.loadingFinished', 'Network.loadingFailed'] as const) {
    cdp.on(ended, ({ requestId, timestamp }) => {
      const transfer = byId.get(requestId)
      if (transfer) transfer.endedAt = timestamp
    })
  }
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  return { cdp, transfers }
}

const musicTransfers = (transfers: Transfer[]) => transfers.filter((transfer) => transfer.file.endsWith('.mp3'))

/** About 8 Mb/s from now on: the menu track takes over two seconds, so the next click comes while it downloads. */
async function slowNetwork(cdp: CDPSession) {
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: 1_000_000, uploadThroughput: 1_000_000 })
}

/** Once every file has arrived whole, no file has brought more body bytes than its size and the losses of stopped requests. */
async function expectEachMusicFileOnce(page: Page, transfers: Transfer[]) {
  const finished = (file: string) =>
    musicTransfers(transfers).some((transfer) => transfer.file === file && transfer.endedAt !== undefined && transfer.status !== undefined && transfer.bodyBytes > 0) &&
    musicTransfers(transfers).filter((transfer) => transfer.file === file && transfer.endedAt === undefined).length === 0
  await expect.poll(() => musicFiles.filter(finished), { timeout: 30_000 }).toEqual([...musicFiles])
  await page.waitForTimeout(500)
  for (const file of musicFiles) {
    const requests = musicTransfers(transfers).filter((transfer) => transfer.file === file)
    const received = requests.reduce((sum, transfer) => sum + transfer.bodyBytes, 0)
    const stopped = requests.length - 1
    const summary = requests.map((transfer) => `${transfer.range ?? 'whole'} → ${transfer.status ?? 'none'} ${transfer.bodyBytes} B`).join(', ')
    expect(received, `${file}: ${summary}`).toBeGreaterThanOrEqual(musicFileBytes(file))
    expect(received, `${file}: ${summary}`).toBeLessThanOrEqual(musicFileBytes(file) + stopped * bytesLostPerStoppedRequest)
  }
}

/** No music request runs from the moment the first scene is asked for until the preloaded one has arrived. */
function expectNoMusicDuringScenes(transfers: Transfer[], scenes: string[]) {
  const sceneTransfers = scenes.map((scene) => {
    const transfer = transfers.find((each) => each.file === scene)
    expect(transfer, `${scene} is requested`).toBeDefined()
    return transfer as Transfer
  })
  const from = Math.min(...sceneTransfers.map((transfer) => transfer.sentAt))
  const until = Math.max(...sceneTransfers.map((transfer) => transfer.endedAt ?? Number.POSITIVE_INFINITY))
  const overlapping = musicTransfers(transfers).filter((transfer) => transfer.sentAt < until && (transfer.endedAt ?? Number.POSITIVE_INFINITY) > from)
  const timeline = transfers.map((transfer) => `${transfer.file} ${transfer.range ?? 'whole'} ${((transfer.sentAt - from) * 1000).toFixed(0)}–${transfer.endedAt === undefined ? '…' : ((transfer.endedAt - from) * 1000).toFixed(0)} ms`)
  expect(overlapping, `music while ${scenes.join(' and ')} download:\n${timeline.join('\n')}`).toEqual([])
}

/** The daily challenge of the QA case: Start pressed right after Daily challenge, while the menu track downloads. */
async function startDailyAtOnce(page: Page, cdp: CDPSession) {
  await page.clock.install({ time: new Date(`${dailyDate}T10:00:00Z`) })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Daily challenge', exact: true })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await slowNetwork(cdp)
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expectState(page, 'question')
}

/** An input on the title starts the menu track, then Play starts a new game while it downloads. */
async function playDuringMenuDownload(page: Page, cdp: CDPSession, transfers: Transfer[]) {
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await slowNetwork(cdp)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(() => musicTransfers(transfers).map((transfer) => transfer.file)).toEqual(['menu-loop-v2.mp3'])
  await page.locator('.title-play').click()
  await expectState(page, 'question')
}

const sceneFile = (stopId: string) => `${stopId}.webp`

test('the daily challenge started at once loads both scenes with no music request running and gets each music file once', async ({ page }) => {
  const { cdp, transfers } = await recordTransfers(page)
  await startDailyAtOnce(page, cdp)
  const [first, preloaded] = dailyGame(dailyDate).stops.map((question) => ({ id: question.stopId }))
  await expect.poll(() => transfers.find((transfer) => transfer.file === sceneFile(preloaded.id))?.endedAt).toBeDefined()
  expectNoMusicDuringScenes(transfers, [sceneFile(first.id), sceneFile(preloaded.id)])
  await expectEachMusicFileOnce(page, transfers)
})

test('Play while the menu track downloads loads the first two scenes of the game with no music request running and gets each music file once', async ({ page }) => {
  const { cdp, transfers } = await recordTransfers(page)
  await playDuringMenuDownload(page, cdp, transfers)
  const [first, preloaded] = (await savedGame(page)).stops.map((question) => ({ id: question.stopId }))
  await expect.poll(() => transfers.find((transfer) => transfer.file === sceneFile(preloaded.id))?.endedAt).toBeDefined()
  expectNoMusicDuringScenes(transfers, [sceneFile(first.id), sceneFile(preloaded.id)])
  await expectEachMusicFileOnce(page, transfers)
})

test('a server that ignores the range sends each music file whole once, never stopped and never asked for again', async ({ page }) => {
  // The request reaches the server without its Range header, so the server answers 200 with the whole file.
  await page.route('**/music/**', (route) => {
    const headers = { ...route.request().headers() }
    delete headers.range
    return route.continue({ headers })
  })
  const { cdp, transfers } = await recordTransfers(page)
  await startDailyAtOnce(page, cdp)
  await expectEachMusicFileOnce(page, transfers)
  expect(
    musicTransfers(transfers).map((transfer) => [transfer.file, transfer.status, transfer.bodyBytes]),
    'one whole answer per file',
  ).toEqual(expect.arrayContaining(musicFiles.map((file) => [file, 200, musicFileBytes(file)])))
  expect(musicTransfers(transfers)).toHaveLength(musicFiles.length)
})

for (const [failure, blocked] of [
  ['routes that do not load', '**/src/content/routes/*.json*'],
  ['a first scene that does not load', `**/scenes/${seededStops[0].id}.webp`],
] as const) {
  test(`after ${failure} the hold ends and both music files download whole`, async ({ page }) => {
    await page.route(blocked, (route) => route.abort())
    await seedGame(page, levelGame())
    const { transfers } = await recordTransfers(page)
    await page.goto('/')
    await page.locator('.title-play').click()
    await expect(page.locator(failure.includes('route') ? '.route-error' : '.play:not(.route-error-screen)[data-state="error"]')).toBeVisible()
    await expectEachMusicFileOnce(page, transfers)
  })
}
