import { expect, test, type Page } from '@playwright/test'
import { answer, catalog, cityName, currentQuestion, expectState, savedSection } from './game.ts'
import { mapDrawn } from './screens.ts'

// K19: one walk through the whole new format in a second engine (the CI runs it in Firefox, the default project in
// Chromium): a first Easy game from the title to its summary through the UI, then the map with a city detail and the
// collection. Nothing may break on the way, so any error the page reports fails the test.

const control = (page: Page, focusId: string) => page.locator(`[data-focus-id="${focusId}"]`).last()

/** Eight right and two wrong: enough for Hard, and both result states are drawn. */
const outcomes = ['correct', 'correct', 'wrong', 'correct', 'correct', 'correct', 'wrong', 'correct', 'correct', 'correct'] as const

test('smoke: a whole Easy game to its summary, the map with a city detail and the collection, without a page error', async ({ page }) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })

  await page.goto('/')
  await expect(page.locator('.title-progress li')).toHaveCount(4)
  await control(page, 'title-play').click()

  const playedCityIds: string[] = []
  for (const [index, outcome] of outcomes.entries()) {
    await expectState(page, 'question')
    const { question } = await currentQuestion(page)
    expect(question.level).toBe('easy')
    playedCityIds.push(question.cityId)
    await expect(page.locator('.choice')).toHaveCount(4)
    await answer(page, outcome)
    await expect(page.locator('.result-word')).toHaveText(outcome === 'correct' ? 'Correct!' : 'Not quite')
    await expect(page.locator('.next'), `Next after question ${index + 1}`).toBeVisible()
    await page.locator('.next').click()
  }
  expect(new Set(playedCityIds).size).toBe(10)

  await expect(page.locator('.summary-screen')).toBeVisible()
  await expect(page.locator('.summary-bar')).toContainText('Game complete')
  await expect(page.locator('.summary-score-value')).toHaveText('8/10')
  await expect(page.locator('.summary-city')).toHaveCount(10)
  await expect(page.locator('.summary-unlocked .fact-long')).toHaveText('Unlocked: Hard · 20 s')
  await expect(control(page, 'summary-next')).toBeVisible()
  expect(await savedSection(page, 'active-game')).toBeNull()

  await control(page, 'window-close').click()
  await control(page, 'title-map').click()
  await mapDrawn(page)
  await expect(page.locator('.city-row')).toHaveCount(catalog.cities.length)
  const firstCityId = playedCityIds[0]
  const firstCity = control(page, `map-city-${firstCityId}`)
  await expect(firstCity.locator('.city-count > [aria-hidden="true"]')).toHaveText('1/10')
  await firstCity.click()
  const detail = page.getByRole('dialog', { name: cityName(firstCityId), exact: true })
  await expect(detail).toBeVisible()
  await expect(detail.locator('.tile')).toHaveCount(10)
  await expect(detail.locator('.tile[data-tile="correct"]')).toHaveCount(1)
  await detail.locator('[data-focus-id="window-close"]').click()
  await expect(detail).toHaveCount(0)
  await control(page, 'window-close').click()

  await control(page, 'title-collection').click()
  await expect(page.locator('.collection-count')).toHaveText(`Postcards 0/${catalog.cities.length} · collection 0/${catalog.cities.length * 3}`)
  await expect(page.locator('.postcard-card')).toHaveCount(catalog.cities.length)
  await control(page, `collection-card-${firstCityId}`).click()
  const cardDetail = page.getByRole('dialog', { name: cityName(firstCityId), exact: true })
  await expect(cardDetail.locator('.postcard-blank-large')).toBeVisible()
  await expect(cardDetail.locator('.stamp-line')).toHaveCount(3)

  expect(errors).toEqual([])
})
