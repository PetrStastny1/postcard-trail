import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { catalog, correctChoice, expectState, readRoute, seedStorage } from './game.ts'
import { progressWith } from './screens.ts'

// Brief §9: every stop of the 17 cities with delivered illustrations shows its final scene, decoded at full size and
// without the description a placeholder carries. Vienna and Warsaw keep their placeholders for now, Stockholm all but
// STO03 and STO05, which Petr delivered with PR #8, and STO10, its postcard scene, delivered after it.

const placeholderStopIds: string[] = JSON.parse(readFileSync(new URL('../public/scenes/placeholders.json', import.meta.url), 'utf8')).stopIds
const placeholderCityIds = ['stockholm', 'vienna', 'warsaw']
const finalCities = catalog.cities.filter((city) => !placeholderCityIds.includes(city.id))
const finalStockholmStopIds = ['STO03', 'STO05', 'STO10']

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

test('17 cities are final and only Stockholm without STO03, STO05 and STO10, Vienna and Warsaw stay listed as placeholders', () => {
  expect(finalCities).toHaveLength(17)
  const placeholderStops = catalog.cities
    .filter((city) => placeholderCityIds.includes(city.id))
    .flatMap((city) => readRoute(city.id).stops.map((stop) => stop.id))
    .filter((stopId) => !finalStockholmStopIds.includes(stopId))
  expect(placeholderStopIds).toEqual(placeholderStops)
})

for (const city of finalCities) {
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

test('a Stockholm placeholder scene still shows its description under the image', async ({ page }) => {
  const stockholm = catalog.cities.find((city) => city.id === 'stockholm')
  if (!stockholm) throw new Error('The catalog has no Stockholm.')
  const stop = readRoute('stockholm').stops[0]
  await startCity(page, catalog.cities.indexOf(stockholm))
  await expectState(page, 'question')
  expect(await shownScene(page)).toEqual({ file: `${stop.id}.webp`, width: 1280, height: 1280 })
  await expect(page.locator('.scene-caption')).toHaveText(stop.sceneAlt.en)
})

test('Stockholm shows STO03, STO05 and STO10 as final 1280 px scenes without a description, the rest as placeholders, and STO10 as its postcard in the summary, the collection and on the map', async ({ page }) => {
  const stockholm = catalog.cities.find((city) => city.id === 'stockholm')
  if (!stockholm) throw new Error('The catalog has no Stockholm.')
  expect(stockholm.postcard.sceneAsset).toBe('scenes/STO10.webp')
  const finalPostcard = { file: 'STO10.webp', width: 1280, height: 1280 }
  const route = readRoute('stockholm')
  expect(route.stops.map((stop) => stop.id)).toEqual(expect.arrayContaining(finalStockholmStopIds))
  await startCity(page, catalog.cities.indexOf(stockholm))
  for (const stop of route.stops) {
    await expectState(page, 'question')
    expect(await shownScene(page)).toEqual({ file: `${stop.id}.webp`, width: 1280, height: 1280 })
    if (finalStockholmStopIds.includes(stop.id)) await expect(page.locator('.scene-caption')).toHaveCount(0)
    else await expect(page.locator('.scene-caption')).toHaveText(stop.sceneAlt.en)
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
