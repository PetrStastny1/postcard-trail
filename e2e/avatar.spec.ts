import { expect, test } from '@playwright/test'
import { answer, continueGame, expectState, levelGame, seedGame, seedStorage } from './game.ts'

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
