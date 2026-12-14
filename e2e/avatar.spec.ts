import { expect, test, type Locator } from '@playwright/test'
import { answer, continueGame, expectState, levelGame, savedSection, seedGame, seedStorage } from './game.ts'

const avatar = '.play-bar .avatar'

test('a right answer plays the clip of the avatar, which then rests on its poster, and a wrong one the facepalm', async ({ page }) => {
  await seedStorage(page, { settings: { locale: 'en', reducedMotion: false, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await expectState(page, 'question')
  await expect(page.locator(avatar)).toHaveAttribute('data-clip', 'none')
  // The avatar is a picture: it names no answer and no screen reader reads it.
  await expect(page.locator(avatar)).toHaveAttribute('aria-hidden', 'true')
  await expect(page.locator(`${avatar} .avatar-poster`)).toHaveAttribute('alt', '')

  await answer(page, 'correct')
  await expect(page.locator(avatar)).toHaveAttribute('data-clip', 'correct')
  await expect.poll(() => page.locator(`${avatar} video`).evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.2)
  await expect(page.locator(avatar)).toHaveAttribute('data-clip', 'none', { timeout: 6_000 })

  await page.locator('.next').click()
  await answer(page, 'wrong')
  await expect(page.locator(avatar)).toHaveAttribute('data-clip', 'facepalm')
})

test('with less motion the avatar keeps its poster and plays no clip', async ({ page }) => {
  await seedStorage(page, { settings: { locale: 'en', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await answer(page, 'correct')
  await page.waitForTimeout(300)
  await expect(page.locator(avatar)).toHaveAttribute('data-clip', 'none')
  expect(await page.locator(`${avatar} video`).evaluate((video: HTMLVideoElement) => ({ paused: video.paused, sources: video.querySelectorAll('source').length }))).toEqual({ paused: true, sources: 0 })
  await expect(page.locator(`${avatar} .avatar-poster`)).toBeVisible()
})

const settingsWindow = 'dialog.settings-window'
async function expectNames(medals: Locator, names: string[]) {
  await expect(medals).toHaveCount(names.length)
  for (const [index, name] of names.entries()) await expect(medals.nth(index)).toHaveAccessibleName(name)
}

const medal = (traveller: string) => `${settingsWindow} [data-focus-id="settings-avatar-${traveller}"]`

test('the eight travellers are chosen in settings: the choice plays its hat, takes the title and the game, and stays after a reload', async ({ page }) => {
  await seedStorage(page, { settings: { locale: 'en', reducedMotion: false, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await seedGame(page, levelGame())
  await page.goto('/')
  // The photographer is the default; the traveller's medal on the title leads to the choice.
  await expect(page.locator('.title-avatar .avatar')).toHaveAttribute('data-character', 'fotografka')
  await page.locator('.title-avatar').click()
  const medals = page.locator(`${settingsWindow} .traveller-choice`)
  await expect(medals).toHaveCount(8)
  await expectNames(medals, ['Photographer', 'Aviator', 'Backpacker', 'Professor', 'Lady in a Scarf', 'Wanderer', 'Silver Lady', 'Gnome'])
  await expect(page.locator(medal('fotografka'))).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator(`${settingsWindow} .setting-note`).filter({ hasText: /more travellers/i })).toHaveCount(0)
  for (const box of await medals.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect()))) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  }

  // By keyboard: the focus stays on the chosen medal when the window is drawn again, and its hat plays as a preview.
  await page.locator(medal('pilotka')).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator(medal('pilotka'))).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator(medal('pilotka'))).toBeFocused()
  await expect(page.locator(medal('fotografka'))).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator(`${settingsWindow} .setting-avatar-name`)).toHaveText('Aviator')
  const preview = page.locator(`${medal('pilotka')} .avatar`)
  await expect(preview).toHaveAttribute('data-clip', 'hat')
  await expect(page.locator(`${medal('pilotka')} video source`).first()).toHaveAttribute('src', /avatars\/pilotka\/clips\/hat\.webm$/)
  await expect.poll(() => page.locator(`${medal('pilotka')} video`).evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.2)
  // A tap on the chosen one plays the preview again.
  await expect(preview).toHaveAttribute('data-clip', 'none', { timeout: 6_000 })
  await page.locator(medal('pilotka')).click()
  await expect(preview).toHaveAttribute('data-clip', 'hat')
  expect((await savedSection<{ traveller: string }>(page, 'settings')).traveller).toBe('pilotka')

  await page.keyboard.press('Escape')
  await expect(page.locator('.title-avatar .avatar')).toHaveAttribute('data-character', 'pilotka')
  await expect(page.locator('.title-avatar .avatar-poster')).toHaveAttribute('src', /avatars\/pilotka\/clips\/poster\.webp$/)

  await page.reload()
  await expect(page.locator('.title-avatar .avatar')).toHaveAttribute('data-character', 'pilotka')
  await continueGame(page)
  await expectState(page, 'question')
  await expect(page.locator(avatar)).toHaveAttribute('data-character', 'pilotka')
  // Only the chosen traveller's clips are fetched ahead.
  await expect.poll(() => page.locator('link[rel="prefetch"][data-avatar-clip]').evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute('data-avatar-clip')))])).toEqual(['pilotka'])
  await answer(page, 'correct')
  await expect(page.locator(avatar)).toHaveAttribute('data-clip', 'correct')
  await expect(page.locator(`${avatar} video source`).first()).toHaveAttribute('src', /avatars\/pilotka\/clips\/correct\.webm$/)
  await expect.poll(() => page.locator(`${avatar} video`).evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.2)
})

test('a traveller chosen from the medal of the game bar takes the medal at once, and with less motion no preview plays', async ({ page }) => {
  await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await expectState(page, 'question')
  await page.locator('.play-bar .avatar-button').click()
  await expect(page.locator(settingsWindow)).toBeVisible()
  await expectNames(page.locator(`${settingsWindow} .traveller-choice`), ['Fotografka', 'Pilotka', 'Batůžkář', 'Profesor', 'Dáma v šátku', 'Cestovatel', 'Dáma se stříbrnými vlasy', 'Trpaslík'])
  await page.locator(medal('trpaslik')).click()
  await expect(page.locator(medal('trpaslik'))).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(300)
  await expect(page.locator(`${medal('trpaslik')} .avatar`)).toHaveAttribute('data-clip', 'none')
  expect(await page.locator(`${medal('trpaslik')} video`).evaluate((video: HTMLVideoElement) => video.querySelectorAll('source').length)).toBe(0)
  await expect(page.locator(avatar)).toHaveAttribute('data-character', 'trpaslik')
  await expect(page.locator(`${avatar} .avatar-poster`)).toHaveAttribute('src', /avatars\/trpaslik\/clips\/poster\.webp$/)
  // Nothing scrolls in the window with the eight medals.
  expect(await page.locator(`${settingsWindow} .window-body`).evaluate((body) => body.scrollHeight - body.clientHeight)).toBeLessThanOrEqual(1)
})
