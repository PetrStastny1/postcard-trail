import { expect, test, type Page } from '@playwright/test'
import type { Wallet } from '../src/game/logic/rewards.ts'
import { closeWaitTwice, recordedEvents, recordSoundOutputs, savedSection, seedRewards, seedStorage, stoppableAds, storageKey, storedBalance, type RewardsSeed } from './game.ts'
import { expectUsableLayout } from './layout.ts'

const today = '2026-12-10'
const morning = '2026-12-10T08:00:00Z'
const settings = (reducedMotion: boolean, locale = 'en') => ({ locale, soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion, untimed: false, shownHintIds: [] })
const claimOf = (day: number, coins: number) => ({ day, coins, video: false })

/** The title on `isoTime` for a player who started on 2026-12-01 (so this is not their first day) with the rewards given. */
async function openTitle(page: Page, rewards: RewardsSeed = {}, { search = '', isoTime = morning } = {}) {
  await seedRewards(page, { firstPlayed: '2026-12-01', ...rewards })
  await page.clock.install({ time: new Date(isoTime) })
  await page.goto(`/${search}`)
}

const reward = (page: Page) => page.getByRole('dialog', { name: 'Daily reward' })
const waiting = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Loading the video…' })
const unavailable = (page: Page) => page.getByRole('dialog', { name: 'Video unavailable' })
const claim = (page: Page) => page.locator('[data-focus-id="daily-claim"]')
const video = (page: Page) => page.locator('[data-focus-id="daily-video"]')
const events = async (page: Page, name: string) => (await recordedEvents(page)).filter((event) => event.name === name)
const dailyClaims = async (page: Page) => (await savedSection<Wallet>(page, 'wallet')).dailyClaims

test.describe('when the window opens', () => {
  test('the first day of playing never opens it, a player who never played has none either', async ({ page }) => {
    await openTitle(page, { firstPlayed: today })
    await expect(page.locator('.title-play')).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await events(page, 'rewarded_ad_offered')).toEqual([])
  })

  test('a player with no save at all sees the title and no window', async ({ page }) => {
    await page.clock.install({ time: new Date(morning) })
    await page.goto('/')
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('the 2nd day opens it by itself over the title, the base on the focused main button', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' })
    await expect(reward(page)).toBeVisible()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(claim(page)).toBeFocused()
    await expect(claim(page)).toHaveAccessibleName('Claim 10 coins')
    await expect(video(page)).toHaveText('20 coins for the video')
    await expect(reward(page).locator('.daily-streak')).toHaveText('Day 1 in a row · tomorrow 15 coins')
    await expect(reward(page).locator('.daily-day')).toHaveCount(7)
    await expect(reward(page).locator('.daily-day[data-state="today"]')).toHaveAttribute('data-day', '1')
    expect(await events(page, 'rewarded_ad_offered')).toEqual([{ name: 'rewarded_ad_offered', placement: 'daily' }])
  })

  test('the window that opens by itself shows no focus ring until a key moves the focus', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' })
    await expect(claim(page)).toBeFocused()
    const ringed = reward(page).locator(':focus-visible')
    await expect(ringed).toHaveCount(0)
    await page.keyboard.press('Tab')
    await expect(ringed).toHaveCount(1)
    await page.keyboard.press('Shift+Tab')
    await expect(claim(page)).toBeFocused()
    await expect(ringed).toHaveCount(1)
  })

  test('the series continues from yesterday and goes 10, 15, 20, 25, 30, 40, 100', async ({ page }) => {
    await openTitle(page, { dailyClaims: { '2026-12-08': claimOf(1, 10), '2026-12-09': claimOf(2, 15) } })
    await expect(reward(page).locator('.daily-day[data-state="today"]')).toHaveAttribute('data-day', '3')
    await expect(reward(page).locator('.daily-day[data-state="claimed"]')).toHaveCount(2)
    await expect(reward(page).locator('.daily-streak')).toHaveText('Day 3 in a row · tomorrow 25 coins')
    await expect(claim(page)).toHaveAccessibleName('Claim 20 coins')
    await expect(video(page)).toHaveText('40 coins for the video')
    const amounts = await reward(page).locator('.daily-day b').allInnerTexts()
    expect(amounts).toEqual(['10', '15', '20', '25', '30', '40', '100'])
  })

  test('the 7th day is the 100 coins and the day after it starts again from the 1st', async ({ page }) => {
    await openTitle(page, { dailyClaims: { '2026-12-09': claimOf(6, 40) } })
    await expect(reward(page).locator('.daily-day[data-state="today"]')).toHaveAttribute('data-day', '7')
    await expect(claim(page)).toHaveAccessibleName('Claim 100 coins')
    await expect(video(page)).toHaveText('200 coins for the video')
  })

  test('after the 7th day the series starts again', async ({ page }) => {
    await openTitle(page, { dailyClaims: { '2026-12-09': claimOf(7, 100) } })
    await expect(reward(page).locator('.daily-day[data-state="today"]')).toHaveAttribute('data-day', '1')
  })

  test('a missed day returns to the 1st', async ({ page }) => {
    await openTitle(page, { dailyClaims: { '2026-12-07': claimOf(5, 30) } })
    await expect(reward(page).locator('.daily-day[data-state="today"]')).toHaveAttribute('data-day', '1')
    await expect(reward(page).locator('.daily-day[data-state="claimed"]')).toHaveCount(0)
  })

  test('a day already claimed opens nothing, after a reload and when the title shows again', async ({ page }) => {
    await openTitle(page, { dailyClaims: { [today]: claimOf(1, 10) } })
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.locator('[data-focus-id="title-levels"]').click()
    await page.locator('[data-focus-id="window-close"]').click()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('claiming', () => {
  test('"Claim" takes the base: the tick, the balance from the save and the window closing by itself, once', async ({ page }) => {
    await openTitle(page, { coins: 120, firstPlayed: '2026-12-09' })
    await claim(page).click()
    await expect(reward(page).locator('.daily-day[data-day="1"]')).toHaveAttribute('data-state', 'claimed')
    await expect(reward(page).locator('[role="status"]')).toHaveText('Claimed 10 coins. You have 130 coins')
    await expect(reward(page)).toHaveCount(0)
    // The window went too fast for a reader, so the page says it again for a while.
    await expect(page.getByRole('status')).toHaveText('Claimed 10 coins. You have 130 coins')
    await expect(page.locator('.title-shop')).toContainText('130')
    await expect(page.locator('.title-shop')).toHaveAccessibleName('Shop. You have 130 coins')
    expect(await storedBalance(page)).toBe(130)
    expect(await dailyClaims(page)).toEqual({ [today]: { day: 1, coins: 10, video: false } })
    expect(await events(page, 'daily_reward_claimed')).toEqual([{ name: 'daily_reward_claimed', day: 1, coins: 10, doubled: false }])
    expect(await events(page, 'coins_earned')).toEqual([{ name: 'coins_earned', amount: 10, reason: 'daily' }])
    // A reload and the title shown again open nothing and add nothing.
    await page.reload()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await storedBalance(page)).toBe(130)
  })

  test('× claims the base like the button', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' })
    await reward(page).locator('[data-focus-id="window-close"]').click()
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(10)
    expect((await events(page, 'daily_reward_claimed')).length).toBe(1)
  })

  test('Escape claims the base like the button', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' })
    await expect(claim(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(reward(page).locator('.daily-day[data-day="1"]')).toHaveAttribute('data-state', 'claimed')
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(10)
  })

  test('a double click, then × and Escape on top of it, claim once', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' })
    await claim(page).dblclick()
    await page.keyboard.press('Escape')
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(10)
    expect(await events(page, 'coins_earned')).toHaveLength(1)
  })

  test('the day is read when the claim is made: a day that turned under the open window is the day claimed', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-01' }, { isoTime: '2026-12-10T23:59:58Z' })
    await expect(reward(page)).toBeVisible()
    await page.clock.fastForward(5_000)
    await claim(page).click()
    await expect(reward(page)).toHaveCount(0)
    expect(Object.keys(await dailyClaims(page))).toEqual(['2026-12-11'])
    expect(await storedBalance(page)).toBe(10)
  })

  test('a day another tab claimed meanwhile adds nothing, and the window shows the real balance', async ({ context, page }) => {
    await openTitle(page, { coins: 50, firstPlayed: '2026-12-09' })
    await expect(reward(page)).toBeVisible()
    const other = await context.newPage()
    await other.clock.install({ time: new Date(morning) })
    await other.goto('/')
    await expect(reward(other)).toBeVisible()
    await claim(other).click()
    await expect(reward(other)).toHaveCount(0)
    await claim(page).click()
    await expect(reward(page).locator('[role="status"]')).toHaveText('Claimed already in another tab. You have 60 coins')
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(60)
    expect(await events(page, 'coins_earned')).toEqual([])
  })

  test('when the store refuses the write the base is kept for the session and the player is told', async ({ page }) => {
    await openTitle(page, { coins: 50, firstPlayed: '2026-12-09' })
    await expect(reward(page)).toBeVisible()
    await page.evaluate(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (name: string, value: string) {
        if (name.endsWith(':wallet')) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
        setItem.call(this, name, value)
      }
    })
    await claim(page).click()
    await expect(reward(page).locator('[role="status"]')).toHaveText('Claimed 10 coins. You have 60 coins')
    await expect(page.locator('.storage-notice')).toBeVisible()
    await expect(reward(page)).toHaveCount(0)
    await expect(page.locator('.title-shop')).toContainText('60')
  })
})

test.describe('a day that turns under the open window', () => {
  // The 7th day (100, or 200 for the video) ends and the missed 10th of December returns the series to the 1st (10 or 20).
  const seventh = { dailyClaims: { '2026-12-09': claimOf(6, 40) } }
  const line = (page: Page) => reward(page).locator('.daily-streak')
  async function expectFirstDayOffered(page: Page) {
    await expect(claim(page)).toHaveAccessibleName('Claim 10 coins')
    await expect(video(page)).toHaveText('20 coins for the video')
    await expect(line(page)).toHaveText('Day 1 in a row · tomorrow 15 coins')
    await expect(reward(page).locator('.daily-day[data-state="today"]')).toHaveAttribute('data-day', '1')
  }

  test('the window draws the new offer by itself at midnight', async ({ page }) => {
    await openTitle(page, seventh, { isoTime: '2026-12-10T23:59:50Z' })
    await expect(claim(page)).toHaveAccessibleName('Claim 100 coins')
    await page.clock.fastForward(15_000)
    await expectFirstDayOffered(page)
    await expect(claim(page)).toBeFocused()
  })

  test('a video asked for the old offer does not start: the window shows the new one, which the next tap plays', async ({ page }) => {
    await openTitle(page, seventh, { search: '?ad=completed' })
    await expect(video(page)).toHaveText('200 coins for the video')
    // The time alone, as on a device that slept through midnight: the timer of the window has not fired.
    await page.clock.setSystemTime(new Date('2026-12-11T00:00:05Z'))
    await video(page).click()
    await expectFirstDayOffered(page)
    await expect(waiting(page)).toHaveCount(0)
    await page.waitForTimeout(800)
    expect(await events(page, 'rewarded_ad_outcome')).toEqual([])
    expect(await storedBalance(page)).toBe(40)
    await video(page).click()
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(60)
  })

  test('the base claimed for the old offer says what was really paid, long enough to read, and a reader is not told again after it', async ({ page }) => {
    await seedStorage(page, { settings: settings(true) })
    await openTitle(page, seventh)
    await expect(claim(page)).toHaveAccessibleName('Claim 100 coins')
    await page.clock.setSystemTime(new Date('2026-12-11T00:00:05Z'))
    await claim(page).click()
    await expect(line(page)).toHaveText('Claimed 10 coins. You have 50 coins')
    await expect(line(page)).toBeInViewport()
    await page.waitForTimeout(1_500)
    await expect(line(page)).toBeInViewport()
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(50)
    await page.waitForTimeout(200)
    await expect(page.getByRole('status')).toHaveCount(0)
  })

  for (const way of ['×', 'Escape'])
    test(`${way} closes the window that says what was really paid at once`, async ({ page }) => {
      await openTitle(page, seventh)
      await page.clock.pauseAt(new Date('2026-12-10T09:00:00Z'))
      await page.clock.setSystemTime(new Date('2026-12-11T00:00:05Z'))
      await claim(page).click()
      await expect(line(page)).toHaveText('Claimed 10 coins. You have 50 coins')
      // The clock stands, so only the player closes it.
      if (way === '×') await reward(page).locator('[data-focus-id="window-close"]').click()
      else await page.keyboard.press('Escape')
      await expect(reward(page)).toHaveCount(0)
      expect(await storedBalance(page)).toBe(50)
      expect(await events(page, 'coins_earned')).toHaveLength(1)
    })

  test('a new day another tab claimed first shows the ticks of that day, not of the old one', async ({ page }) => {
    await openTitle(page, seventh)
    await expect(reward(page).locator('.daily-day[data-state="claimed"]')).toHaveCount(6)
    await page.clock.setSystemTime(new Date('2026-12-11T00:00:05Z'))
    await page.evaluate((key) => {
      const stored = JSON.parse(localStorage.getItem(key) as string) as { data: { dailyClaims: Record<string, unknown> } }
      stored.data.dailyClaims['2026-12-11'] = { day: 1, coins: 10, video: false }
      localStorage.setItem(key, JSON.stringify(stored))
    }, storageKey('wallet'))
    await claim(page).click()
    await expect(line(page)).toHaveText('Claimed already in another tab. You have 50 coins')
    await expect(reward(page).locator('.daily-day[data-state="claimed"]')).toHaveCount(1)
    await expect(reward(page).locator('.daily-day[data-day="1"]')).toHaveAttribute('data-state', 'claimed')
  })

  test('a video that midnight passes pays the new day, and the window says so', async ({ page }) => {
    await openTitle(page, seventh, { search: '?ad=completed', isoTime: '2026-12-10T23:59:00Z' })
    await expect(reward(page)).toBeVisible()
    await page.clock.pauseAt(new Date('2026-12-10T23:59:59.800Z'))
    await video(page).click()
    await expect(waiting(page)).toBeVisible()
    await page.clock.runFor(600)
    await expect(waiting(page)).toHaveCount(0)
    await expect(line(page)).toHaveText('Claimed 20 coins. You have 60 coins')
    await expect(reward(page).locator('.daily-day[data-state="claimed"]')).toHaveCount(1)
    await page.clock.runFor(1_500)
    await expect(line(page)).toBeInViewport()
    await page.clock.runFor(2_000)
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(60)
  })
})

test.describe('the video', () => {
  test('?ad=completed: the window is blocked while it loads, then the double is claimed instead of the base', async ({ page }) => {
    await openTitle(page, { coins: 120, firstPlayed: '2026-12-09' }, { search: '?ad=completed' })
    await video(page).click()
    await expect(waiting(page)).toBeVisible()
    // Nothing on the keyboard acts while the spot has no result.
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    await expect(waiting(page)).toBeVisible()
    await expect(waiting(page)).toHaveCount(0)
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(140)
    expect(await dailyClaims(page)).toEqual({ [today]: { day: 1, coins: 20, video: true } })
    expect(await events(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'daily', outcome: 'completed' }])
    expect(await events(page, 'daily_reward_claimed')).toEqual([{ name: 'daily_reward_claimed', day: 1, coins: 20, doubled: true }])
    expect(await events(page, 'coins_earned')).toEqual([{ name: 'coins_earned', amount: 20, reason: 'daily' }])
    expect(await events(page, 'rewarded_ad_offered')).toHaveLength(1)
  })

  for (const outcome of ['cancelled', 'unavailable'] as const) {
    test(`?ad=${outcome}: the window "Video unavailable" leads back and the base can still be claimed`, async ({ page }) => {
      await openTitle(page, { firstPlayed: '2026-12-09' }, { search: `?ad=${outcome}` })
      await video(page).click()
      await expect(unavailable(page)).toBeVisible()
      await expect(unavailable(page)).toContainText('You can still claim the coins.')
      expect(await storedBalance(page)).toBe(0)
      await unavailable(page).locator('[data-focus-id="help-back"]').click()
      await expect(unavailable(page)).toHaveCount(0)
      await expect(reward(page)).toBeVisible()
      await expect(video(page)).toBeFocused()
      await claim(page).click()
      await expect(reward(page)).toHaveCount(0)
      expect(await storedBalance(page)).toBe(10)
      expect(await dailyClaims(page)).toEqual({ [today]: { day: 1, coins: 10, video: false } })
      expect(await events(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'daily', outcome }])
    })
  }

  test('a video that ends the offer of the portal takes its button along, and the base has the focus', async ({ page }) => {
    const stopAds = await stoppableAds(page)
    await openTitle(page, { firstPlayed: '2026-12-09' }, { search: '?ad=cancelled' })
    await video(page).click()
    await stopAds()
    await unavailable(page).locator('[data-focus-id="help-back"]').click()
    await expect(video(page)).toHaveCount(0)
    await expect(claim(page)).toBeFocused()
    await claim(page).click()
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(10)
  })

  test('?ad=duplicate: a repeated result claims once', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' }, { search: '?ad=duplicate' })
    await video(page).click()
    await expect(reward(page)).toHaveCount(0)
    await page.waitForTimeout(800)
    expect(await storedBalance(page)).toBe(20)
    expect(await events(page, 'coins_earned')).toHaveLength(1)
  })

  test('?ad=late: a completed result after the cancelled one changes nothing', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' }, { search: '?ad=late' })
    await video(page).click()
    await expect(unavailable(page)).toBeVisible()
    await page.waitForTimeout(2_500)
    expect(await storedBalance(page)).toBe(0)
    await unavailable(page).locator('[data-focus-id="help-back"]').click()
    await claim(page).click()
    await expect(reward(page)).toHaveCount(0)
    expect(await storedBalance(page)).toBe(10)
  })

  test('without ads there is no video button and no empty place for it', async ({ page }) => {
    await openTitle(page, { firstPlayed: '2026-12-09' }, { search: '?ads=none' })
    await expect(claim(page)).toBeVisible()
    await expect(video(page)).toHaveCount(0)
    await expect(reward(page).locator('.daily-reward-actions > *')).toHaveCount(1)
    expect(await events(page, 'rewarded_ad_offered')).toEqual([])
  })

  test('a video asked after another tab claimed the day starts no spot and shows the real balance', async ({ context, page }) => {
    await openTitle(page, { coins: 50, firstPlayed: '2026-12-09' }, { search: '?ad=completed' })
    await expect(reward(page)).toBeVisible()
    const other = await context.newPage()
    await other.clock.install({ time: new Date(morning) })
    await other.goto('/')
    await claim(other).click()
    await expect(reward(other)).toHaveCount(0)
    await video(page).click()
    await expect(reward(page).locator('[role="status"]')).toHaveText('Claimed already in another tab. You have 60 coins')
    await expect(reward(page)).toHaveCount(0)
    expect(await events(page, 'rewarded_ad_outcome')).toEqual([])
    expect(await storedBalance(page)).toBe(60)
  })

  test('a day another tab claimed while the video played pays nothing more', async ({ context, page }) => {
    await openTitle(page, { coins: 50, firstPlayed: '2026-12-09' }, { search: '?ad=completed' })
    await expect(reward(page)).toBeVisible()
    const other = await context.newPage()
    await other.clock.install({ time: new Date(morning) })
    await other.goto('/')
    await video(page).click()
    await expect(waiting(page)).toBeVisible()
    await claim(other).click()
    await expect(reward(page)).toHaveCount(0)
    // The video paid either before the other tab or after it; the day is in the wallet once.
    expect(Object.keys(await dailyClaims(page))).toEqual([today])
    expect([60, 70]).toContain(await storedBalance(page))
  })

  test('a spot that never answers offers the way back', async ({ page }) => {
    await seedStorage(page, { settings: settings(true) })
    await openTitle(page, { firstPlayed: '2026-12-09' }, { search: '?ad=interrupted' })
    await video(page).click()
    await expect(waiting(page)).toBeVisible()
    await page.clock.runFor(90_500)
    await waiting(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(waiting(page)).toHaveCount(0)
    await expect(reward(page)).toBeVisible()
    await expect(video(page)).toBeFocused()
  })

  test('a wait that the browser closes, with the reward under it or alone, opens again and the video is rewarded', async ({ page }) => {
    await recordSoundOutputs(page)
    await seedStorage(page, { settings: settings(true) })
    await openTitle(page, { firstPlayed: '2026-12-09' }, { search: '?ad=completed' })
    await expect(reward(page)).toBeVisible()
    await page.clock.pauseAt(new Date('2026-12-10T08:10:00Z'))
    await video(page).click()
    await page.clock.runFor(100)
    await closeWaitTwice(page, waiting(page))
    await closeWaitTwice(page, waiting(page), page.locator('dialog.daily-reward-window'))
    expect(await storedBalance(page)).toBe(0)
    await page.clock.runFor(600)
    await expect(waiting(page)).toHaveCount(0)
    await expect.poll(() => storedBalance(page)).toBe(20)
    await page.clock.runFor(1_000)
    await expect(page.locator('dialog')).toHaveCount(0)
    expect(await events(page, 'coins_earned')).toEqual([{ name: 'coins_earned', amount: 20, reason: 'daily' }])
  })
})

test.describe('motion and languages', () => {
  test('with reduced motion the balance is final at once and the window is gone within 200 ms', async ({ page }) => {
    await seedStorage(page, { settings: settings(true) })
    await openTitle(page, { coins: 120, firstPlayed: '2026-12-09' })
    await claim(page).click()
    await expect(reward(page).locator('.wallet-amount')).toHaveText('130', { timeout: 100 })
    await expect(reward(page)).toHaveCount(0, { timeout: 400 })
  })

  test('the balance runs up from the old number to the new one through numbers in between', async ({ page }) => {
    await seedStorage(page, { settings: settings(false) })
    await openTitle(page, { coins: 100, firstPlayed: '2026-12-09' })
    await expect(reward(page)).toBeVisible()
    await page.evaluate(() => {
      const shown: string[] = []
      const amount = document.querySelector('.wallet-amount') as HTMLElement
      new MutationObserver(() => shown.push(amount.textContent ?? '')).observe(amount, { childList: true, characterData: true, subtree: true })
      ;(window as unknown as { shownBalances: string[] }).shownBalances = shown
    })
    await claim(page).click()
    await expect(reward(page)).toHaveCount(0)
    const shown = await page.evaluate(() => (window as unknown as { shownBalances: string[] }).shownBalances)
    expect(shown.at(-1)).toBe('110')
    expect(shown.length).toBeGreaterThan(2)
  })

  test('in Czech the window and the Shop button speak Czech', async ({ page }) => {
    await seedStorage(page, { settings: settings(true, 'cs') })
    await openTitle(page, { coins: 30, firstPlayed: '2026-12-09', dailyClaims: { '2026-12-09': claimOf(2, 15) } })
    const window = page.getByRole('dialog', { name: 'Denní odměna' })
    await expect(window).toBeVisible()
    await expect(window.locator('.daily-streak')).toHaveText('3. den v řadě · zítra 25 mincí')
    await expect(window.locator('[data-focus-id="daily-claim"]')).toHaveAccessibleName('Vyzvednout 20 mincí')
    await expect(window.locator('[data-focus-id="daily-video"]')).toHaveText('40 mincí za video')
    await expect(window.locator('.daily-day[data-state="today"] small')).toHaveText('Dnes')
    await window.locator('[data-focus-id="daily-claim"]').click()
    await expect(window).toHaveCount(0)
    await expect(page.locator('.title-shop')).toHaveAccessibleName('Obchod. Máš 65 mincí')
  })
})

test.describe('the layout', () => {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [821, 462],
    [844, 390],
    [568, 320],
  ] as const) {
    test(`${width} × ${height}: the window is whole, nothing overlaps and every control is at least 44 px`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openTitle(page, { dailyClaims: { '2026-12-08': claimOf(1, 10), '2026-12-09': claimOf(2, 15) } })
      await expect(reward(page)).toBeVisible()
      const box = await reward(page).boundingBox()
      expect(box?.x).toBeGreaterThanOrEqual(0)
      expect(box?.y).toBeGreaterThanOrEqual(0)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width)
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height)
      await expectUsableLayout(page)
      if (height < 480) await expect(reward(page).locator('.daily-days')).toHaveCSS('grid-template-columns', /^(\d+(\.\d+)?px ){6}\d+(\.\d+)?px$/)
    })
  }
})
