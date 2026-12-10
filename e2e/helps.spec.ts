import { expect, test, type Page } from '@playwright/test'
import type { Locale } from '../src/content/types.ts'
import type { GameState } from '../src/game/logic/game.ts'
import type { AnalyticsEvent } from '../src/platform/types.ts'
import { closeWaitTwice, expectState, installClock, levelGame, pauseClock, recordedEvents, recordSoundOutputs, savedGame, savedSection, seedCoins, seedGame, seedStorage, startParis, stoppableAds } from './game.ts'

// The helps (brief §10): the first 50:50 and +10 s of a game are free, the later ones cost coins or a video and ask in the help window.

const paidGame = (): GameState => ({ ...levelGame(), usedLifelines: ['fiftyFifty', 'extraTime'] })

const fifty = (page: Page) => page.locator('[data-lifeline="fifty"]')
const time = (page: Page) => page.locator('[data-lifeline="time"]')
const helpWindow = (page: Page) => page.locator('dialog[open].help-window')
const payButton = (page: Page) => helpWindow(page).locator('[data-focus-id="help-pay"]')
const videoButton = (page: Page) => helpWindow(page).locator('[data-focus-id="help-video"]')
const timer = (page: Page) => page.locator('.timer-value')
/** Pays in the open window: the balance counts down (10 steps of 40 ms) and the window closes 200 ms later. */
async function payAndSettle(page: Page) {
  await payButton(page).click()
  await page.clock.runFor(1_000)
  await expect(helpWindow(page)).toHaveCount(0)
}

const eventsNamed = async (page: Page, name: AnalyticsEvent['name']) => (await recordedEvents(page)).filter((event) => event.name === name)

/** Seeds the coins and the game whose free helps are used up, and waits on its first question with the clock stopped. */
async function startPaid(page: Page, { coins = 100, search = '', locale = 'en' }: { coins?: number; search?: string; locale?: Locale } = {}) {
  await seedStorage(page, { settings: { locale } })
  if (coins > 0) await seedCoins(page, coins)
  await seedGame(page, paidGame())
  await installClock(page)
  await page.goto(`/${search}`)
  await pauseClock(page)
  await page.locator('.title-play').click()
  await page.getByRole('dialog').getByRole('button', { name: /^(Continue|Pokračovat)$/ }).click()
  await expectState(page, 'question')
}

test('the first 50:50 and +10 s are free: no price chip, no window, no coins', async ({ page }) => {
  await startParis(page, { pausedClock: true })
  await expect(fifty(page).locator('.lifeline-price')).toBeEmpty()
  await expect(time(page).locator('.lifeline-price')).toBeEmpty()
  await fifty(page).click()
  await expect(helpWindow(page)).toHaveCount(0)
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  await time(page).click()
  await expect(helpWindow(page)).toHaveCount(0)
  expect(await eventsNamed(page, 'coins_spent')).toEqual([])
})

test('a later 50:50 carries its price and opens the help window with the balance, a sentence and both ways to pay', async ({ page }) => {
  await startPaid(page)
  await expect(fifty(page).locator('.lifeline-price')).toHaveText('30')
  await expect(time(page).locator('.lifeline-price')).toHaveText('20')
  await fifty(page).click()
  await expect(helpWindow(page)).toContainText('Removes two wrong choices.')
  await expect(helpWindow(page).locator('.wallet')).toHaveText('100')
  await expect(payButton(page)).toBeEnabled()
  await expect(payButton(page)).toContainText('30')
  await expect(videoButton(page)).toHaveText('50:50 for a video')
  await expect(page.locator('.choice.is-removed')).toHaveCount(0)
})

test('paying for 50:50 removes two choices, takes 30 coins once and is tracked', async ({ page }) => {
  await startPaid(page)
  await fifty(page).click()
  await payAndSettle(page)
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  await expect(fifty(page)).toBeDisabled()
  expect(await eventsNamed(page, 'lifeline_used')).toEqual([{ name: 'lifeline_used', lifeline: 'fiftyFifty', mode: 'easy' }])
  expect(await eventsNamed(page, 'coins_spent')).toEqual([{ name: 'coins_spent', amount: 30, reason: 'help_fifty' }])
  await time(page).click()
  await expect(helpWindow(page).locator('.wallet')).toHaveText('70')
})

test('paying for +10 s adds the time and takes 20 coins', async ({ page }) => {
  await startPaid(page)
  await page.clock.runFor(5_000)
  await expect(timer(page)).toHaveText('20 s')
  await time(page).click()
  await expect(helpWindow(page)).toContainText('Adds 10 seconds')
  await payAndSettle(page)
  await expect(timer(page)).toHaveText('30 s')
  expect(await eventsNamed(page, 'coins_spent')).toEqual([{ name: 'coins_spent', amount: 20, reason: 'help_time' }])
})

test('the time stands while the help window is open', async ({ page }) => {
  await startPaid(page)
  await time(page).click()
  await page.clock.runFor(10_000)
  await page.locator('[data-focus-id="window-close"], [data-focus-id="help-back"]').first().click()
  await expect(helpWindow(page)).toHaveCount(0)
  await expect(timer(page)).toHaveText('25 s')
})

test('the payment survives a reload: the coins are gone once and the 50:50 stays used', async ({ page }) => {
  await startPaid(page)
  await fifty(page).click()
  await payAndSettle(page)
  await page.reload()
  await page.locator('.title-play').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click()
  await expectState(page, 'question')
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  // Neither offered again for free nor paid again: the used 50:50 is disabled and opens no help window.
  await expect(fifty(page)).toBeDisabled()
  await expect(fifty(page)).toHaveClass(/is-used/)
  await fifty(page).click({ force: true })
  await expect(helpWindow(page)).toHaveCount(0)
  expect(await eventsNamed(page, 'coins_spent')).toEqual([])
  await time(page).click()
  await expect(helpWindow(page).locator('.wallet')).toHaveText('70')
})

for (const locale of ['en', 'cs'] as const) {
  test(`too few coins: the main button is disabled and names what is missing in ${locale}`, async ({ page }) => {
    await startPaid(page, { coins: 29, locale })
    await fifty(page).click()
    await expect(payButton(page)).toBeDisabled()
    await expect(payButton(page)).toHaveText(locale === 'en' ? '1 coin missing' : 'Chybí 1 mince')
    await expect(videoButton(page)).toBeVisible()
    await payButton(page).click({ force: true })
    await expect(helpWindow(page)).toBeVisible()
    expect(await eventsNamed(page, 'coins_spent')).toEqual([])
  })
}

test('?ads=none: the window offers coins only and no video is offered', async ({ page }) => {
  await startPaid(page, { search: '?ads=none' })
  await fifty(page).click()
  await expect(videoButton(page)).toHaveCount(0)
  expect(await eventsNamed(page, 'rewarded_ad_offered')).toEqual([])
  await payAndSettle(page)
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
})

test('?ad=completed: the video shows a loading block, then 50:50 applies and no coins are taken', async ({ page }) => {
  await startPaid(page, { search: '?ad=completed' })
  await fifty(page).click()
  await videoButton(page).click()
  await expect(helpWindow(page)).toContainText('Loading the video…')
  await page.clock.runFor(600)
  await expect(helpWindow(page)).toHaveCount(0)
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  expect(await eventsNamed(page, 'coins_spent')).toEqual([])
  expect(await eventsNamed(page, 'rewarded_ad_offered')).toEqual([{ name: 'rewarded_ad_offered', placement: 'help_fifty' }])
  expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'help_fifty', outcome: 'completed' }])
  await time(page).click()
  await expect(helpWindow(page).locator('.wallet')).toHaveText('100')
})

test('?ad=completed: +10 s for a video adds the time', async ({ page }) => {
  await startPaid(page, { search: '?ad=completed' })
  await time(page).click()
  await videoButton(page).click()
  await page.clock.runFor(600)
  await expect(timer(page)).toHaveText('35 s')
  expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'help_time', outcome: 'completed' }])
})

for (const outcome of ['cancelled', 'unavailable'] as const) {
  test(`?ad=${outcome}: nothing is applied or charged, and the window says so`, async ({ page }) => {
    await startPaid(page, { search: `?ad=${outcome}` })
    await fifty(page).click()
    await videoButton(page).click()
    await page.clock.runFor(600)
    await expect(helpWindow(page)).toContainText('Video unavailable')
    await helpWindow(page).locator('[data-focus-id="help-back"]').click()
    await expect(helpWindow(page)).toBeVisible()
    await expect(page.locator('.choice.is-removed')).toHaveCount(0)
    expect(await eventsNamed(page, 'coins_spent')).toEqual([])
    expect(await eventsNamed(page, 'lifeline_used')).toEqual([])
    expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'help_fifty', outcome }])
  })
}

test('a video that ends the offer of the portal leaves only the coins in the help window', async ({ page }) => {
  const stopAds = await stoppableAds(page)
  await startPaid(page, { search: '?ad=unavailable' })
  await fifty(page).click()
  await videoButton(page).click()
  await stopAds()
  await page.clock.runFor(600)
  await helpWindow(page).locator('[data-focus-id="help-back"]').click()
  await expect(payButton(page)).toBeFocused()
  await expect(videoButton(page)).toHaveCount(0)
  await payAndSettle(page)
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
})

test('the Back gesture does not close the wait for the video, and the help closes as usual after it', async ({ page }) => {
  await startPaid(page, { search: '?ad=cancelled' })
  await fifty(page).click()
  await videoButton(page).click()
  const closeRequest = () => helpWindow(page).evaluate((dialog) => dialog.dispatchEvent(new Event('cancel', { cancelable: true })))
  expect(await closeRequest(), 'the browser may not close the window').toBe(false)
  await page.clock.runFor(600)
  await expect(helpWindow(page)).toContainText('Video unavailable')
  expect(await closeRequest()).toBe(true)
})

for (const help of ['fifty', 'time'] as const) {
  test(`a wait for the ${help} video that the browser closes opens again, and the watched video is rewarded`, async ({ page }) => {
    await recordSoundOutputs(page)
    await startPaid(page, { search: '?ad=completed' })
    await page.locator(`[data-lifeline="${help}"]`).click()
    await videoButton(page).click()
    await page.clock.runFor(100)
    await closeWaitTwice(page, helpWindow(page))
    // The question waits under the spot: no key answers it and no time passes.
    await page.keyboard.press('1')
    await page.clock.runFor(300)
    await expectState(page, 'question')
    await expect(timer(page)).toHaveText('25 s')
    await expect(page.getByRole('dialog')).toHaveCount(1)
    expect((await savedGame(page)).helpAttempt).not.toBeNull()
    await page.clock.runFor(200)
    await expect(helpWindow(page)).toHaveCount(0)
    if (help === 'fifty') await expect(page.locator('.choice.is-removed')).toHaveCount(2)
    else await expect(timer(page)).toHaveText('35 s')
    expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: `help_${help}`, outcome: 'completed' }])
  })
}

test('a hung wait that the browser closes keeps its way back to the question', async ({ page }) => {
  await recordSoundOutputs(page)
  await startPaid(page, { search: '?ad=interrupted' })
  await fifty(page).click()
  await videoButton(page).click()
  await page.clock.runFor(90_500)
  await closeWaitTwice(page, helpWindow(page))
  await helpWindow(page).getByRole('button', { name: 'Back to the game' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await savedGame(page)).helpAttempt).toBeNull()
  await page.clock.runFor(2_000)
  await expect(timer(page)).toHaveText('23 s')
})

test('keys 1 to 4 answer, and Escape closes the help window back to the question', async ({ page }) => {
  await startPaid(page)
  await fifty(page).click()
  await page.keyboard.press('Escape')
  await page.clock.runFor(300)
  await expect(helpWindow(page)).toHaveCount(0)
  await expect(page.locator('.choice.is-removed')).toHaveCount(0)
  await page.keyboard.press('3')
  await expectState(page, 'result')
  await expect(page.locator('.next')).toBeFocused()
})

test('the help window keeps the focus inside while Tab runs around', async ({ page }) => {
  await startPaid(page)
  await fifty(page).click()
  for (let step = 0; step < 6; step++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.closest('dialog[open]') !== null)).toBe(true)
  }
})

test('the saved wallet is untouched by a help that was not paid', async ({ page }) => {
  await startPaid(page, { coins: 100 })
  await fifty(page).click()
  await page.keyboard.press('Escape')
  const wallet = await savedSection<{ helpSpent: Record<string, number> }>(page, 'wallet')
  expect(Object.keys(wallet.helpSpent)).toEqual([])
})
