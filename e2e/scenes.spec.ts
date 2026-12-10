import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Difficulty } from '../src/content/types.ts'
import { levels } from '../src/game/logic/levelRounds.ts'
import { allStops, catalog, continueGame, correctChoice, expectState, levelGame, readRoute, seedGame, seedStorage, storageKey } from './game.ts'

// Brief §9: every stop of all 20 cities shows its final scene, decoded at full size and without the description a
// placeholder carries; Vienna and Warsaw were the last to get theirs on 2 December 2026. The description under a
// placeholder is checked in play.spec.ts and atlas.spec.ts with a substituted list. Stockholm's postcard STO10 and
// Budapest's postcard, B05 since 30 November 2026, are checked on their own in the summary, the collection and on the map.

const placeholderStopIds: string[] = JSON.parse(readFileSync(new URL('../public/scenes/placeholders.json', import.meta.url), 'utf8')).stopIds

/** The natural size of an image once it has decoded, and the file it came from. */
const decodedImage = (image: Locator) =>
  image.evaluate(async (element: HTMLImageElement) => {
    await element.decode()
    return { file: new URL(element.src).pathname.split('/').pop(), width: element.naturalWidth, height: element.naturalHeight }
  })

const shownScene = (page: Page) => decodedImage(page.locator('.scene-art'))
const questionsOf = (level: Difficulty) => catalog.cities.flatMap((city) => city.questionIds[level])

test('all 20 cities are final and no scene is listed as a placeholder', () => {
  expect(catalog.cities).toHaveLength(20)
  expect(catalog.cities.flatMap((city) => readRoute(city.id).stops)).toHaveLength(200)
  expect(placeholderStopIds).toEqual([])
})

test('every question shows its 1024 px scene without a description under it', async ({ page }) => {
  test.setTimeout(5 * 60_000)
  // Without it the window of the daily reward covers the title after the first game, which began at 1 ms, in 1970.
  await seedStorage(page, {})
  await page.goto('/')
  let gameNumber = 0
  for (const level of levels) {
    const questionIds = questionsOf(level)
    for (let start = 0; start < questionIds.length; start += 10) {
      // Ten questions of the level in a saved game, continued from the title; × saves it and leaves.
      const game = levelGame(level, { questionIds: questionIds.slice(start, start + 10), gameId: `scenes-${++gameNumber}` })
      await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })), [storageKey('active-game'), { ownerTabId: 'scenes', game }] as const)
      await continueGame(page)
      for (const [index, question] of game.stops.entries()) {
        const stop = allStops.get(question.stopId)
        if (!stop) throw new Error(`No stop ${question.stopId}`)
        if (index > 0) await page.locator('.next').click()
        await expectState(page, 'question')
        expect(await shownScene(page)).toEqual({ file: `${stop.id}.webp`, width: 1024, height: 1024 })
        await expect(page.locator('.scene-caption')).toHaveCount(0)
        await correctChoice(page, stop).click()
        await expectState(page, 'result')
      }
      await page.locator('[data-focus-id="play-leave"]').click()
    }
  }
})

for (const { cityId, postcardStopId } of [
  { cityId: 'stockholm', postcardStopId: 'STO10' },
  { cityId: 'budapest', postcardStopId: 'B05' },
]) {
  test(`${cityId} shows ${postcardStopId} as its postcard in the summary, the collection card and detail with its sentence, and on the map`, async ({ page }) => {
    const city = catalog.cities.find((candidate) => candidate.id === cityId)
    if (!city) throw new Error(`The catalog has no ${cityId}.`)
    const postcardStop = allStops.get(postcardStopId)
    if (!postcardStop) throw new Error(`No stop ${postcardStopId}.`)
    expect(city.postcard).toEqual({ stopId: postcardStopId, sceneAsset: `scenes/${postcardStopId}.webp`, sentence: postcardStop.feedback })
    const finalPostcard = { file: `${postcardStopId}.webp`, width: 1024, height: 1024 }
    const [firstEasy, secondEasy] = city.questionIds.easy
    // One Easy question of the city already right and its postcard stop played, so this game earns the postcard.
    const others = catalog.cities.filter((candidate) => ![cityId, 'prague'].includes(candidate.id)).slice(0, 9)
    const game = levelGame('easy', { questionIds: [secondEasy, ...others.map((candidate) => candidate.questionIds.easy[0])] })
    await seedGame(page, game, { 'correct-questions': [firstEasy], 'played-questions': [firstEasy, postcardStopId] })
    await page.goto('/')
    await continueGame(page)
    for (const question of game.stops) {
      await expectState(page, 'question')
      await correctChoice(page, allStops.get(question.stopId) ?? postcardStop).click()
      await expectState(page, 'result')
      await page.locator('.next').click()
    }
    await expect(page.getByRole('heading', { name: 'Game complete' })).toBeVisible()
    const newPostcard = page.locator('.summary-gain[data-piece="postcard"]').filter({ hasText: city.name.en })
    await expect(newPostcard).toHaveCount(1)
    expect(await decodedImage(newPostcard.locator('.summary-stamp img'))).toEqual(finalPostcard)

    await page.goto('/')
    await page.getByRole('button', { name: 'Collection' }).click()
    const card = page.locator('.postcard-card').filter({ has: page.getByText(city.name.en, { exact: true }) })
    // The collection loads its postcards lazily, so the card is brought into view first.
    await card.scrollIntoViewIfNeeded()
    expect(await decodedImage(card.locator('img'))).toEqual(finalPostcard)
    await card.click()
    const detail = page.getByRole('dialog', { name: city.name.en })
    expect(await decodedImage(detail.getByRole('img', { name: city.name.en, exact: true }))).toEqual(finalPostcard)
    await expect(detail.locator('.postcard-sentence')).toHaveText(postcardStop.feedback.en)

    await page.goto('/')
    await page.getByRole('button', { name: 'Map' }).click()
    await page.locator('.city-row').filter({ has: page.getByText(city.name.en, { exact: true }).and(page.locator('.city-name')) }).click()
    expect(await decodedImage(page.getByRole('dialog', { name: city.name.en }).locator('.postcard-art'))).toEqual(finalPostcard)
  })
}
