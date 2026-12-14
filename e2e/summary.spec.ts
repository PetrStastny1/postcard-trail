import { expect, test, type Page } from '@playwright/test'
import catalog from '../src/content/catalog.json' with { type: 'json' }
import { appearanceItems } from '../src/game/logic/appearances.ts'
import type { Difficulty } from '../src/content/types.ts'
import type { Wallet } from '../src/game/logic/rewards.ts'
import { closeWaitTwice, recordedEvents, recordSoundOutputs, savedSection, seedCoins, seedGame, seedStorage, stoppableAds, storedBalance, storageKey } from './game.ts'
import { expectUsableLayout } from './layout.ts'
import { continueToSummary, dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

// Easy, 8 right: 16 coins for the answers, 2 stars = 10 and the unlocked Hard = 25, so +51; a doubling adds 26. With the
// 23 coins the player had before, the balance is 74, then 100.
const earned = 51
const bonus = 26
const before = 23
const settings = (reducedMotion: boolean) => ({ locale: 'en', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion, untimed: false, shownHintIds: [] })

async function openSummary(page: Page, { search = '', coins = before, correct = 8, level = 'easy' as Difficulty, purchases = {} as Record<string, number> } = {}) {
  await seedCoins(page, coins, purchases)
  await seedGame(page, levelGameBeforeLastNext(correct, 'last-next-game', level))
  await page.goto(`/${search}`)
  await continueToSummary(page)
  await expect(page.locator('.summary-coins')).toBeVisible()
}

const card = (page: Page) => page.locator('.summary-coins')
const doubleButton = (page: Page) => page.locator('[data-focus-id="summary-double"]')
const waiting = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Loading the video…' })
const unavailable = (page: Page) => page.getByRole('dialog', { name: 'Video unavailable' })
const events = async (page: Page, name: string) => (await recordedEvents(page)).filter((event) => event.name === name)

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

  test('the row toward the next reward names the cheapest item and says how many coins are missing, and is a button to the shop', async ({ page }) => {
    await openSummary(page, { coins: 0, correct: 4 })
    // Easy, 4 right: 8 + one star (5) + the unlocked Hard (25) = 38; the train costs 50.
    const row = card(page).locator('.reward-row')
    await expect(row).toContainText('Train')
    await expect(row).toContainText('12 coins to go')
    expect(await row.evaluate((node) => node.tagName)).toBe('BUTTON')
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

  test('a reader hears one coin in the singular', async ({ page }) => {
    await openSummary(page, { coins: 1, correct: 0 })
    await expect(card(page).locator('.visually-hidden').first()).toHaveText('+0 coins, You have 1 coin')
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

  test('a video that ends the offer of the portal takes its button along, and Next game has the focus', async ({ page }) => {
    const stopAds = await stoppableAds(page)
    await openSummary(page, { search: '?ad=cancelled' })
    await doubleButton(page).click()
    await stopAds()
    await unavailable(page).locator('[data-focus-id="help-back"]').click()
    await expect(doubleButton(page)).toHaveCount(0)
    await expect(page.locator('[data-focus-id="summary-next"]')).toBeFocused()
    await expect(card(page).locator('.coins-sum')).toContainText(`+${earned} coins`)
    expect(await storedBalance(page)).toBe(before + earned)
  })

  test('?ad=late: a completed result that comes after the cancelled one changes nothing', async ({ page }) => {
    await openSummary(page, { search: '?ad=late' })
    await doubleButton(page).click()
    await expect(unavailable(page)).toBeVisible()
    await page.waitForTimeout(2600)
    expect(await storedBalance(page)).toBe(before + earned)
    await expect(unavailable(page)).toBeVisible()
    expect(await events(page, 'rewarded_ad_outcome')).toHaveLength(1)
  })

  /** A second tab of the same player stores the doubling. Only the game of the summary: the seeded coins stay. */
  async function doubleInAnotherTab(page: Page) {
    const otherTab = await page.context().newPage()
    await otherTab.goto('/')
    await otherTab.evaluate((key) => {
      const stored = JSON.parse(localStorage.getItem(key) as string) as { data: { earned: Record<string, { doubled: boolean }> } }
      stored.data.earned['last-next-game'].doubled = true
      localStorage.setItem(key, JSON.stringify(stored))
    }, storageKey('wallet'))
    await otherTab.close()
    await page.bringToFront()
  }

  test('a game another tab doubled already shows the stored coins without any video', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await doubleInAnotherTab(page)
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned + bonus}`)
    await expect(page.locator('[data-focus-id="summary-next"]')).toBeFocused()
    // Longer than the simulated spot: none was asked for.
    await page.waitForTimeout(800)
    expect(await events(page, 'rewarded_ad_outcome')).toEqual([])
    expect(await storedBalance(page)).toBe(before + earned + bonus)
  })

  for (const bought of ['the goal', 'everything'] as const)
    test(`after another tab bought ${bought}, the doubling redraws the whole row toward the next reward`, async ({ page }) => {
      await openSummary(page, { search: '?ad=completed', coins: 2000 })
      const row = card(page).locator('.reward-row')
      await expect(row).toContainText('Train')
      const purchases = Object.fromEntries(appearanceItems.filter((item) => (bought === 'the goal' ? item.id === 'train' : item.price > 0)).map((item) => [item.id, item.price]))
      await page.evaluate(
        ([key, purchases]) => {
          const stored = JSON.parse(localStorage.getItem(key) as string) as { data: { purchases: Record<string, number> } }
          stored.data.purchases = purchases
          localStorage.setItem(key, JSON.stringify(stored))
        },
        [storageKey('wallet'), purchases] as const,
      )
      await doubleButton(page).click()
      await expect(card(page).locator('.coins-doubled')).toBeVisible()
      if (bought === 'everything') return expect(row).toHaveCount(0)
      await expect(row).toContainText('Brass rail')
      await expect(row.locator('.reward-thumb')).toHaveCount(1)
      await expect(row.locator('.reward-thumb')).toHaveAttribute('data-item', 'brass-rail')
      await row.click()
      await expect(page.locator('.shop-tile[data-item="brass-rail"]')).toHaveAttribute('aria-pressed', 'true')
    })

  test('a game another tab doubles during the video is doubled once', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await page.evaluate((key) => {
      document.querySelector<HTMLElement>('[data-focus-id="summary-double"]')?.click()
      const stored = JSON.parse(localStorage.getItem(key) as string) as { data: { earned: Record<string, { doubled: boolean }> } }
      stored.data.earned['last-next-game'].doubled = true
      localStorage.setItem(key, JSON.stringify(stored))
    }, storageKey('wallet'))
    await expect(waiting(page)).toBeVisible()
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    expect(await storedBalance(page)).toBe(before + earned + bonus)
    expect(await events(page, 'coins_earned')).toHaveLength(3)
  })

  test('when the store refuses the bonus, the player is told that it will not be kept', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await page.evaluate((key) => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (name: string, value: string) {
        if (name === key) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
        setItem.call(this, name, value)
      }
    }, storageKey('wallet'))
    await expect(page.locator('.storage-notice')).toHaveCount(0)
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await expect(page.locator('.storage-notice')).toBeVisible()
    await expect(page.locator('[data-focus-id="summary-next"]')).toBeFocused()
  })

  test('a video that comes before the numbers have run up ends on the doubled ones', async ({ page }) => {
    await seedStorage(page, { settings: settings(false) })
    // Train, brass rail and ticket are owned, so the Yacht (200) is next: the 191 coins of the game do not reach it, the doubled 217 do.
    await openSummary(page, { search: '?ad=completed', coins: 440, purchases: { train: 50, 'brass-rail': 100, ticket: 150 } })
    await expect(card(page).locator('.reward-row')).toContainText('Yacht')
    await expect(card(page).locator('.reward-row')).not.toHaveAttribute('data-ready', '')
    // The spot takes 500 ms, the numbers would run from about 1,080 ms on.
    await doubleButton(page).evaluate((button: HTMLElement) => button.click())
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await page.waitForTimeout(2_500)
    await expect(card(page).locator('.coins-earned')).toHaveText(`+${earned + bonus} coins`)
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${440 - 300 + earned + bonus}`)
    await expect(card(page).locator('.reward-row')).toHaveAttribute('data-ready', '')
    expect(await card(page).locator('.reward-bar').evaluate((bar) => (bar as HTMLElement).style.getPropertyValue('--fill'))).toBe('100%')
  })

  test('while the next game loads, no video starts', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    let release = () => undefined as void
    const held = new Promise<void>((done) => (release = done))
    await page.route('**/src/content/routes/*.json*', async (route) => {
      await held
      await route.continue()
    })
    await page.locator('[data-focus-id="summary-next"]').click()
    await expect(page.locator('#app')).toHaveAttribute('aria-busy', 'true')
    await doubleButton(page).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    release()
    await expect(page.locator('.play')).toBeVisible()
    await page.waitForTimeout(800)
    expect(await events(page, 'rewarded_ad_outcome')).toEqual([])
    expect(await storedBalance(page)).toBe(before + earned)
  })

  test('during the video "Next game" does nothing', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    await doubleButton(page).click()
    await expect(waiting(page)).toBeVisible()
    // Past the window that covers them, as a script of the portal or an assistive tool could.
    await page.locator('[data-focus-id="summary-next"]').evaluate((button: HTMLElement) => button.click())
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    await expect(page.locator('.summary-screen')).toBeVisible()
    await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
    expect((await recordedEvents(page)).filter((event) => event.name === 'game_started' && !event.resumed)).toEqual([])
    expect(await storedBalance(page)).toBe(before + earned + bonus)
  })

  test('a spot that never answers offers the way back to the summary', async ({ page }) => {
    await seedStorage(page, { settings: settings(true) })
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await openSummary(page, { search: '?ad=interrupted' })
    await doubleButton(page).click()
    await expect(waiting(page)).toBeVisible()
    await page.clock.runFor(90_500)
    await waiting(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(doubleButton(page)).toBeFocused()
  })

  test('a wait that the browser closes opens again and the watched video doubles the coins', async ({ page }) => {
    await recordSoundOutputs(page)
    await seedStorage(page, { settings: settings(true) })
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await openSummary(page, { search: '?ad=completed' })
    await page.clock.pauseAt(new Date('2026-12-05T09:00:00Z'))
    await doubleButton(page).click()
    await page.clock.runFor(100)
    await closeWaitTwice(page, waiting(page))
    expect(await storedBalance(page)).toBe(before + earned)
    await page.clock.runFor(600)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(card(page).locator('.coins-doubled')).toBeVisible()
    expect(await storedBalance(page)).toBe(before + earned + bonus)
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
    // Every number the card ever shows, and what a reader would get at that moment.
    await page.addInitScript(() => {
      const runUp: [string, string][] = []
      Object.assign(window, { runUp })
      new MutationObserver(() => {
        const shown = document.querySelector('.coins-earned')?.textContent
        const spoken = document.querySelector('.summary-coins .coins-sum .visually-hidden')?.textContent
        if (shown && spoken && runUp.at(-1)?.[0] !== shown) runUp.push([shown, spoken])
      }).observe(document, { childList: true, subtree: true, characterData: true })
    })
    await openSummary(page)
    await expect(card(page).locator('.coins-earned')).toHaveText(`+${earned} coins`)
    await expect(card(page).locator('.coins-balance')).toHaveText(`you have ${before + earned}`)
    const runUp = await page.evaluate(() => (window as unknown as { runUp: [string, string][] }).runUp)
    const numbers = runUp.map(([shown]) => parseInt(shown, 10))
    expect(numbers[0]).toBe(0)
    expect(numbers.at(-1)).toBe(earned)
    expect(numbers.length).toBeGreaterThan(4)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
    expect(new Set(runUp.map(([, spoken]) => spoken))).toEqual(new Set([`+${earned} coins, You have ${before + earned} coins`]))
  })
})

/** Seeds the other questions answered right before, so that the first `count` cities of the game each give a new piece. */
async function seedNewPieces(page: Page, count: number, locale: 'en' | 'cs' = 'en') {
  const asked = levelGameBeforeLastNext(8).stops.map(({ stopId }) => stopId)
  const others = asked.slice(0, count).map((questionId) => {
    const easy = catalog.cities.map((city) => city.questionIds.easy).find((ids) => ids.includes(questionId)) ?? []
    return easy.find((id) => id !== questionId)
  })
  await seedStorage(page, { settings: { ...settings(true), locale }, 'correct-questions': others, 'played-questions': others })
}

test.describe('the layout of each frame', () => {
  const frames = [
    { width: 390, height: 844 },
    { width: 360, height: 740 },
    { width: 360, height: 640 },
    { width: 1440, height: 900 },
    { width: 1077, height: 606 },
    { width: 821, height: 462 },
    { width: 844, height: 390 },
    { width: 640, height: 360 },
    { width: 568, height: 320 },
  ] as const
  /** Texts the frame shortens with an ellipsis, buttons and pills narrower than their text, and facts past their card. */
  const cutTexts = (page: Page) =>
    page.locator('.summary-screen').evaluate((screen) => {
      const textWidth = (node: Element) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return range.getBoundingClientRect().width
      }
      const shortened = [...screen.querySelectorAll('*')].filter((node) => getComputedStyle(node).textOverflow === 'ellipsis' && node.scrollWidth > node.clientWidth)
      const tight = [...screen.querySelectorAll('.summary-button')].filter((node) => textWidth(node) > node.clientWidth)
      const card = screen.querySelector('.summary-result')?.getBoundingClientRect().right ?? 0
      const outside = [...screen.querySelectorAll('.summary-fact')].filter((node) => node.getBoundingClientRect().right > card - 4)
      return [...shortened, ...tight, ...outside].map((node) => `${node.className || node.tagName}: ${node.textContent}`)
    })

  /** Parts of the summary, the ledges of the cards left out, that lie over each other. The stickers are tilted on purpose. */
  const overlaps = (page: Page) =>
    page.locator('.summary-body').evaluate((body) => {
      const parts = [...body.children].filter((part) => part.getBoundingClientRect().height > 0 && !part.matches('.summary-gains, .more-indicator'))
      return parts.flatMap((first, index) =>
        parts.slice(index + 1).flatMap((second) => {
          const [a, b] = [first.getBoundingClientRect(), second.getBoundingClientRect()]
          const meet = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
          return meet ? [`${first.className} × ${second.className}`] : []
        }),
      )
    })

  for (const locale of ['en', 'cs'] as const)
    for (const ads of ['?ad=completed', '?ads=none'])
      for (const frame of frames)
        test(`${frame.width} × ${frame.height} in ${locale} with ${ads}: no text is cut and nothing overlaps or scrolls`, async ({ page }) => {
          await page.setViewportSize(frame)
          await seedStorage(page, { settings: { ...settings(true), locale }, 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'] })
          // The row toward the next reward says "it’s yours, to the shop", its longest line.
          await openSummary(page, { search: ads, coins: 0 })
          expect(await cutTexts(page)).toEqual([])
          expect(await overlaps(page)).toEqual([])
          expect(await page.locator('.summary-body').evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0)
        })

  test('568 × 320 in English after Hard 10/10: the facts keep clear of the edge of the card', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await seedStorage(page, { settings: settings(true), 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'] })
    await openSummary(page, { level: 'hard', correct: 10 })
    expect(await cutTexts(page)).toEqual([])
  })

  for (const locale of ['en', 'cs'] as const)
    test(`320 × 568 in ${locale}: the screen may scroll, the names of the cities are whole`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 })
      await seedStorage(page, { settings: { ...settings(true), locale } })
      await openSummary(page)
      expect(await cutTexts(page)).toEqual([])
    })

  for (const frame of frames) {
    test(`${frame.width} × ${frame.height}: nothing scrolls, Next game is in view, no control is under 44 px`, async ({ page }) => {
      await page.setViewportSize(frame)
      await seedStorage(page, { settings: settings(true), 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'] })
      await openSummary(page)
      await expect(page.locator('.summary-gain')).toHaveCount(1)
      const body = page.locator('.summary-body')
      expect(await body.evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0)
      await expect(page.locator('[data-focus-id="summary-next"]')).toBeInViewport({ ratio: 1 })
      await expect(doubleButton(page)).toBeInViewport({ ratio: 1 })
      await expectUsableLayout(page)
    })
  }

  /** What of the result card lies past its edges, and what of the summary lies over the card. */
  const collapsed = (page: Page) =>
    page.locator('.summary-body').evaluate((body) => {
      const result = body.querySelector('.summary-result') as HTMLElement
      const card = result.getBoundingClientRect()
      const past = [...result.querySelectorAll('.summary-stars > [aria-hidden], .summary-star svg, .summary-score, .summary-score-value, .summary-fact')].filter((node) => {
        const rect = node.getBoundingClientRect()
        return rect.top < card.top || rect.left < card.left || rect.right > card.right || rect.bottom > card.bottom
      })
      const onCard = [...body.querySelectorAll('.summary-coins, .summary-wall, .summary-gain, .summary-gain-more')].filter((node) => {
        const rect = node.getBoundingClientRect()
        const shown = getComputedStyle(node).clipPath === 'none' && rect.height > 0
        return shown && rect.top < card.bottom && rect.bottom > card.top && rect.left < card.right && rect.right > card.left
      })
      return [...past, ...onCard].map((node) => `${node.getAttribute('class')}: ${node.textContent}`)
    })

  for (const locale of ['en', 'cs'] as const)
    for (const pieces of [0, 2, 3, 5])
      for (const frame of [
        { width: 1024, height: 768 },
        { width: 1280, height: 720 },
        { width: 1280, height: 800 },
        { width: 1366, height: 768 },
        { width: 1440, height: 900 },
        { width: 1077, height: 606 },
        { width: 821, height: 462 },
        { width: 844, height: 390 },
        { width: 568, height: 320 },
      ])
        test(`${frame.width} × ${frame.height} in ${locale} with ${pieces} new pieces: the result card holds its stars, score and facts`, async ({ page }) => {
          await page.setViewportSize(frame)
          await seedNewPieces(page, pieces, locale)
          await openSummary(page)
          await expect(page.locator('.summary-gain')).toHaveCount(pieces)
          expect(await collapsed(page)).toEqual([])
          if (frame.width >= 1024 && frame.height >= 700) expect(await page.locator('.summary-body').evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0)
          await expectUsableLayout(page)
        })

  test('568 × 320 with five new pieces: two stickers and a chip on one line, and a reader gets all five', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await seedNewPieces(page, 5)
    await openSummary(page)
    const chip = page.locator('.summary-gain-more')
    await expect(chip).toBeVisible()
    await expect(chip).toHaveText('+3')
    const seen = await page.locator('.summary-gain').evaluateAll((items) => items.filter((item) => getComputedStyle(item).clipPath === 'none').length)
    expect(seen).toBe(2)
    await expect(page.getByRole('list', { name: 'New in your collection' }).getByRole('listitem')).toHaveCount(5)
  })

  for (const locale of ['en', 'cs'] as const)
    for (const pieces of [3, 4])
      test(`390 × 844 in ${locale} with ${pieces} new pieces: all of them are above the buttons without scrolling`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 })
        await seedNewPieces(page, pieces, locale)
        await openSummary(page)
        expect(await page.locator('.summary-body').evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0)
        const actions = await page.locator('.summary-actions').boundingBox()
        for (const sticker of await page.locator('.summary-gain').all()) {
          const box = await sticker.boundingBox()
          expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(actions?.y ?? 0)
        }
        await expect(page.locator('.summary-goal')).toBeHidden()
        expect(await cutTexts(page)).toEqual([])
      })

  // Petr, 14. 12. 2026: the summary never scrolls. Five new pieces are a ribbon of two stickers and "+3", and the
  // buttons stand at the bottom with nothing under them.
  test('390 × 844 with five new pieces: the summary shows whole with two stickers and +3, and nothing goes on under the buttons', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await seedNewPieces(page, 5)
    await openSummary(page)
    const body = page.locator('.summary-body')
    await expect(page.locator('.summary-gain-more')).toHaveText('+3')
    await expect(body).not.toHaveClass(/has-more/)
    expect(await body.evaluate((node) => node.scrollHeight <= node.clientHeight + 1)).toBe(true)
    await expect(page.locator('.summary-actions')).toBeInViewport({ ratio: 1 })
    // Two stickers show, whole on the screen; the others stay in the list for a screen reader only, as on a low frame.
    const seen = await page.locator('.summary-gain').evaluateAll((items) => items.filter((item) => getComputedStyle(item).clipPath === 'none').length)
    expect(seen).toBe(2)
    for (const sticker of (await page.locator('.summary-gain').all()).slice(0, 2)) await expect(sticker).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('list', { name: 'New in your collection' }).getByRole('listitem')).toHaveCount(5)
  })


  test('on a phone the ten cities are two columns of five, and only one button is yellow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openSummary(page)
    const tops = await page.locator('.summary-city').evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)))
    expect(tops[5]).toBe(tops[0])
    expect(tops[1]).toBeGreaterThan(tops[0])
    const yellow = await page.locator('.summary-screen button').evaluateAll((buttons) => buttons.filter((button) => getComputedStyle(button).backgroundColor === 'rgb(216, 167, 67)').length)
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

  for (const frame of [
    { width: 1440, height: 900 },
    { width: 821, height: 462 },
    { width: 568, height: 320 },
  ])
    test(`${frame.width} × ${frame.height}: the title stands in the middle of the screen`, async ({ page }) => {
      await page.setViewportSize(frame)
      await openSummary(page)
      const title = await page.locator('.summary-title').boundingBox()
      expect(Math.abs((title?.x ?? 0) + (title?.width ?? 0) / 2 - frame.width / 2)).toBeLessThanOrEqual(1)
    })

  test('the main button names the level of the next game', async ({ page }) => {
    await openSummary(page)
    await expect(page.locator('[data-focus-id="summary-next"]')).toHaveText('Next game · Easy')
  })

  test('on a phone "Collection" of the daily challenge is as wide as the main button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await seedGame(page, dailyGameBeforeLastNext('2026-12-05', 3))
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await page.goto('/')
    await continueToSummary(page)
    const widths = await page.locator('.summary-actions .summary-button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().width))
    expect(widths).toHaveLength(2)
    expect(widths[1]).toBe(widths[0])
  })

  test('the double button is mist and never green, and the "Doubled" tag is', async ({ page }) => {
    await openSummary(page, { search: '?ad=completed' })
    // The light paper of the premium look's secondary buttons, never green.
    await expect(doubleButton(page)).toHaveCSS('background-color', 'rgb(251, 243, 225)')
    await doubleButton(page).click()
    await expect(card(page).locator('.coins-doubled')).toHaveCSS('color', 'rgb(29, 107, 69)')
  })
})
