import { expect, test, type Page } from '@playwright/test'
import { answer, catalog, expectState, inspectPlayLayout, seedStorage, storageKey } from './game.ts'
import { controlSelector, expectUsableLayout } from './layout.ts'

// D1: the screens and windows not covered by screens-layout, play-layout and skip specs, at the minimum and Poki sizes.

const d1Sizes = [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
  { width: 568, height: 320 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 836, height: 470 },
  { width: 1031, height: 580 },
] as const

const words = {
  en: { settings: 'Settings', paused: 'Paused' },
  cs: { settings: 'Nastavení', paused: 'Pauza' },
} as const

const settingsIn = (locale: 'en' | 'cs') => ({ locale, soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] })

async function startCity(page: Page) {
  await page.locator('.title-play').click()
}

for (const locale of ['en', 'cs'] as const) {
  for (const size of d1Sizes) {
    test.describe(`${size.width} × ${size.height} in ${locale}`, () => {
      test.use({ viewport: size })

      test('the static loading and its error state are usable', async ({ page }) => {
        // The static screen is English by design: the saved language is known only once the script runs.
        await page.route('**/src/main.ts*', () => undefined)
        // The held entry module keeps the document from finishing, so the navigation is awaited only until it commits.
        await page.goto('/', { waitUntil: 'commit' })
        await expect(page.locator('#boot')).toHaveAttribute('data-state', 'loading')
        await expectUsableLayout(page)
        await page.unroute('**/src/main.ts*')
        await page.route('**/src/main.ts*', (route) => route.abort())
        await page.reload()
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
        await expectUsableLayout(page)
      })

      test('title, settings, pause, settings over the pause, zoom and the other-tab window are usable', async ({ page }) => {
        await seedStorage(page, { settings: settingsIn(locale) })
        await page.goto('/')
        await expect(page.locator('.title-play')).toBeVisible()
        await expectUsableLayout(page)
        await page.locator('[data-focus-id="title-settings"]').click()
        await expect(page.getByRole('dialog', { name: words[locale].settings })).toBeVisible()
        await expectUsableLayout(page)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)

        await startCity(page)
        await expectState(page, 'question')
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog', { name: words[locale].paused })).toBeVisible()
        await expectUsableLayout(page)
        await page.getByRole('dialog', { name: words[locale].paused }).locator('[data-focus-id="pause-settings"]').click()
        await expect(page.getByRole('dialog', { name: words[locale].settings })).toBeVisible()
        await expectUsableLayout(page)
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)

        await page.locator('.zoom-button').click()
        await expect(page.locator('dialog.zoom-window')).toBeVisible()
        await expectUsableLayout(page)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)

        // Another tab takes the run over: the storage event tells this one.
        await page.evaluate((key) => {
          const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
          saved.data.ownerTabId = 'other-tab'
          const newValue = JSON.stringify(saved)
          localStorage.setItem(key, newValue)
          dispatchEvent(new StorageEvent('storage', { key, newValue }))
        }, storageKey('active-game'))
        await expect(page.locator('dialog[open] [data-focus-id="elsewhere-home"]')).toBeFocused()
        await expectUsableLayout(page)
      })

      test('the route load error is usable', async ({ page }) => {
        await seedStorage(page, { settings: settingsIn(locale) })
        await page.route('**/src/content/routes/*.json*', (route) => route.abort())
        await page.goto('/')
        await startCity(page)
        await expect(page.locator('.route-error')).toBeVisible()
        await expectUsableLayout(page)
      })

      test('the daily question and result pass the game screen checks', async ({ page }) => {
        await seedStorage(page, { settings: settingsIn(locale) })
        await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
        await page.goto('/')
        await page.locator('[data-focus-id="title-daily"]').click()
        await page.locator('[data-focus-id="daily-start"]').click()
        await expectState(page, 'question')
        await expect(page.locator('.play-pill')).toHaveText(/(Question|Otázka) 1 (of|z) 5$/)
        expect((await inspectPlayLayout(page)).problems, 'question').toEqual([])
        await answer(page, 'correct', locale)
        expect((await inspectPlayLayout(page)).problems, 'result').toEqual([])
      })
    })
  }
}

/** Every focusable element of the top layer is one the layout check measures, so none escapes the 44 px rule. */
async function expectCheckedControls(page: Page, what: string) {
  const unchecked = await page.evaluate((selector) => {
    const layer: ParentNode = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document
    return [...layer.querySelectorAll<HTMLElement>('*')]
      .filter((node) => node.tabIndex >= 0 && !node.matches(selector))
      .map((node) => `${node.tagName.toLowerCase()}.${node.className}`)
  }, controlSelector)
  expect(unchecked, what).toEqual([])
}

test('the 44 px check measures the map targets, city rows, cards and window buttons', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await seedStorage(page, { 'legacy-postcards': ['london', 'paris', 'rome'], 'route-migration': { formatNoticePending: false } })
  await page.goto('/')
  await page.locator('[data-focus-id="title-map"]').click()
  await expect(page.locator('.map-point').first()).toBeVisible()
  await expectCheckedControls(page, 'map')
  expect(await page.locator(`.map-point:is(${controlSelector})`).count()).toBe(await page.locator('.map-point').count())
  expect(await page.locator(`.city-row:is(${controlSelector})`).count()).toBe(catalog.cities.length)
  await page.locator('.city-row').first().click()
  await expectCheckedControls(page, 'city detail')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toHaveCount(0)
  await page.locator('.window-screen [data-focus-id="window-home"]').click()
  await page.locator('[data-focus-id="title-collection"]').click()
  await expect(page.locator('.postcard-card')).toHaveCount(catalog.cities.length)
  await expectCheckedControls(page, 'collection')
  expect(await page.locator(`.postcard-card:is(${controlSelector})`).count()).toBe(catalog.cities.length)
  await page.locator('.postcard-card').first().click()
  await expectCheckedControls(page, 'postcard')
  expect(await page.locator(`dialog[open] .sheet-head :is(${controlSelector})`).count()).toBe(2)
})

for (const size of [...d1Sizes, { width: 390, height: 844 }, { width: 1440, height: 900 }] as const) {
  test(`${size.width} × ${size.height}: the panel of the static loading stands where the panel of the title stands`, async ({ page }) => {
    await page.setViewportSize(size)
    const panel = (selector: string) =>
      page.locator(selector).evaluate((node) => {
        const box = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return { left: box.left, width: box.width, middle: box.top + box.height / 2, bottom: box.bottom, radius: style.borderRadius, padding: style.padding }
      })
    await page.route('**/src/main.ts*', () => undefined)
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('#boot')).toHaveAttribute('data-state', 'loading')
    const loading = await panel('.boot-panel')
    await page.unroute('**/src/main.ts*')
    await seedStorage(page, { 'route-migration': { formatNoticePending: false } })
    await page.goto('/')
    await expect(page.locator('.title-panel')).toBeVisible()
    const title = await panel('.title-panel')
    expect(loading.left).toBeCloseTo(title.left, 0)
    expect(loading.width).toBeCloseTo(title.width, 0)
    expect([loading.radius, loading.padding]).toEqual([title.radius, title.padding])
    // The phone's panel stands on the bottom edge, a landscape frame's in the middle.
    if (size.width < size.height) expect(loading.bottom).toBeCloseTo(title.bottom, 0)
    else expect(loading.middle).toBeCloseTo(title.middle, 0)
  })
}
