import { expect, test, type Page } from '@playwright/test'
import { expectState, seedStorage } from './game.ts'
import { progressWith } from './screens.ts'

// The worst case of the first download (docs/game/BRIEF.md §14) counts each music file once. On a slow network the
// player moves on while the menu track still downloads; that download must go on instead of starting again later.

const musicFiles = ['menu-loop-v2.mp3', 'window-seat-loop-v2.mp3']

interface MusicRequests {
  requested: string[]
  finished: string[]
}

function recordMusicRequests(page: Page): MusicRequests {
  const music: MusicRequests = { requested: [], finished: [] }
  const file = (url: string) => {
    const { pathname } = new URL(url)
    return pathname.includes('/music/') ? pathname.slice(pathname.lastIndexOf('/') + 1) : null
  }
  page.on('request', (request) => {
    const name = file(request.url())
    if (name) music.requested.push(name)
  })
  page.on('requestfinished', (request) => {
    const name = file(request.url())
    if (name) music.finished.push(name)
  })
  return music
}

/** About 8 Mb/s from now on: the menu track takes over two seconds, so the next click comes while it downloads. */
async function slowNetwork(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: 1_000_000, uploadThroughput: 1_000_000 })
}

/** Once both files have arrived, each was requested exactly once, aborted requests included. */
async function expectEachMusicFileOnce(page: Page, music: MusicRequests) {
  await expect.poll(() => [...music.finished].sort(), { timeout: 20_000 }).toEqual(musicFiles)
  await page.waitForTimeout(500)
  expect([...music.requested].sort(), `music requests in order: ${music.requested.join(', ')}`).toEqual(musicFiles)
}

test('the daily challenge downloads each music file once on a slow network', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-09T10:00:00Z') })
  await seedStorage(page, { progress: progressWith(1, 3) })
  const music = recordMusicRequests(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Daily challenge' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await slowNetwork(page)

  await page.getByRole('button', { name: 'Daily challenge' }).click()
  await expect.poll(() => music.requested).toEqual(['menu-loop-v2.mp3'])
  await page.getByRole('button', { name: 'Start' }).click()
  await expectState(page, 'question')
  await expectEachMusicFileOnce(page, music)
})

test('an input on the title and then Play download each music file once on a slow network', async ({ page }) => {
  const music = recordMusicRequests(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await slowNetwork(page)

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(() => music.requested).toEqual(['menu-loop-v2.mp3'])
  await page.getByRole('button', { name: 'Play' }).click()
  await expectState(page, 'question')
  await expectEachMusicFileOnce(page, music)
})
