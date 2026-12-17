import { expect, test, type Page, type Route as RoutedRequest } from '@playwright/test'
import type { GameState } from '../src/game/logic/game.ts'
import { dealLevelGame } from '../src/game/logic/levelRounds.ts'
import { firstGameOpener, firstPlayerProgress } from '../src/game/logic/playerProgress.ts'
import { answer, catalog, continueGame, expectState, levelGame, playStops, recordedEvents, savedSection, seedGame, seededStops, storageKey } from './game.ts'

// Races between tabs and between loading and the player, found by the review of the whole first version.

const today = '2026-12-05'
const routes = '**/src/content/routes/*.json'

/** Holds every request for `pattern` until `release()`; `requested` resolves on the first one. */
function holdRequests(page: Page, pattern: string) {
  const held: RoutedRequest[] = []
  let released = false
  const requested = new Promise<void>((resolve) => {
    void page.route(pattern, (request) => {
      resolve()
      if (released) return void request.continue()
      held.push(request)
    })
  })
  return {
    requested,
    release: async () => {
      released = true
      await Promise.all(held.map((request) => request.continue()))
    },
  }
}

const activeGameOf = (page: Page) => page.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))

/** A removed game leaves the section empty, a game never saved leaves no section. */
const savedActiveGame = async (page: Page) => (await savedSection<{ game: GameState } | null>(page, 'active-game')) ?? null

test('Discard and start keeps a game another tab started after the player confirmed the discard', async ({ context }) => {
  const tabA = await context.newPage()
  await seedGame(tabA, levelGame('hard', { gameId: 'confirmed-game' }), { 'unlocked-levels': ['easy', 'hard'] })
  await tabA.goto('/')
  const tabB = await context.newPage()
  await tabB.goto('/')
  // The confirmation names the saved game; this one is a Hard game.
  await tabB.getByRole('button', { name: 'Levels' }).click()
  const easy = tabB.locator('.level-card').filter({ has: tabB.getByRole('heading', { name: 'Easy' }) })
  const held = holdRequests(tabB, routes)
  await easy.getByRole('button').click()
  await tabB.getByRole('dialog', { name: 'Discard your Hard game in progress?' }).getByRole('button', { name: 'Discard and start' }).click()
  await held.requested

  // Tab A discards the same game and starts its own while tab B waits for its routes.
  await tabA.getByRole('button', { name: 'Levels' }).click()
  await tabA.locator('.level-card').filter({ has: tabA.getByRole('heading', { name: 'Easy' }) }).getByRole('button').click()
  await tabA.getByRole('dialog', { name: 'Discard your Hard game in progress?' }).getByRole('button', { name: 'Discard and start' }).click()
  await expectState(tabA, 'question')
  const gameOfTabA = await activeGameOf(tabA)
  expect(gameOfTabA).not.toContain('confirmed-game')
  await held.release()

  await expect(tabB.locator('#app')).not.toHaveAttribute('data-route-loading')
  await expect(tabB.locator('.play')).toHaveCount(0)
  await expect(tabB.locator('.title-play')).toBeFocused()
  expect(await activeGameOf(tabB)).toBe(gameOfTabA)
  expect((await recordedEvents(tabB)).filter((event) => event.name === 'game_left' || event.name === 'game_started')).toEqual([])
  await expect(tabA.getByRole('dialog', { name: 'Game paused' })).toHaveCount(0)
})

test('a daily challenge finished in another tab while the routes load is not started again', async ({ context }) => {
  const tabA = await context.newPage()
  await tabA.clock.install({ time: new Date(`${today}T08:00:00Z`) })
  await tabA.goto('/')
  const tabB = await context.newPage()
  await tabB.clock.install({ time: new Date(`${today}T08:00:00Z`) })
  await tabB.goto('/')
  const dailyRoute = holdRequests(tabB, routes)
  await tabB.getByRole('button', { name: 'Daily challenge' }).click()
  await tabB.getByRole('button', { name: 'Start' }).click()
  await dailyRoute.requested

  await tabA.getByRole('button', { name: 'Daily challenge' }).click()
  await tabA.getByRole('button', { name: 'Start' }).click()
  for (let index = 0; index < 5; index++) {
    await answer(tabA, 'correct')
    await tabA.locator('.next').click()
  }
  await expect(tabA.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
  const dailyResults = await savedSection(tabA, 'daily-scores')
  await dailyRoute.release()

  await expect(tabB.locator('#app')).not.toHaveAttribute('data-route-loading')
  await expect(tabB.locator('.play')).toHaveCount(0)
  await expect(tabB.locator('.daily-state')).toHaveText('Done for today. A new challenge comes tomorrow.')
  await expect(tabB.locator('.daily-actions').getByRole('button')).toHaveText(['Play · Easy'])
  expect(await savedActiveGame(tabB)).toBeNull()
  expect(await savedSection(tabB, 'daily-scores')).toEqual(dailyResults)
  expect(await recordedEvents(tabB)).toEqual([])
})

test.describe('settings opened while the route loads', () => {
  async function openSettingsWhileLoading(page: Page) {
    const parisRoute = holdRequests(page, routes)
    await page.goto('/')
    await page.locator('.title-play').click()
    await parisRoute.requested
    await page.getByRole('button', { name: 'Settings' }).click()
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await expect(settings).toBeVisible()
    await parisRoute.release()
    // The route has arrived; the run must still not begin under the open window.
    await page.waitForTimeout(1_000)
    await expect(page.locator('.play')).toHaveCount(0)
    expect(await savedActiveGame(page)).toBeNull()
    return settings
  }

  test('the run begins only once settings close, with its full time', async ({ page }) => {
    const settings = await openSettingsWhileLoading(page)
    await settings.getByRole('button', { name: 'Close' }).click()
    await expectState(page, 'question')
    await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
    const game = (await savedSection<{ game: GameState }>(page, 'active-game')).game
    expect(game.remainingMs).toBe(game.stops[0].timeLimitMs)
    expect(await recordedEvents(page)).toEqual([{ name: 'game_started', mode: 'easy', resumed: false }])
  })

  test('Home in settings cancels the start', async ({ page }) => {
    const settings = await openSettingsWhileLoading(page)
    await settings.getByRole('button', { name: 'Home' }).click()
    await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.locator('.play')).toHaveCount(0)
    expect(await savedActiveGame(page)).toBeNull()
    expect(await recordedEvents(page)).toEqual([])
  })
})

async function failRouteUnderSettings(page: Page) {
  const held: RoutedRequest[] = []
  const failRoute = () => held.forEach((request) => void request.abort())
  const routeRequested = new Promise<void>((requested) => {
    void page.route(routes, (request) => {
      requested()
      held.push(request)
    })
  })
  await page.goto('/')
  await page.locator('.title-play').click()
  await routeRequested
  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await expect(settings).toBeVisible()
  failRoute()
  // The load has failed; its error must not be drawn under the open window.
  await page.waitForTimeout(1_000)
  await expect(page.locator('.route-error-screen')).toHaveCount(0)
  await expect(page.locator('#app')).toHaveAttribute('data-route-loading')
  return settings
}

test('a route that fails to load under open settings shows its error once settings close, with the focus on Try again', async ({ page }) => {
  const settings = await failRouteUnderSettings(page)
  await settings.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.route-error-screen')).toBeVisible()
  await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('[data-focus-id="route-retry"]')).toBeFocused()
  expect(await savedActiveGame(page)).toBeNull()
})

test('Home in settings opened while the route fails to load shows the title, not the error', async ({ page }) => {
  const settings = await failRouteUnderSettings(page)
  await settings.getByRole('button', { name: 'Home' }).click()
  await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
  await expect(page.locator('.title-play')).toBeVisible()
  await expect(page.locator('.route-error-screen')).toHaveCount(0)
})

const mismatches: { name: string; change(game: GameState): GameState }[] = [
  { name: 'a stop ID', change: (game) => ({ ...game, stops: game.stops.map((stop, index) => (index === 4 ? { ...stop, stopId: 'PAR99' } : stop)) }) },
  {
    name: 'a choice ID',
    change: (game) => ({
      ...game,
      stops: game.stops.map((stop, index) => (index === 0 ? { ...stop, choiceIds: stop.choiceIds.map((id) => (id === stop.correctChoiceId ? id : `${id}-old`)) } : stop)),
    }),
  },
  { name: 'a city ID', change: (game) => ({ ...game, stops: game.stops.map((stop, index) => (index === 2 ? { ...stop, cityId: 'atlantis' } : stop)) }) },
]

for (const mismatch of mismatches) {
  test(`a saved game with ${mismatch.name} the routes do not have is removed on Continue and the player is told once`, async ({ page }) => {
    const dailyScores = { '2026-12-01': { correct: 2, questionCount: 3 } }
    await seedGame(page, mismatch.change(levelGame('easy', { gameId: 'old-game' })), { 'daily-scores': dailyScores })
    await page.goto('/')
    await page.locator('.title-play').click()

    await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
    await expect(page.locator('.play')).toHaveCount(0)
    await expect(page.locator('.title-play')).toBeFocused()
    await expect(page.locator('.title-play')).toHaveText('Play · Easy')
    const notice = page.getByRole('status').filter({ hasText: 'Your saved game no longer matches this version of the game' })
    await expect(notice).toBeVisible()
    expect(await savedActiveGame(page)).toBeNull()
    expect(await savedSection(page, 'daily-scores')).toEqual(dailyScores)
    expect(await recordedEvents(page)).toEqual([])

    await notice.getByRole('button', { name: 'Close the notice' }).click()
    await expect(notice).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
  })
}

test('a saved game that matches its routes still continues', async ({ page }) => {
  await seedGame(page, levelGame())
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('a pause opened while the third scene loads offers the skip once the scene shows', async ({ page }) => {
  const thirdScene = holdRequests(page, `**/scenes/${seededStops[2].id}.webp`)
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await playStops(page, seededStops.slice(0, 2), 'correct')
  await expectState(page, 'loading')
  await page.keyboard.press('Escape')
  const pause = page.getByRole('dialog', { name: 'Paused' })
  await expect(pause).toBeVisible()
  await expect(pause.getByRole('button', { name: 'Skip the question' })).toHaveCount(0)
  await pause.getByRole('button', { name: 'Continue' }).focus()

  await thirdScene.release()
  await expect(pause.getByRole('button', { name: 'Skip the question' })).toBeVisible()
  await expect(pause.getByRole('button', { name: 'Continue' })).toBeFocused()
})

test('a round that ends in another tab while the routes load deals the game again from the new round', async ({ page }) => {
  const held: RoutedRequest[] = []
  let holding = true
  await page.route(routes, (request) => {
    if (holding) held.push(request)
    else void request.continue()
  })
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect.poll(() => held.length).toBe(10)
  // Another tab finished the Easy round meanwhile: round 2 with all cities of the catalog.
  const cityIds = catalog.cities.map((city) => city.id).sort()
  const round = (number: number) => ({ number, cityIds, playedIds: [], nextRoundPlayedIds: [] })
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })), [
    storageKey('level-rounds'),
    { easy: round(2), hard: round(1), expert: round(1) },
  ] as const)
  holding = false
  await Promise.all(held.map((request) => request.continue()))
  await expectState(page, 'question')
  const game = (await savedSection<{ game: GameState }>(page, 'active-game')).game
  expect(game.stops.every((question) => question.levelRoundNumber === 2)).toBe(true)
  expect((await recordedEvents(page)).filter((event) => event.name === 'game_started')).toHaveLength(1)
})

test('a city played in another tab while the routes load deals the game again, so it does not open with that city', async ({ page }) => {
  // Play deals from Math.random; a fixed one makes the first deal known, so the other tab can play exactly its first city.
  await page.addInitScript(() => {
    Math.random = () => 0.5
  })
  // The app deals the player's very first Easy game with the curated opener (PAR01, LON01, ROM01), so this deal does too.
  const progress = firstPlayerProgress(catalog)
  const firstDeal = dealLevelGame({
    level: 'easy',
    round: progress.levelRounds.easy,
    catalog,
    lastPlayedCityId: null,
    random: () => 0.5,
    opener: firstGameOpener(progress, 'easy'),
  })
  const firstCityId = firstDeal.questions[0].cityId
  const held: RoutedRequest[] = []
  let holding = true
  await page.route(routes, (request) => {
    if (holding) held.push(request)
    else void request.continue()
  })
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect.poll(() => held.length).toBe(10)
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })), [
    storageKey('last-played-city'),
    { cityId: firstCityId, gameStartedAtMs: 1, questionNumber: 3 },
  ] as const)
  holding = false
  await Promise.all(held.map((request) => request.continue()))
  await expectState(page, 'question')
  const game = (await savedSection<{ game: GameState }>(page, 'active-game')).game
  expect(game.stops[0].cityId).not.toBe(firstCityId)
  expect(game.stops.map((question) => question.cityId).sort()).toEqual(firstDeal.questions.map((question) => question.cityId).sort())
  expect((await recordedEvents(page)).filter((event) => event.name === 'game_started')).toHaveLength(1)
})
