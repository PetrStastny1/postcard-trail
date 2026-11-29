import { expect, test, type Page } from '@playwright/test'
import { expectState, seedStorage, storageKey } from './game.ts'

// The music runs through the browser's own Web Audio. The page only records which buffers start, read from the
// decoded buffer, so the test can tell the tracks apart by their length without changing what plays.

const menuSeconds = 143.3
const gameSeconds = 109.0

interface StartedMusic {
  duration: number
  loop: boolean
  loopStart: number
  loopEnd: number
}

declare global {
  interface Window {
    startedMusic?: StartedMusic[]
    /** Lengths of the tracks whose source was asked to stop, in order. */
    stoppedMusic?: number[]
    audioContexts?: AudioContext[]
  }
}

async function recordStartedMusic(page: Page) {
  await page.addInitScript(() => {
    window.startedMusic = []
    window.stoppedMusic = []
    window.audioContexts = []
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.stop = function (...args: Parameters<typeof stop>) {
      if (this.buffer) window.stoppedMusic?.push(this.buffer.duration)
      return stop.apply(this, args)
    }
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args)
        window.audioContexts?.push(this)
      }
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const { buffer, loop, loopStart, loopEnd } = this
      if (buffer) window.startedMusic?.push({ duration: buffer.duration, loop, loopStart, loopEnd })
      return start.apply(this, args)
    }
  })
}

const musicFile = (url: string) => {
  const { pathname } = new URL(url)
  return pathname.includes('/music/') ? pathname.slice(pathname.lastIndexOf('/') + 1) : null
}

/** Music files the page has requested, in order, aborted ones included. */
function recordMusicRequests(page: Page): string[] {
  const files: string[] = []
  page.on('request', (request) => {
    const file = musicFile(request.url())
    if (file) files.push(file)
  })
  return files
}

/** Music files the page has downloaded in full; a download aborted for the current track is not among them. */
function recordFinishedMusic(page: Page): string[] {
  const files: string[] = []
  page.on('requestfinished', (request) => {
    const file = musicFile(request.url())
    if (file) files.push(file)
  })
  return files
}

/** The length in seconds of the track that started last. */
const lastStartedSeconds = (page: Page) => page.evaluate(() => window.startedMusic?.at(-1)?.duration ?? 0)

/** Decoded `AudioBuffer`s the page still holds, counted in the heap after a garbage collection. */
async function liveAudioBuffers(page: Page): Promise<number> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  const { result: prototype } = await cdp.send('Runtime.evaluate', { expression: 'AudioBuffer.prototype' })
  if (!prototype.objectId) throw new Error('The page has no AudioBuffer prototype.')
  const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: prototype.objectId })
  if (!objects.objectId) throw new Error('The heap query returned nothing.')
  const { result } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function () { return this.length }', returnByValue: true })
  await cdp.detach()
  return Number(result.value)
}

const settingsIn = (locale: 'en' | 'cs') => ({ locale, soundEnabled: true, musicEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] })

test('no music loads before the first input; the first input loads the menu track first and plays it in a whole loop', async ({ page }) => {
  await recordStartedMusic(page)
  const requests = recordMusicRequests(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.mouse.move(10, 10)
  await page.waitForTimeout(300)
  expect(requests).toEqual([])

  await page.getByRole('button', { name: 'Settings' }).click()
  await expect.poll(() => requests).toEqual(['menu-loop-v2.mp3', 'window-seat-loop-v2.mp3'])
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
  const [menu] = await page.evaluate(() => window.startedMusic ?? [])
  expect(menu).toMatchObject({ loop: true, loopStart: 0 })
  expect(menu?.loopEnd).toBeCloseTo(menu?.duration ?? 0, 6)
  expect(await page.locator('audio').count()).toBe(0)
})

test('the game screen plays the game track and the title the menu track again', async ({ page }) => {
  await recordStartedMusic(page)
  const requests = recordMusicRequests(page)
  const downloads = recordFinishedMusic(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click()
  await expectState(page, 'question')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
  await expect.poll(() => downloads.length).toBe(2)
  expect(requests, 'the first click on Play downloads the game track first and never the menu before it').toEqual(['window-seat-loop-v2.mp3', 'menu-loop-v2.mp3'])

  await page.locator('[data-focus-id="play-pause"]').click()
  const startedInGame = await page.evaluate(() => window.startedMusic?.length)
  await page.locator('[data-focus-id="pause-settings"]').click()
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  expect(await page.evaluate(() => window.startedMusic?.length), 'pause and settings keep the game track playing').toBe(startedInGame)
  const downloadsInGame = [...downloads]

  await page.locator('.play-bar').getByRole('button', { name: 'Save and go to Home' }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
  expect(downloads, 'the menu track plays from the kept file, without a new download').toEqual(downloadsInGame)
})

for (const [locale, words] of [
  ['en', { settings: 'Settings', music: 'Music', sound: 'Sound' }],
  ['cs', { settings: 'Nastavení', music: 'Hudba', sound: 'Zvuk' }],
] as const) {
  test(`the ${words.music} switch works apart from ${words.sound}, is saved and decides whether music loads (${locale})`, async ({ page }) => {
    await seedStorage(page, { settings: settingsIn(locale) })
    await recordStartedMusic(page)
    // Without the cache every load after the reload is a request the test sees.
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    const requests = recordMusicRequests(page)
    await page.goto('/')
    await page.getByRole('button', { name: words.settings }).click()
    const music = page.getByRole('switch', { name: words.music })
    const sound = page.getByRole('switch', { name: words.sound })
    await expect(music).toBeChecked()
    await music.click()
    await expect(music).not.toBeChecked()
    await expect(sound).toBeChecked()
    await expect(music).toBeFocused()
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), storageKey('settings'))
    expect(saved).toMatchObject({ version: 1, data: { musicEnabled: false, soundEnabled: true } })

    // Requests the first page made after its first input may still finish, so the count is taken once it is quiet.
    await page.waitForLoadState('networkidle')
    const requestsBeforeReload = requests.length
    await page.reload()
    await page.getByRole('button', { name: words.settings }).click()
    await expect(music).not.toBeChecked()
    await expect(sound).toBeChecked()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(300)
    expect(requests.length, 'music saved off loads nothing after an input').toBe(requestsBeforeReload)
    expect(await page.evaluate(() => window.startedMusic?.length)).toBe(0)

    await music.click()
    await expect(music).toBeChecked()
    await expect.poll(() => requests.slice(requestsBeforeReload)).toEqual(['menu-loop-v2.mp3', 'window-seat-loop-v2.mp3'])
    await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
    await sound.click()
    await expect(sound).not.toBeChecked()
    await expect(music).toBeChecked()
  })
}

test('after trips between the title and the game the page holds only the playing track decoded', async ({ page }) => {
  await recordStartedMusic(page)
  const downloads = recordFinishedMusic(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click()
  await expectState(page, 'question')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
  await expect.poll(() => downloads.length).toBe(2)
  const downloadsBeforeTrips = [...downloads]
  for (let trip = 0; trip < 2; trip++) {
    await page.locator('.play-bar').getByRole('button', { name: 'Save and go to Home' }).click()
    await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
    await page.getByRole('button', { name: 'Continue' }).click()
    // A continued run opens in the pause.
    await page.locator('[data-focus-id="pause-continue"]').click()
    await expectState(page, 'question')
    await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
  }
  expect(await page.evaluate(() => window.startedMusic?.length), 'each trip starts its track once').toBe(5)
  // The track left behind is released once its one-second fade has ended.
  await expect.poll(() => liveAudioBuffers(page), { timeout: 10_000 }).toBe(1)
  expect(downloads, 'changing tracks needs no new download').toEqual(downloadsBeforeTrips)
})

async function homeFromGame(page: Page) {
  await page.locator('.play-bar').getByRole('button', { name: 'Save and go to Home' }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
}

/** A continued run opens in the pause. */
async function continueGame(page: Page) {
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
}

test('with the audio context suspended and its resume refused, trips hold at most two decoded tracks and then one', async ({ page }) => {
  await recordStartedMusic(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click()
  await expectState(page, 'question')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
  // As after an iOS interruption: the clock stands still and the player's inputs cannot resume it.
  await page.evaluate(async () => {
    const context = window.audioContexts?.[0]
    if (!context) throw new Error('No audio context was created.')
    await context.suspend()
    context.resume = () => Promise.resolve()
  })
  for (let trip = 0; trip < 3; trip++) {
    await homeFromGame(page)
    await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
    expect(await liveAudioBuffers(page), 'during the crossfade').toBeLessThanOrEqual(2)
    await expect.poll(() => liveAudioBuffers(page), { timeout: 5_000 }).toBe(1)
    await continueGame(page)
    await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
    expect(await liveAudioBuffers(page), 'during the crossfade').toBeLessThanOrEqual(2)
    await expect.poll(() => liveAudioBuffers(page), { timeout: 5_000 }).toBe(1)
  }
  expect(await page.evaluate(() => window.audioContexts?.[0]?.state)).toBe('suspended')
})

test('quick trips between the title and the game never hold more than two decoded tracks', async ({ page }) => {
  await recordStartedMusic(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click()
  await expectState(page, 'question')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
  const peaks: number[] = []
  for (let trip = 0; trip < 4; trip++) {
    await homeFromGame(page)
    peaks.push(await liveAudioBuffers(page))
    await continueGame(page)
    peaks.push(await liveAudioBuffers(page))
  }
  expect(Math.max(...peaks), `live decoded tracks after each change: ${peaks.join(', ')}`).toBeLessThanOrEqual(2)
  await expect.poll(() => liveAudioBuffers(page), { timeout: 5_000 }).toBe(1)
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
})

/** The first input opens Settings, so the menu downloads first and plays on the title. */
async function menuPlayingOnTitle(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
}

const musicChanges = (page: Page) => page.evaluate(() => ({ started: window.startedMusic?.length, stopped: window.stoppedMusic?.length }))

test('while a slow route loads the menu plays on unchanged; the game track starts with the game screen', async ({ page }) => {
  await recordStartedMusic(page)
  const downloads = recordFinishedMusic(page)
  await menuPlayingOnTitle(page)
  await expect.poll(() => downloads.length).toBe(2)
  await page.route('**/src/content/routes/paris.json*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2_500))
    await route.continue()
  })
  await page.getByRole('button', { name: 'Play' }).click()
  await page.waitForTimeout(2_000)
  await expect(page.locator('.play')).toHaveCount(0)
  expect(await musicChanges(page), 'no crossfade and no stop while the route loads').toEqual({ started: 1, stopped: 0 })
  await expectState(page, 'question')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)
})

test('a route that does not load while the game track still downloads leaves the menu playing, neither cut nor restarted', async ({ page }) => {
  await recordStartedMusic(page)
  const requests = recordMusicRequests(page)
  // The game file answers only after the route has failed.
  await page.route('**/music/window-seat-loop-v2.mp3', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4_000))
    await route.continue()
  })
  await menuPlayingOnTitle(page)
  await page.route('**/src/content/routes/paris.json*', (route) => route.abort())
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(page.locator('.route-error')).toBeVisible()
  expect(requests).toContain('window-seat-loop-v2.mp3')
  await page.waitForTimeout(1_500)
  expect(await musicChanges(page)).toEqual({ started: 1, stopped: 0 })
  expect(await liveAudioBuffers(page)).toBe(1)
})

test('a route that does not load leaves the menu track playing', async ({ page }) => {
  await recordStartedMusic(page)
  const downloads = recordFinishedMusic(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(() => downloads.length).toBe(2)
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
  await page.route('**/src/content/routes/paris.json*', (route) => route.abort())
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(page.locator('.route-error')).toBeVisible()
  await page.waitForTimeout(1_500)
  expect(await musicChanges(page), 'the menu is neither cut nor restarted').toEqual({ started: 1, stopped: 0 })
  expect(await liveAudioBuffers(page)).toBe(1)
})
