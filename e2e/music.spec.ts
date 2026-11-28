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
  }
}

async function recordStartedMusic(page: Page) {
  await page.addInitScript(() => {
    window.startedMusic = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const { buffer, loop, loopStart, loopEnd } = this
      if (buffer) window.startedMusic?.push({ duration: buffer.duration, loop, loopStart, loopEnd })
      return start.apply(this, args)
    }
  })
}

/** Music files the page has requested, in order. */
function recordMusicRequests(page: Page): string[] {
  const files: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.includes('/music/')) files.push(pathname.slice(pathname.lastIndexOf('/') + 1))
  })
  return files
}

/** The length in seconds of the track that started last. */
const lastStartedSeconds = (page: Page) => page.evaluate(() => window.startedMusic?.at(-1)?.duration ?? 0)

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
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click()
  await expectState(page, 'question')
  expect(requests[0]).toBe('menu-loop-v2.mp3')
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(gameSeconds, 0)

  await page.locator('[data-focus-id="play-pause"]').click()
  const startedInGame = await page.evaluate(() => window.startedMusic?.length)
  await page.locator('[data-focus-id="pause-settings"]').click()
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  expect(await page.evaluate(() => window.startedMusic?.length), 'pause and settings keep the game track playing').toBe(startedInGame)

  await page.locator('.play-bar').getByRole('button', { name: 'Save and go to Home' }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  await expect.poll(() => lastStartedSeconds(page)).toBeCloseTo(menuSeconds, 0)
  expect(requests, 'each track is downloaded once').toEqual(['menu-loop-v2.mp3', 'window-seat-loop-v2.mp3'])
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
