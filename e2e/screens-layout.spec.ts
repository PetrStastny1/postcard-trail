import { expect, test, type Page } from '@playwright/test'
import { dailyGame, seedGame, seedStorage } from './game.ts'
import { expectUsableLayout, layoutSizes } from './layout.ts'
import { continueToSummary, dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

const settingsIn = (locale: 'en' | 'cs') => ({ locale, soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] })
/**
 * A player with some of everything: an earned Paris postcard one Easy answer away, three postcards from the previous
 * version and a Prague silver stamp waiting for its postcard.
 */
const playedSave = {
  'legacy-postcards': ['berlin', 'london', 'rome'],
  'correct-questions': ['PAR03', 'P05', 'P06'],
  'played-questions': ['PAR03', 'MAD01', 'P05', 'P06'],
  'unlocked-levels': ['easy', 'hard'],
}

/** The pinned Next game in view and the summary title whole, never cut or shortened. */
async function expectSummaryHead(page: Page) {
  await expect(control(page, 'summary-next')).toBeInViewport({ ratio: 1 })
  const title = page.locator('.summary-screen .window-title')
  expect(await title.evaluate((node) => node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight)).toBe(true)
}
const control = (page: Page, focusId: string) => page.locator(`[data-focus-id="${focusId}"]`)
const topDialog = (page: Page) => page.locator('dialog[open]').last()

async function closeTopDialog(page: Page) {
  const count = await page.locator('dialog[open]').count()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(count - 1)
}

/** The name, the right answers and the stamps of every city row stay inside the row and clear of each other. */
async function expectCityRowsApart(page: Page) {
  const problems = await page.locator('.city-row').evaluateAll((rows) =>
    rows.flatMap((row) => {
      const parts = ['.city-name', '.city-count > [aria-hidden="true"]', '.stamp-row-icons']
        .map((selector) => row.querySelector(selector))
        .filter((part) => part !== null)
        .map((part) => {
          const range = document.createRange()
          range.selectNodeContents(part)
          return { text: part.textContent ?? '', box: range.getBoundingClientRect() }
        })
      const rowBox = row.getBoundingClientRect()
      const found: string[] = []
      for (const [index, first] of parts.entries()) {
        const { box } = first
        if (box.left < rowBox.left || box.right > rowBox.right || box.top < rowBox.top || box.bottom > rowBox.bottom) found.push(`"${first.text}" leaves its row`)
        for (const second of parts.slice(index + 1)) {
          const width = Math.min(box.right, second.box.right) - Math.max(box.left, second.box.left)
          const height = Math.min(box.bottom, second.box.bottom) - Math.max(box.top, second.box.top)
          if (width > 0.5 && height > 0.5) found.push(`"${first.text}" overlaps "${second.text}"`)
        }
      }
      return found
    }),
  )
  expect(problems).toEqual([])
}

/** Every row keeps one height, whatever its name and stamps. */
async function expectOneRowHeight(page: Page) {
  const heights = await page.locator('.city-row').evaluateAll((rows) => [...new Set(rows.map((row) => Math.round(row.getBoundingClientRect().height)))])
  expect(heights).toHaveLength(1)
}

/** The state of a card in words stays whole inside its card, on two lines at most. */
async function expectCardTagsWhole(page: Page) {
  const problems = await page.locator('.card-tag').evaluateAll((tags) =>
    tags.flatMap((tag) => {
      const box = tag.getBoundingClientRect()
      const card = (tag.closest('.postcard-card') as HTMLElement).getBoundingClientRect()
      const cut = tag.scrollWidth > tag.clientWidth + 1 || tag.scrollHeight > tag.clientHeight + 1
      const outside = box.left < card.left || box.right > card.right || box.bottom > card.bottom
      const lines = Math.round(box.height / parseFloat(getComputedStyle(tag).lineHeight))
      return [...(cut || outside ? [`"${tag.textContent}" is cut or leaves its card`] : []), ...(lines > 2 ? [`"${tag.textContent}" takes ${lines} lines`] : [])]
    }),
  )
  expect(await page.locator('.card-tag').count()).toBeGreaterThan(0)
  expect(problems).toEqual([])
}

/** Five slots in one row, or three over two on a narrow phone, each with its level and time inside it. */
async function expectSlotsWhole(page: Page) {
  const problems = await page.locator('.daily-route li').evaluateAll((slots) =>
    slots.flatMap((slot) => {
      const box = slot.getBoundingClientRect()
      return [...slot.children]
        .filter((part) => {
          const inner = part.getBoundingClientRect()
          return part.scrollWidth > part.clientWidth + 1 || inner.left < box.left || inner.right > box.right
        })
        .map((part) => `"${part.textContent}" leaves its slot`)
    }),
  )
  expect(await page.locator('.daily-route li').count()).toBe(5)
  expect(problems).toEqual([])
}

async function homeFromScreen(page: Page) {
  await page.locator('.window-screen [data-focus-id="window-home"]').click()
  await expect(control(page, 'title-play')).toBeVisible()
}

for (const locale of ['en', 'cs'] as const) {
  for (const size of layoutSizes) {
    test.describe(`${size.width} × ${size.height} in ${locale}`, () => {
      test.use({ viewport: size })

      test('levels, the discard confirmation, map, city detail, collection, card, daily overview and game summary are usable', async ({ page }) => {
        // PAR01 first and four right answers: the summary shows the new Paris postcard, Hard unlocked and the goals.
        await seedStorage(page, { settings: settingsIn(locale) })
        await seedGame(page, levelGameBeforeLastNext(4), playedSave)
        await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
        await page.goto('/')

        await control(page, 'title-levels').click()
        await expect(page.locator('.level-card')).toHaveCount(3)
        await expectUsableLayout(page)
        await control(page, 'level-hard').click()
        await expect(topDialog(page).locator('.game-change')).toBeVisible()
        await expectUsableLayout(page)
        await closeTopDialog(page)
        await homeFromScreen(page)

        await control(page, 'title-map').click()
        await expect(page.locator('.map-point').first()).toBeVisible()
        await expectOneRowHeight(page)
        await expectCityRowsApart(page)
        await expectUsableLayout(page)
        // The layout check leaves the map scrolled, and controls scrolled away would count as overlapping, so the
        // zoomed map is checked on a fresh map.
        await homeFromScreen(page)
        await control(page, 'title-map').click()
        await page.locator('.map-cluster').first().click()
        await expect(control(page, 'map-zoom-out')).toBeVisible()
        await expectUsableLayout(page)
        await control(page, 'map-zoom-out').click()
        await page.locator('.city-row').nth(0).click()
        await expect(topDialog(page).locator('.tile')).toHaveCount(10)
        await expectUsableLayout(page)
        await control(page, 'tile-PAR03').click()
        await expect(topDialog(page).locator('.review-sentence')).toBeVisible()
        await expectUsableLayout(page)
        await closeTopDialog(page)
        await closeTopDialog(page)
        await page.locator('.city-row').nth(2).click()
        await expect(topDialog(page).locator('.postcard-art')).toBeVisible()
        await expectUsableLayout(page)
        await closeTopDialog(page)
        await homeFromScreen(page)

        await control(page, 'title-collection').click()
        await expect(page.locator('.postcard-grid')).toBeVisible()
        await expectCardTagsWhole(page)
        await expectUsableLayout(page)
        await control(page, 'collection-card-prague').click()
        await expect(topDialog(page).locator('.postcard-sentence')).toBeVisible()
        await expectUsableLayout(page)
        await closeTopDialog(page)
        await control(page, 'collection-card-london').click()
        await expect(topDialog(page).locator('.postcard-sentence')).toBeVisible()
        await expectUsableLayout(page)
        await closeTopDialog(page)
        await homeFromScreen(page)

        await control(page, 'title-daily').click()
        await expect(control(page, 'daily-start')).toBeInViewport({ ratio: 1 })
        await expectSlotsWhole(page)
        await expectUsableLayout(page)
        await homeFromScreen(page)

        await continueToSummary(page)
        // The seeded game started before the postcards of the previous version and Prague's silver stamp, so they count
        // as new with Paris: five.
        await expect(page.locator('.new-item')).toHaveCount(5)
        await expect(page.locator('.summary-unlocked')).toBeVisible()
        await expectSummaryHead(page)
        await expectUsableLayout(page)
      })

      for (const [state, time, sections] of [
        ['not offered', '2026-11-30T08:00:00Z', {}],
        ['in progress', '2026-12-05T08:00:00Z', { 'active-game': { ownerTabId: 'closed-tab', game: dailyGameBeforeLastNext('2026-12-05', 1) } }],
        [
          'done',
          '2026-12-05T08:00:00Z',
          // Two right today, and today's questions in the progress, as the game itself saves them.
          {
            'daily-scores': { '2026-12-05': { correct: 2, questionCount: 5 } },
            'correct-questions': dailyGame('2026-12-05').stops.slice(0, 2).map((question) => question.stopId),
            'played-questions': dailyGame('2026-12-05').stops.map((question) => question.stopId),
          },
        ],
      ] as const) {
        test(`the daily overview ${state} is usable`, async ({ page }) => {
          await seedStorage(page, { settings: settingsIn(locale), ...sections })
          await page.clock.install({ time: new Date(time) })
          await page.goto('/')
          await control(page, 'title-daily').click()
          await expect(page.locator('.daily-heading')).toBeVisible()
          // The one filled action is in view without scrolling.
          if (state !== 'not offered') await expect(page.locator('.daily-screen .primary')).toBeInViewport({ ratio: 1 })
          if (state === 'in progress') await expectSlotsWhole(page)
          await expectUsableLayout(page)
        })
      }

      test('the daily summary is usable', async ({ page }) => {
        await seedStorage(page, { settings: settingsIn(locale), 'active-game': { ownerTabId: 'closed-tab', game: dailyGameBeforeLastNext('2026-12-05', 2) } })
        await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
        await page.goto('/')
        await continueToSummary(page)
        await expect(page.locator('.summary-note')).toBeVisible()
        await expectSummaryHead(page)
        await expectUsableLayout(page)
      })
    })
  }
}
