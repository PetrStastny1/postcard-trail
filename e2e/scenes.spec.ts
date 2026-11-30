import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { catalog, correctChoice, expectState, readRoute, seedStorage } from './game.ts'
import { progressWith } from './screens.ts'

// Brief §9: every stop of the 18 cities with delivered illustrations shows its final scene, decoded at full size and
// without the description a placeholder carries. Vienna and Warsaw keep their placeholders for now. Stockholm, whose
// scenes Petr delivered last, is checked on its own together with its postcard scene STO10. Budapest's postcard, B05
// since 30 November 2026, is checked on its own in the summary, the collection and on the map.

const placeholderStopIds: string[] = JSON.parse(readFileSync(new URL('../public/scenes/placeholders.json', import.meta.url), 'utf8')).stopIds
const placeholderCityIds = ['vienna', 'warsaw']
const finalCities = catalog.cities.filter((city) => !placeholderCityIds.includes(city.id))

/** Opens the run of the catalog city at `index`: Play starts the first city not yet completed. */
async function startCity(page: Page, index: number) {
  await seedStorage(page, { progress: progressWith(index, 3) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
}

/** The natural size of an image once it has decoded, and the file it came from. */
const decodedImage = (image: Locator) =>
  image.evaluate(async (element: HTMLImageElement) => {
    await element.decode()
    return { file: new URL(element.src).pathname.split('/').pop(), width: element.naturalWidth, height: element.naturalHeight }
  })

const shownScene = (page: Page) => decodedImage(page.locator('.scene-art'))

test('18 cities are final and only Vienna and Warsaw stay listed as placeholders', () => {
  expect(finalCities).toHaveLength(18)
  const placeholderStops = catalog.cities
    .filter((city) => placeholderCityIds.includes(city.id))
    .flatMap((city) => readRoute(city.id).stops.map((stop) => stop.id))
  expect(placeholderStopIds).toEqual(placeholderStops)
})

for (const city of finalCities.filter((city) => city.id !== 'stockholm')) {
  test(`every stop of ${city.name.en} shows its final 1280 px scene without a description, up to the summary`, async ({ page }) => {
    const route = readRoute(city.id)
    await startCity(page, catalog.cities.indexOf(city))
    for (const [index, stop] of route.stops.entries()) {
      await expectState(page, 'question')
      await expect(page.locator('.play-title')).toHaveText(`${city.name.en} · ${index + 1}/10`)
      expect(await shownScene(page)).toEqual({ file: `${stop.id}.webp`, width: 1280, height: 1280 })
      await expect(page.locator('.scene-caption')).toHaveCount(0)
      await correctChoice(page, stop).click()
      await expectState(page, 'result')
      await page.locator('.next').click()
    }
    await expect(page.getByRole('heading', { name: 'Route complete' })).toBeVisible()
  })
}

test('a Warsaw placeholder scene still shows its description under the image', async ({ page }) => {
  const warsaw = catalog.cities.find((city) => city.id === 'warsaw')
  if (!warsaw) throw new Error('The catalog has no Warsaw.')
  const stop = readRoute('warsaw').stops[0]
  expect(placeholderStopIds).toContain(stop.id)
  await startCity(page, catalog.cities.indexOf(warsaw))
  await expectState(page, 'question')
  expect(await shownScene(page)).toEqual({ file: `${stop.id}.webp`, width: 1280, height: 1280 })
  await expect(page.locator('.scene-caption')).toHaveText(stop.sceneAlt.en)
})

test('every stop of Stockholm shows its final 1280 px scene without a description, and STO10 as its postcard in the summary, the collection and on the map', async ({ page }) => {
  const stockholm = catalog.cities.find((city) => city.id === 'stockholm')
  if (!stockholm) throw new Error('The catalog has no Stockholm.')
  expect(stockholm.postcard.sceneAsset).toBe('scenes/STO10.webp')
  const finalPostcard = { file: 'STO10.webp', width: 1280, height: 1280 }
  const route = readRoute('stockholm')
  await startCity(page, catalog.cities.indexOf(stockholm))
  for (const [index, stop] of route.stops.entries()) {
    await expectState(page, 'question')
    await expect(page.locator('.play-title')).toHaveText(`${stockholm.name.en} · ${index + 1}/10`)
    expect(await shownScene(page)).toEqual({ file: `${stop.id}.webp`, width: 1280, height: 1280 })
    await expect(page.locator('.scene-caption')).toHaveCount(0)
    await correctChoice(page, stop).click()
    await expectState(page, 'result')
    await page.locator('.next').click()
  }
  await expect(page.getByRole('heading', { name: 'Route complete' })).toBeVisible()
  expect(await decodedImage(page.locator('.summary-postcard img'))).toEqual(finalPostcard)

  await page.goto('/')
  await page.getByRole('button', { name: 'Collection' }).click()
  const card = page.locator('.postcard-card').filter({ has: page.getByText('Stockholm', { exact: true }) })
  // The collection loads its postcards lazily, so the card is brought into view first.
  await card.scrollIntoViewIfNeeded()
  expect(await decodedImage(card.locator('img'))).toEqual(finalPostcard)

  await page.goto('/')
  await page.getByRole('button', { name: 'City map' }).click()
  await page.locator('.city-row').filter({ has: page.getByText('Stockholm', { exact: true }).and(page.locator('.city-name')) }).click()
  expect(await decodedImage(page.getByRole('dialog', { name: 'Stockholm' }).getByRole('img', { name: 'Stockholm', exact: true }))).toEqual(finalPostcard)
})

test('Budapest shows B05 as its postcard in the summary, the collection card and detail with the B05 sentence, and on the map', async ({ page }) => {
  const budapest = catalog.cities.find((city) => city.id === 'budapest')
  if (!budapest) throw new Error('The catalog has no Budapest.')
  const postcardStop = readRoute('budapest').stops.find((stop) => stop.id === 'B05')
  if (!postcardStop) throw new Error('The Budapest route has no B05.')
  expect(budapest.postcard).toEqual({ stopId: 'B05', sceneAsset: 'scenes/B05.webp', sentence: postcardStop.feedback })
  const finalPostcard = { file: 'B05.webp', width: 1280, height: 1280 }
  await startCity(page, catalog.cities.indexOf(budapest))
  for (const stop of readRoute('budapest').stops) {
    await expectState(page, 'question')
    await correctChoice(page, stop).click()
    await expectState(page, 'result')
    await page.locator('.next').click()
  }
  await expect(page.getByRole('heading', { name: 'Route complete' })).toBeVisible()
  expect(await decodedImage(page.locator('.summary-postcard img'))).toEqual(finalPostcard)

  await page.goto('/')
  await page.getByRole('button', { name: 'Collection' }).click()
  const card = page.locator('.postcard-card').filter({ has: page.getByText('Budapest', { exact: true }) })
  // The collection loads its postcards lazily, so the card is brought into view first.
  await card.scrollIntoViewIfNeeded()
  expect(await decodedImage(card.locator('img'))).toEqual(finalPostcard)
  await card.click()
  const detail = page.getByRole('dialog', { name: 'Budapest' })
  expect(await decodedImage(detail.getByRole('img', { name: 'Budapest', exact: true }))).toEqual(finalPostcard)
  await expect(detail.locator('.postcard-sentence')).toHaveText(postcardStop.feedback.en)

  await page.goto('/')
  await page.getByRole('button', { name: 'City map' }).click()
  await page.locator('.city-row').filter({ has: page.getByText('Budapest', { exact: true }).and(page.locator('.city-name')) }).click()
  expect(await decodedImage(page.getByRole('dialog', { name: 'Budapest' }).getByRole('img', { name: 'Budapest', exact: true }))).toEqual(finalPostcard)
})
