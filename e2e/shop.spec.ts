import { expect, test, type Page } from '@playwright/test'
import { appearanceItems } from '../src/game/logic/appearances.ts'
import { recordedEvents, savedSection, seedGame, seedRewards, seedStorage, startParis, storageKey, storedBalance, type RewardsSeed } from './game.ts'
import { expectUsableLayout } from './layout.ts'
import { continueToSummary, levelGameBeforeLastNext } from './screens.ts'

const settings = (locale = 'en', reducedMotion = false) => ({ locale, soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion, untimed: false, shownHintIds: [] })
const train = { train: 50 }

async function openShop(page: Page, rewards: RewardsSeed = { coins: 120 }, search = '') {
  await seedRewards(page, rewards)
  await page.goto(`/${search}`)
  await page.locator('[data-focus-id="title-shop"]').click()
  await expect(page.locator('.shop-screen')).toBeVisible()
}

const tile = (page: Page, itemId: string) => page.locator(`.shop-tile[data-item="${itemId}"]`)
const action = (page: Page) => page.locator('[data-focus-id="shop-action"]')
const balance = (page: Page) => page.locator('.shop-balance')
const stage = (page: Page) => page.locator('.shop-stage')
const events = async (page: Page, ...names: string[]) => (await recordedEvents(page)).filter((event) => names.includes(event.name))
const appearance = (page: Page) => savedSection<{ marker: string; frame: string; cardTheme: string }>(page, 'appearance')

test.describe('the entries', () => {
  test('the title has the sixth button "Shop · 120" that opens the shop, and × returns to it with the focus on it', async ({ page }) => {
    await seedRewards(page, { coins: 120 })
    await page.goto('/')
    const button = page.locator('[data-focus-id="title-shop"]')
    await expect(button).toHaveText('Shop · 120')
    await expect(button).toHaveAccessibleName('Shop. You have 120 coins')
    await expect(page.locator('.title-menu .secondary')).toHaveCount(6)
    await button.click()
    await expect(page.getByRole('heading', { name: 'Shop' })).toBeVisible()
    await page.locator('.shop-bar [data-focus-id="window-close"]').click()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(button).toBeFocused()
  })

  test('Escape leaves the shop like ×', async ({ page }) => {
    await openShop(page)
    await page.keyboard.press('Escape')
    await expect(page.locator('.title-play')).toBeVisible()
  })

  test('the shop is not in the game nor in the pause', async ({ page }) => {
    await startParis(page, { pausedClock: true })
    await expect(page.getByText('Shop', { exact: true })).toHaveCount(0)
    await page.locator('[data-focus-id="play-pause"]').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('dialog').getByText('Shop')).toHaveCount(0)
    await expect(page.locator('[data-focus-id="title-shop"]')).toHaveCount(0)
  })

  test('the row toward the next reward in the summary opens the shop with that item in the preview, and × returns to the summary', async ({ page }) => {
    await seedRewards(page, { coins: 0 })
    await seedGame(page, levelGameBeforeLastNext(4))
    await page.goto('/')
    await continueToSummary(page)
    const row = page.locator('button.reward-row')
    await expect(row).toContainText('Train')
    await row.click()
    await expect(page.locator('.shop-screen')).toBeVisible()
    await expect(tile(page, 'train')).toHaveAttribute('aria-pressed', 'true')
    await expect(tile(page, 'train')).toBeFocused()
    await expect(page.locator('.shop-selected b')).toHaveText('Train')
    await expect(stage(page).locator('.trail-stop.current svg')).toHaveCount(1)
    await page.locator('.shop-bar [data-focus-id="window-close"]').click()
    await expect(page.locator('.summary-screen')).toBeVisible()
    await expect(page.locator('[data-focus-id="summary-shop"]')).toBeFocused()
  })
})

test.describe('the catalog', () => {
  test('ten looks in three sections, each tile in the state the save gives it', async ({ page }) => {
    await openShop(page, { coins: 120, purchases: train, appearance: { marker: 'train', frame: 'white-border', cardTheme: 'plain-card' } })
    await expect(page.locator('.shop-section')).toHaveCount(3)
    await expect(page.locator('.shop-section .section-heading')).toHaveText(['Route marker', 'Scene frame', 'Question card motif'])
    await expect(page.locator('.shop-tile')).toHaveCount(appearanceItems.length)
    // Coins: 120 - 50 = 70; the plane is owned, the train used, the brass rail (100) and the rest cost more than that.
    await expect(balance(page)).toHaveAccessibleName('You have 70 coins')
    const states = await page.locator('.shop-tile').evaluateAll((tiles) => tiles.map((node) => [(node as HTMLElement).dataset.item, (node as HTMLElement).dataset.state]))
    expect(Object.fromEntries(states)).toEqual({
      plane: 'owned',
      train: 'using',
      yacht: 'locked',
      'cable-car': 'locked',
      'white-border': 'using',
      'brass-rail': 'locked',
      airmail: 'locked',
      'plain-card': 'using',
      ticket: 'locked',
      meridians: 'locked',
    })
    await expect(tile(page, 'train')).toHaveAccessibleName('Train, route marker, in use')
    await expect(tile(page, 'yacht')).toHaveAccessibleName('Yacht, route marker, 200 coins, not enough coins')
    await expect(tile(page, 'plane')).toContainText('Owned')
    await expect(tile(page, 'train')).toContainText('Using')
    await expect(tile(page, 'brass-rail')).toContainText('100')
  })

  test('a tile shows its look on the real game situation without changing what is used', async ({ page }) => {
    await openShop(page)
    await expect(stage(page)).toHaveAttribute('data-frame', 'white-border')
    await tile(page, 'airmail').click()
    await expect(stage(page)).toHaveAttribute('data-frame', 'airmail')
    await expect(tile(page, 'airmail')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.shop-selected b')).toHaveText('Airmail')
    await expect(page.locator('.shop-selected small')).toHaveText('scene frame')
    await tile(page, 'ticket').click()
    await expect(stage(page)).toHaveAttribute('data-card', 'ticket')
    await expect(stage(page)).toHaveAttribute('data-frame', 'white-border')
    await tile(page, 'yacht').click()
    await expect(stage(page).locator('.trail-stop.current')).toHaveCount(1)
    await expect(tile(page, 'plane')).toHaveAttribute('data-state', 'using')
    expect(await storedBalance(page)).toBe(120)
  })

  test('the preview wears each look through the same classes and attributes as the game screen', async ({ page }) => {
    await openShop(page, { coins: 2000 })
    await tile(page, 'brass-rail').click()
    const frame = await stage(page).locator('.scene-frame').evaluate((node) => getComputedStyle(node).boxShadow)
    // The game screen's own rule for the frame: the brass ring of the shop (STYLE § Obchod).
    expect(frame).toContain('rgb(201, 151, 63)')
    await tile(page, 'ticket').click()
    expect(await stage(page).locator('.card').evaluate((node) => getComputedStyle(node, '::before').content)).toBe('""')
  })
})

test.describe('buying and using', () => {
  test('one tap buys: the price leaves the balance, the look is used at once and the events are reported', async ({ page }) => {
    await openShop(page)
    await tile(page, 'brass-rail').click()
    await expect(action(page)).toHaveAccessibleName('Buy Brass rail for 100 coins')
    await expect(action(page)).toContainText('100')
    await action(page).click()
    await expect(tile(page, 'brass-rail')).toHaveAttribute('data-state', 'using')
    await expect(tile(page, 'white-border')).toHaveAttribute('data-state', 'owned')
    await expect(action(page)).toHaveText('Using')
    await expect(action(page)).toHaveAttribute('aria-disabled', 'true')
    await expect(balance(page)).toHaveAccessibleName('You have 20 coins')
    await expect(page.locator('.shop-screen [role="status"]')).toHaveText('Brass rail bought and in use. You have 20 coins')
    expect(await storedBalance(page)).toBe(20)
    expect(await appearance(page)).toEqual({ marker: 'plane', frame: 'brass-rail', cardTheme: 'plain-card' })
    expect(await events(page, 'coins_spent', 'cosmetic_bought', 'cosmetic_equipped')).toEqual([
      { name: 'coins_spent', amount: 100, reason: 'cosmetic' },
      { name: 'cosmetic_bought', cosmeticId: 'brass-rail', price: 100 },
      { name: 'cosmetic_equipped', cosmeticId: 'brass-rail', slot: 'frame' },
    ])
    // The title shows the new balance.
    await page.locator('.shop-bar [data-focus-id="window-close"]').click()
    await expect(page.locator('[data-focus-id="title-shop"]')).toHaveText('Shop · 20')
  })

  test('the bought look shows on the game screen', async ({ page }) => {
    await openShop(page)
    await tile(page, 'brass-rail').click()
    await action(page).click()
    await page.locator('.shop-bar [data-focus-id="window-close"]').click()
    await page.locator('.title-play').click()
    await expect(page.locator('.play')).toHaveAttribute('data-frame', 'brass-rail')
  })

  test('an owned look is used with "Use"; the one that was used becomes "Owned"', async ({ page }) => {
    await openShop(page, { coins: 120, purchases: train })
    await expect(tile(page, 'train')).toHaveAttribute('data-state', 'owned')
    await tile(page, 'train').click()
    await expect(action(page)).toHaveText('Use')
    await action(page).click()
    await expect(tile(page, 'train')).toHaveAttribute('data-state', 'using')
    await expect(tile(page, 'plane')).toHaveAttribute('data-state', 'owned')
    await expect(action(page)).toHaveText('Using')
    expect((await appearance(page)).marker).toBe('train')
    expect(await storedBalance(page)).toBe(70)
    expect(await events(page, 'cosmetic_equipped')).toEqual([{ name: 'cosmetic_equipped', cosmeticId: 'train', slot: 'marker' }])
    await tile(page, 'plane').click()
    await action(page).click()
    expect((await appearance(page)).marker).toBe('plane')
  })

  test('too few coins block the button with the missing amount; the preview still works', async ({ page }) => {
    await openShop(page, { coins: 20 })
    await tile(page, 'yacht').click()
    await expect(tile(page, 'yacht')).toHaveAttribute('data-state', 'locked')
    await expect(action(page)).toHaveText('180 coins missing')
    await expect(action(page)).toHaveAttribute('aria-disabled', 'true')
    await action(page).click({ force: true })
    expect(await storedBalance(page)).toBe(20)
    expect(await events(page, 'coins_spent', 'cosmetic_bought')).toEqual([])
    await expect(stage(page).locator('.trail-stop.current')).toHaveCount(1)
  })

  test('a double click buys once', async ({ page }) => {
    await openShop(page)
    await tile(page, 'brass-rail').click()
    await action(page).dblclick()
    await expect(tile(page, 'brass-rail')).toHaveAttribute('data-state', 'using')
    expect(await storedBalance(page)).toBe(20)
    expect(await events(page, 'coins_spent')).toHaveLength(1)
    expect(Object.keys((await savedSection<{ purchases: Record<string, number> }>(page, 'wallet')).purchases)).toEqual(['brass-rail'])
  })

  test('after a reload the purchase is still there, used, and is not charged again', async ({ page }) => {
    await openShop(page)
    await tile(page, 'brass-rail').click()
    await action(page).click()
    await page.reload()
    await page.locator('[data-focus-id="title-shop"]').click()
    await expect(tile(page, 'brass-rail')).toHaveAttribute('data-state', 'using')
    await expect(balance(page)).toHaveAccessibleName('You have 20 coins')
    await tile(page, 'brass-rail').click()
    await expect(action(page)).toHaveText('Using')
    expect(await storedBalance(page)).toBe(20)
  })

  test('another tab that bought the look: this tab shows the real state and charges nothing', async ({ context, page }) => {
    await openShop(page)
    await tile(page, 'brass-rail').click()
    const other = await context.newPage()
    await other.goto('/')
    await other.locator('[data-focus-id="title-shop"]').click()
    await other.locator('.shop-tile[data-item="brass-rail"]').click()
    await other.locator('[data-focus-id="shop-action"]').click()
    await expect(other.locator('.shop-tile[data-item="brass-rail"]')).toHaveAttribute('data-state', 'using')
    // This tab learns of it from the storage event; a click before that finds the look owned.
    await action(page).click({ force: true })
    await expect(tile(page, 'brass-rail')).toHaveAttribute('data-state', 'using')
    await expect(balance(page)).toHaveAccessibleName('You have 20 coins')
    expect(await storedBalance(page)).toBe(20)
    expect(await events(page, 'coins_spent')).toEqual([])
  })

  test('coins another tab spent meanwhile: this tab shows the real balance and the item as too dear', async ({ context, page }) => {
    await openShop(page, { coins: 120 })
    await tile(page, 'brass-rail').click()
    await expect(action(page)).toContainText('100')
    const other = await context.newPage()
    await other.goto('/')
    await other.locator('[data-focus-id="title-shop"]').click()
    await other.locator('.shop-tile[data-item="train"]').click()
    await other.locator('[data-focus-id="shop-action"]').click()
    await expect(balance(page)).toHaveAccessibleName('You have 70 coins')
    await expect(action(page)).toHaveText('30 coins missing')
    await action(page).click({ force: true })
    expect(await storedBalance(page)).toBe(70)
  })

  test('another tab that only saves its game leaves the tiles alone, and one that earns coins changes the balance on the title too', async ({ page }) => {
    await openShop(page)
    /** Another tab writes the wallet with `coins` more; with 0 it writes what is there already. */
    const writeFromAnotherTab = (coins: number) =>
      page.evaluate(
        ([key, coins]) => {
          const stored = JSON.parse(localStorage.getItem(key) as string) as { data: { earned: Record<string, { answers: number }> } }
          stored.data.earned['seeded-coins'].answers += coins
          localStorage.setItem(key, JSON.stringify(stored))
          window.dispatchEvent(new StorageEvent('storage', { key }))
        },
        [storageKey('wallet'), coins] as const,
      )
    const status = await tile(page, 'train').locator('.shop-status').elementHandle()
    await writeFromAnotherTab(0)
    expect(await status?.evaluate((node) => node.isConnected)).toBe(true)
    await writeFromAnotherTab(10)
    await expect(balance(page)).toHaveAccessibleName('You have 130 coins')
    await page.keyboard.press('Escape')
    const button = page.locator('[data-focus-id="title-shop"]')
    await expect(button).toHaveText('Shop · 130')
    await writeFromAnotherTab(10)
    await expect(button).toHaveText('Shop · 140')
    await expect(button).toHaveAccessibleName('Shop. You have 140 coins')
  })

  test('when the store refuses the write, the purchase holds for the session and the player is told', async ({ page }) => {
    await openShop(page)
    await page.evaluate(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (name: string, value: string) {
        if (name.endsWith(':wallet')) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
        setItem.call(this, name, value)
      }
    })
    await tile(page, 'brass-rail').click()
    await action(page).click()
    await expect(page.locator('.storage-notice')).toBeVisible()
    await expect(tile(page, 'brass-rail')).toHaveAttribute('data-state', 'using')
    await expect(balance(page)).toHaveAccessibleName('You have 20 coins')
  })
})

test.describe('motion, sound and languages', () => {
  test('with reduced motion the balance is final at once', async ({ page }) => {
    await seedStorage(page, { settings: settings('en', true) })
    await openShop(page)
    await tile(page, 'brass-rail').click()
    await action(page).click()
    await expect(page.locator('.shop-balance .wallet-amount')).toHaveText('20', { timeout: 100 })
  })

  test('the balance runs down from the old number through numbers in between', async ({ page }) => {
    await seedStorage(page, { settings: settings('en', false) })
    await openShop(page)
    await page.evaluate(() => {
      const shown: string[] = []
      const amount = document.querySelector('.shop-balance .wallet-amount') as HTMLElement
      new MutationObserver(() => shown.push(amount.textContent ?? '')).observe(amount, { childList: true, characterData: true, subtree: true })
      ;(window as unknown as { shownBalances: string[] }).shownBalances = shown
    })
    await tile(page, 'brass-rail').click()
    await action(page).click()
    await expect(balance(page)).toHaveAccessibleName('You have 20 coins')
    await expect.poll(() => page.evaluate(() => (window as unknown as { shownBalances: string[] }).shownBalances.at(-1))).toBe('20')
    expect(await page.evaluate(() => (window as unknown as { shownBalances: string[] }).shownBalances.length)).toBeGreaterThan(2)
  })

  test('in Czech the shop speaks Czech', async ({ page }) => {
    await seedStorage(page, { settings: settings('cs', true) })
    await seedRewards(page, { coins: 120 })
    await page.goto('/')
    await expect(page.locator('[data-focus-id="title-shop"]')).toHaveText('Obchod · 120')
    await page.locator('[data-focus-id="title-shop"]').click()
    await expect(page.getByRole('heading', { name: 'Obchod' })).toBeVisible()
    await expect(page.locator('.shop-section .section-heading')).toHaveText(['Značka na trase', 'Rám scény', 'Motiv karty otázky'])
    await tile(page, 'brass-rail').click()
    await expect(action(page)).toHaveAccessibleName('Koupit: Mosazná lišta, 100 mincí')
    await expect(tile(page, 'plane')).toHaveAccessibleName('Letadlo, značka na trase, používáš')
    await tile(page, 'airmail').click()
    await expect(action(page)).toHaveText('Chybí 380 mincí')
    await tile(page, 'brass-rail').click()
    await action(page).click()
    await expect(page.locator('.shop-screen [role="status"]')).toHaveText('Koupeno a nasazeno: Mosazná lišta. Máš 20 mincí')
  })
})

test.describe('the layout', () => {
  for (const locale of ['en', 'cs'])
    test(`390 × 844 in ${locale}: "Using" keeps 4 px from the edge of its tile and the chosen name is one line`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await seedStorage(page, { settings: settings(locale, true) })
      await openShop(page)
      await tile(page, 'brass-rail').click()
      const rooms = await page.locator('.shop-tile[data-state="using"]').evaluateAll((tiles) =>
        tiles.map((node) => {
          const box = node.getBoundingClientRect()
          const status = (node.querySelector('.shop-status') as HTMLElement).getBoundingClientRect()
          return Math.min(status.left - box.left, box.right - status.right)
        }),
      )
      expect(rooms).toHaveLength(3)
      for (const room of rooms) expect(room).toBeGreaterThanOrEqual(4)
      expect((await page.locator('.shop-selected b').boundingBox())?.height).toBeLessThan(24)
    })

  for (const [width, height, fits] of [
    [390, 844, true],
    [1077, 606, true],
    [1440, 900, true],
    [821, 462, false],
    [844, 390, false],
    [568, 320, false],
  ] as const) {
    test(`${width} × ${height}: ${fits ? 'nothing scrolls' : 'the catalog scrolls inside its card while the footer stands'}, and every control is at least 44 px`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openShop(page)
      await tile(page, 'brass-rail').click()
      await page.locator('.shop-sections').evaluate((node) => node.scrollTo(0, 0))
      const room = await page.evaluate(() => {
        const sections = document.querySelector('.shop-sections') as HTMLElement
        const footer = document.querySelector('.shop-footer')?.getBoundingClientRect()
        const action = document.querySelector('[data-focus-id="shop-action"]')?.getBoundingClientRect()
        return {
          pageScrolls: document.scrollingElement ? document.scrollingElement.scrollHeight > innerHeight + 1 : false,
          catalogScrolls: sections.scrollHeight > sections.clientHeight + 1,
          bodyScrolls: (document.querySelector('.shop-body') as HTMLElement).scrollHeight > (document.querySelector('.shop-body') as HTMLElement).clientHeight + 1,
          footerInView: !!footer && footer.bottom <= innerHeight && footer.top >= 0,
          actionHeight: action?.height ?? 0,
        }
      })
      expect(room.pageScrolls).toBe(false)
      expect(room.bodyScrolls).toBe(false)
      expect(room.footerInView).toBe(true)
      expect(room.actionHeight).toBeGreaterThanOrEqual(44)
      expect(room.catalogScrolls).toBe(!fits)
      if (fits) return expectUsableLayout(page)
      // A tile the catalog has scrolled partly out of its card reaches under the footer in the box the browser reports,
      // so the check looks at the tiles that show whole, and each of the others must come whole by scrolling.
      await page.evaluate(() => {
        const box = (document.querySelector('.shop-sections') as HTMLElement).getBoundingClientRect()
        for (const node of document.querySelectorAll<HTMLElement>('.shop-tile')) {
          const rect = node.getBoundingClientRect()
          node.toggleAttribute('data-whole', rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1)
        }
      })
      await expectUsableLayout(page, { controls: '.shop-bar button, .shop-action, .shop-tile[data-whole]' })
      for (const item of appearanceItems) {
        await tile(page, item.id).scrollIntoViewIfNeeded()
        const whole = await page.evaluate((id) => {
          const box = (document.querySelector('.shop-sections') as HTMLElement).getBoundingClientRect()
          const rect = (document.querySelector(`.shop-tile[data-item="${id}"]`) as HTMLElement).getBoundingClientRect()
          return { top: rect.top - box.top, bottom: box.bottom - rect.bottom, height: rect.height }
        }, item.id)
        expect(whole.top, `${item.id} comes whole at the top`).toBeGreaterThanOrEqual(-1)
        expect(whole.bottom, `${item.id} comes whole at the bottom`).toBeGreaterThanOrEqual(-1)
        expect(whole.height).toBeGreaterThanOrEqual(44)
      }
    })
  }
})
