import { expect, test, type Page } from '@playwright/test'
import { appearanceItems } from '../src/game/logic/appearances.ts'
import { coinBreakdown, type Wallet } from '../src/game/logic/rewards.ts'
import { recordedEvents, savedSection, seedCoins, seedGame, seedStorage, storageKey } from './game.ts'
import { expectUsableLayout } from './layout.ts'
import { continueToSummary, dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

// Easy, 8 right: 16 coins for the answers, 2 stars = 10 and the unlocked Hard = 25, so +51; a doubling adds 26. With the
// 23 coins the player had before, the balance is 74, then 100.
const earned = 51
const bonus = 26
const before = 23
const settings = (reducedMotion: boolean) => ({ locale: 'en', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion, untimed: false, shownHintIds: [] })

async function openSummary(page: Page, { search = '', coins = before, correct = 8 } = {}) {
  await seedCoins(page, coins)
  await seedGame(page, levelGameBeforeLastNext(correct))
  await page.goto(`/${search}`)
  await continueToSummary(page)
  await expect(page.locator('.summary-coins')).toBeVisible()
}

const card = (page: Page) => page.locator('.summary-coins')
const doubleButton = (page: Page) => page.locator('[data-focus-id="summary-double"]')
const waiting = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Loading the video…' })
const unavailable = (page: Page) => page.getByRole('dialog', { name: 'Video unavailable' })
const events = async (page: Page, name: string) => (await recordedEvents(page)).filter((event) => event.name === name)

/** The balance as the wallet section stores it: what every tab and a reload derive their balance from. */
async function storedBalance(page: Page): Promise<number> {
  const wallet = await savedSection<Wallet>(page, 'wallet')
  const gained = Object.values(wallet.earned).reduce((sum, coins) => sum + coinBreakdown(coins).total, 0)
  const spent = Object.values(wallet.helpSpent).reduce((sum, coins) => sum + coins, 0)
  return gained - spent
}

test.describe('the coin card', () => {
  test('shows the coins of the game, the balance and the offer to double them', async ({ page }) => {
    await openSummary(page)
    await expect(card(page).locator('.coins-sum')).toContainText(`+${earned} coins`)
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned}`)
    await expect(card(page).locator('.visually-hidden').first()).toHaveText(`+${earned} coins, You have ${before + earned} coins`)
    await expect(doubleButton(page)).toHaveText(`Double +${bonus}`)
    await expect(doubleButton(page).locator('svg')).toHaveCount(1)
    expect(await events(page, 'rewarded_ad_offered')).toEqual([{ name: 'rewarded_ad_offered', placement: 'double' }])
    expect(await events(page, 'coins_earned')).toEqual([
      { name: 'coins_earned', amount: 16, reason: 'answer' },
      { name: 'coins_earned', amount: 10, reason: 'star' },
      { name: 'coins_earned', amount: 25, reason: 'level_unlock' },
    ])
    // The summary credits nothing itself: the stored balance is what the completion saved.
    expect(await storedBalance(page)).toBe(before + earned)
  })

  test('the row toward the next reward names the cheapest item and says how many coins are missing, and is no button yet', async ({ page }) => {
    await openSummary(page, { coins: 0, correct: 4 })
    // Easy, 4 right: 8 + one star (5) + the unlocked Hard (25) = 38; the train costs 50.
    const row = card(page).locator('.reward-row')
    await expect(row).toContainText('Train')
    await expect(row).toContainText('12 coins to go')
    expect(await row.evaluate((node) => node.tagName)).toBe('DIV')
    await expect(row.locator('.reward-bar i')).toHaveCSS('width', /^(?!0px)/)
  })

  test('a player with the balance for the item sees a full bar and "it’s yours, to the shop"', async ({ page }) => {
    await openSummary(page, { coins: 100 })
    await expect(card(page).locator('.reward-row')).toContainText('it’s yours, to the shop')
    await expect(card(page).locator('.reward-row')).toHaveAttribute('data-ready', '')
  })

  test('a player who owns everything gets no such row', async ({ page }) => {
    const purchases = Object.fromEntries(appearanceItems.filter((item) => item.price > 0).map((item) => [item.id, item.price]))
    await seedCoins(page, 2000, purchases)
    await seedGame(page, levelGameBeforeLastNext(8))
    await page.goto('/')
    await continueToSummary(page)
    await expect(card(page).locator('.coins-row')).toBeVisible()
    await expect(card(page).locator('.reward-row')).toHaveCount(0)
  })

  test('the daily challenge shows the same card with its coins for the right answers only', async ({ page }) => {
    await seedCoins(page, before)
    await seedGame(page, dailyGameBeforeLastNext('2026-12-05', 3))
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await page.goto('/')
    await continueToSummary(page)
    await expect(card(page).locator('.coins-sum')).toContainText('+6 coins')
    await expect(doubleButton(page)).toHaveText('Double +6')
    await expect(page.locator('.summary-actions .summary-button.is-main')).toHaveText('Play · Easy')
    await expect(page.locator('.summary-actions .summary-button')).toHaveCount(2)
  })

  test('without ads the offer is not there and leaves no empty place', async ({ page }) => {
    await openSummary(page, { search: '?ads=none' })
    await expect(doubleButton(page)).toHaveCount(0)
    expect((await card(page).locator('.coins-action').boundingBox())?.width).toBe(0)
    expect(await events(page, 'rewarded_ad_offered')).toEqual([])
    await expectUsableLayout(page)
  })

  test('a game without right answers or stars has nothing to double', async ({ page }) => {
    await openSummary(page, { correct: 0 })
    await expect(card(page).locator('.coins-sum')).toContainText('+0 coins')
    await expect(doubleButton(page)).toHaveCount(0)
  })
})

test('when the store refuses the coins, the summary shows the balance the session really has', async ({ page }) => {
  await seedCoins(page, before)
  await seedGame(page, levelGameBeforeLastNext(8))
  await page.goto('/')
  await page.locator('.title-play').click()
  await page.getByRole('dialog').locator('.sheet-body .primary').click()
  await page.evaluate((key) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === key) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      setItem.call(this, name, value)
    }
  }, storageKey('wallet'))
  await page.locator('.next').click()
  await expect(card(page)).toBeVisible()
  // The save keeps the refused section in memory, so the session reads back what it earned, not the stale stored 'before'.
  await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned}`)
  await expect(card(page).locator('.coins-sum')).toContainText(`+${earned} coins`)
})

test.describe('doubling with a rewarded video', () => {
  test('?ad=completed: the screen is blocked while the video loads, then the numbers double once and Next game has the focus', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await doubleButton(page).click()
    await expect(waiting(page)).toBeVisible()
    // Nothing on the keyboard acts while the spot has no result.
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    await expect(waiting(page)).toBeVisible()
    await expect(waiting(page)).toHaveCount(0)
    await expect(card(page).locator('.coins-doubled')).toHaveText('Doubled')
    await expect(card(page).locator('.coins-sum')).toContainText(`+${earned + bonus} coins`)
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned + bonus}`)
    await expect(card(page).locator('[role="status"]')).toHaveText(`Doubled. +${earned + bonus} coins, You have ${before + earned + bonus} coins`)
    await expect(doubleButton(page)).toHaveCount(0)
    await expect(page.locator('[data-focus-id="summary-next"]')).toBeFocused()
    expect(await events(page, 'rewarded_ad_offered')).toHaveLength(1)
    expect(await events(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'double', outcome: 'completed' }])
    expect((await events(page, 'coins_earned')).at(-1)).toEqual({ name: 'coins_earned', amount: bonus, reason: 'double' })
    expect(await storedBalance(page)).toBe(before + earned + bonus)
  })

  test('the doubled coins are stored once: after a reload the balance is the same and the offer is gone', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await page.reload()
    await expect(page.locator('.title-play')).toBeVisible()
    expect(await storedBalance(page)).toBe(before + earned + bonus)
    const wallet = await savedSection<Wallet>(page, 'wallet')
    expect(Object.values(wallet.earned).filter((coins) => coins.doubled)).toHaveLength(1)
  })

  test('?ad=duplicate: a repeated result adds the coins once', async ({ page }) => {
    await openSummary(page, { search: '?ad=duplicate' })
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await page.waitForTimeout(300)
    expect(await storedBalance(page)).toBe(before + earned + bonus)
    expect(await events(page, 'coins_earned')).toHaveLength(4)
  })

  test('a double click asks for one video only', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await doubleButton(page).evaluate((button: HTMLElement) => {
      button.click()
      button.click()
    })
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    expect(await events(page, 'rewarded_ad_outcome')).toHaveLength(1)
    expect(await storedBalance(page)).toBe(before + earned + bonus)
  })

  for (const outcome of ['cancelled', 'unavailable'] as const) {
    test(`?ad=${outcome}: nothing is added, the window says so and the offer stays`, async ({ page }) => {
      await openSummary(page, { search: `?ad=${outcome}` })
      await doubleButton(page).click()
      await expect(unavailable(page)).toBeVisible()
      await expect(unavailable(page)).toContainText('Nothing was added.')
      await unavailable(page).locator('[data-focus-id="help-back"]').click()
      await expect(unavailable(page)).toHaveCount(0)
      await expect(doubleButton(page)).toBeFocused()
      await expect(card(page).locator('.coins-sum')).toContainText(`+${earned} coins`)
      expect(await storedBalance(page)).toBe(before + earned)
      expect(await events(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'double', outcome }])
      expect((await events(page, 'coins_earned')).filter((event) => event.name === 'coins_earned' && event.reason === 'double')).toEqual([])
    })
  }

  test('?ad=late: a completed result that comes after the cancelled one changes nothing', async ({ page }) => {
    await openSummary(page, { search: '?ad=late' })
    await doubleButton(page).click()
    await expect(unavailable(page)).toBeVisible()
    await page.waitForTimeout(2600)
    expect(await storedBalance(page)).toBe(before + earned)
    await expect(unavailable(page)).toBeVisible()
    expect(await events(page, 'rewarded_ad_outcome')).toHaveLength(1)
  })

  test('a game another tab doubled already shows the stored coins and adds nothing', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    // The other tab stored the doubling meanwhile.
    await page.evaluate((key) => {
      const stored = JSON.parse(localStorage.getItem(key) as string) as { data: { earned: Record<string, { doubled: boolean }> } }
      for (const coins of Object.values(stored.data.earned)) coins.doubled = true
      localStorage.setItem(key, JSON.stringify(stored))
    }, 'postcard-trail:wallet')
    const stored = await storedBalance(page)
    await doubleButton(page).click()
    await expect(waiting(page)).toHaveCount(0)
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    expect(await storedBalance(page)).toBe(stored)
    expect(await events(page, 'coins_earned')).toHaveLength(3)
  })
})

test.describe('motion', () => {
  test('with reduced motion the numbers are final at once', async ({ page }) => {
    await seedStorage(page, { settings: settings(true) })
    await openSummary(page, { search: '?ad=completed' })
    await expect(card(page).locator('.coins-sum')).toContainText(`+${earned} coins`)
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned}`)
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await expect(card(page).locator('.coins-sum')).toContainText(`+${earned + bonus} coins`)
  })

  test('without it the numbers run up from zero to the final ones, and a reader has the final ones all along', async ({ page }) => {
    await seedStorage(page, { settings: settings(false) })
    await openSummary(page)
    await expect(card(page).locator('.visually-hidden').first()).toHaveText(`+${earned} coins, You have ${before + earned} coins`)
    await expect(card(page).locator('.coins-sum b')).toContainText(`+${earned} coins`, { timeout: 5000 })
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned}`)
  })
})

test.describe('the layout of each frame', () => {
  const frames = [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
    { width: 1077, height: 606 },
    { width: 821, height: 462 },
    { width: 844, height: 390 },
    { width: 568, height: 320 },
  ] as const
  for (const frame of frames) {
    test(`${frame.width} × ${frame.height}: nothing scrolls, Next game is in view, no control is under 44 px`, async ({ page }) => {
      await page.setViewportSize(frame)
      await seedStorage(page, { settings: settings(true), 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'] })
      await openSummary(page)
      await expect(page.locator('.summary-gain')).toHaveCount(1)
      const body = page.locator('.summary-body')
      expect(await body.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(16)
      await expect(page.locator('[data-focus-id="summary-next"]')).toBeInViewport({ ratio: 1 })
      await expect(doubleButton(page)).toBeInViewport({ ratio: 1 })
      await expectUsableLayout(page)
    })
  }

  test('on a phone the ten cities are two columns of five, and only one button is yellow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openSummary(page)
    const tops = await page.locator('.summary-city').evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)))
    expect(tops[5]).toBe(tops[0])
    expect(tops[1]).toBeGreaterThan(tops[0])
    const yellow = await page.locator('.summary-screen button').evaluateAll((buttons) => buttons.filter((button) => getComputedStyle(button).backgroundColor === 'rgb(255, 200, 61)').length)
    expect(yellow).toBe(1)
  })

  test('on a computer the cities are a wall of five by two', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openSummary(page)
    const tops = await page.locator('.summary-city').evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)))
    expect(new Set(tops.slice(0, 5)).size).toBe(1)
    expect(tops[5]).toBeGreaterThan(tops[0])
    await expect(page.locator('.coins-why')).toHaveText('Answers and stars 26 · unlock 25')
  })

  test('the double button is mist and never green, and the "Doubled" tag is', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await expect(doubleButton(page)).toHaveCSS('background-color', 'rgb(238, 244, 249)')
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toHaveCSS('color', 'rgb(29, 107, 69)')
  })
})
