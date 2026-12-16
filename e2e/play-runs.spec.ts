import { expect, test, type Page } from '@playwright/test'
import { reduceRun } from '../src/game/logic/run.ts'
import type { GameState } from '../src/game/logic/game.ts'
import {
  answer,
  catalog,
  cityName,
  continueGame,
  correctChoice,
  dailyGame,
  dailyQuestionResults,
  expectState,
  levelGame,
  playStops,
  recordedEvents,
  savedGame,
  savedSection,
  seedGame,
  seededStops,
  startParis,
  stopById,
  storageKey,
  textOutsideChoices,
} from './game.ts'
import { summaryClose } from './screens.ts'

/** A game answered with the given outcome up to its summary phase (or only up to the last result), as the rules play it. */
function playedGame(game: GameState, outcome: 'correct' | 'wrong', { untilLastResult = false } = {}): GameState {
  let played = game
  for (let index = 0; index < game.stops.length; index++) {
    const question = played.stops[index]
    const choiceId = outcome === 'correct' ? question.correctChoiceId : (question.choiceIds.find((id) => id !== question.correctChoiceId) ?? '')
    played = reduceRun(played, { type: 'sceneReady', round: played.round })
    played = reduceRun(played, { type: 'choose', round: played.round, choiceId, elapsedMs: 1_000 })
    if (untilLastResult && index === game.stops.length - 1) return played
    played = reduceRun(played, { type: 'next', round: played.round })
  }
  return played
}

const elsewhere = (page: Page) => page.getByRole('dialog', { name: 'Game paused' })
/** The primary Home under the sentence; the window bar has its own Home too. */
const elsewhereHome = (page: Page) => elsewhere(page).locator('.sheet-body').getByRole('button', { name: 'Home' })

async function expectStoppedForOtherTab(page: Page) {
  await expect(elsewhere(page)).toBeVisible()
  await expect(elsewhere(page)).toContainText('This game continues in another tab.')
  await expect(elsewhereHome(page)).toBeFocused()
}

const stars = (page: Page) => page.locator('.title-progress li').nth(2)

test('a game saved in its summary phase completes at start without Continue, and a second reload adds nothing', async ({ page }) => {
  await seedGame(page, playedGame(levelGame(), 'correct'))
  await page.goto('/')
  await expect(page.locator('.title-play')).toHaveText('Play · Easy')
  await expect(stars(page)).toHaveText('33 stars in total')
  expect(await recordedEvents(page)).toEqual([])
  expect(await savedSection(page, 'active-game')).toBeNull()
  const games = await savedSection(page, 'games')
  expect(Object.values(games as object)).toEqual([{ level: 'easy', correct: 10 }])

  await page.reload()
  await expect(stars(page)).toHaveText('33 stars in total')
  expect(await savedSection(page, 'games')).toEqual(games)
  expect(await recordedEvents(page)).toEqual([])
})

test('rewards that fail to save at the last Next complete after a reload and cannot be discarded by a new game', async ({ page }) => {
  await seedGame(page, playedGame(levelGame(), 'wrong', { untilLastResult: true }))
  await page.goto('/')
  await continueGame(page)
  await expectState(page, 'result')
  // Only this page, so the reload below has a working store again.
  await page.evaluate((gamesKey) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === gamesKey) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  }, storageKey('games'))
  await page.locator('.next').click()

  await expect(page.getByRole('heading', { name: 'Game complete' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'This browser is not saving the game.' })).toBeVisible()
  expect((await savedGame(page)).phase).toBe('summary')
  expect(await savedSection(page, 'games')).toBeUndefined()
  expect((await recordedEvents(page)).filter((event) => event.name === 'game_completed')).toHaveLength(1)

  // The finished game is no game in progress any more: the next game starts without asking to discard it.
  await page.getByRole('button', { name: 'Next game' }).click()
  await expectState(page, 'question')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // The session kept the saved game in memory after the failure, so the new game was not saved either; the reload
  // completes the finished one once.
  await page.reload()
  await expect(page.locator('.title-play')).toHaveText('Play · Easy')
  expect(Object.values((await savedSection(page, 'games')) as object)).toEqual([{ level: 'easy', correct: 0 }])
  await page.reload()
  expect(Object.values((await savedSection(page, 'games')) as object)).toEqual([{ level: 'easy', correct: 0 }])
  expect(await recordedEvents(page)).toEqual([])
})

test('a saved daily game keeps the place hidden and completes after the fifth Next on the daily summary', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
  const game = dailyGame('2026-12-05')
  await seedGame(page, game)
  await page.goto('/')
  await expect(page.locator('.title-play')).toHaveText('Continue · Daily challenge 1/5')
  await continueGame(page)
  for (const [index, question] of game.stops.entries()) {
    const stop = stopById(question.stopId)
    await expectState(page, 'question')
    await expect(page.locator('.trail li')).toHaveCount(5)
    if (!question.hidesCityBeforeAnswer) await expect(page.locator('.play-pill')).toHaveText(`${cityName(question.cityId)} Question ${index + 1} of 5`)
    const text = await textOutsideChoices(page)
    for (const place of [stop.place.en, stop.place.cs]) expect(text).not.toContain(place.toLowerCase())
    await correctChoice(page, stop).click()
    await expect(page.locator('.result-sentence')).toHaveText(stop.feedback.en)
    await page.locator('.next').click()
  }
  await expect(page.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
  await expect(page.locator('.summary-score-value')).toHaveText('5/5')
  await expect(page.locator('.summary-facts .fact-long')).toHaveText(['Day streak 1'])
  const events = await recordedEvents(page)
  expect(events[0]).toEqual({ name: 'game_started', mode: 'daily', resumed: true })
  expect(events.filter((event) => event.name === 'question_resolved').map((event) => event.name === 'question_resolved' && [event.index, event.mode])).toEqual(
    [1, 2, 3, 4, 5].map((index) => [index, 'daily']),
  )
  expect(events.slice(-4)).toEqual([
    { name: 'game_completed', mode: 'daily', correct: 5, stars: 0 },
    { name: 'daily_completed', utcDate: '2026-12-05', correct: 5 },
    { name: 'coins_earned', amount: 10, reason: 'answer' },
    { name: 'rewarded_ad_offered', placement: 'double' },
  ])
  expect(await savedSection(page, 'daily-scores')).toEqual({ '2026-12-05': { correct: 5, questionCount: 5, questions: dailyQuestionResults(game, ['correct', 'correct', 'correct', 'correct', 'correct']) } })
  await summaryClose(page).click()
  await expect(stars(page)).toHaveText('00 stars in total')
  await expect(page.locator('.title-progress li').nth(3)).toHaveText('streak 1 day')
})

test.describe('two tabs', () => {
  test('when the second tab continues the game, the first stops, writes nothing more and offers Home', async ({ context }) => {
    const first = await context.newPage()
    await startParis(first)
    const second = await context.newPage()
    await second.goto('/')
    await second.locator('.title-play').click()
    await expect(second.getByRole('dialog', { name: 'Paused' })).toBeVisible()

    await expectStoppedForOtherTab(first)
    const stored = await first.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))
    await first.keyboard.press('1')
    await first.waitForTimeout(1_200)
    expect(await first.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))).toBe(stored)

    await expect(elsewhereHome(first)).toHaveClass(/primary/)
    await elsewhereHome(first).click()
    await expect(first.locator('.title-play')).toHaveText('Continue · Easy 1/10')
    expect(await first.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))).toBe(stored)
    expect((await recordedEvents(first)).filter((event) => event.name === 'game_left')).toEqual([])
  })

  test.describe('without the storage event', () => {
    test.beforeEach(async ({ context }) => {
      // Registered before the game's listener, so the first tab never hears that the game moved. The first tab's clock
      // stands (`pausedClock`): both pages stay visible in a headless browser, so its countdown would otherwise run on
      // and the checkpoint of its next whole second would find the other owner before the step each test looks at.
      await context.addInitScript(() => addEventListener('storage', (event) => event.stopImmediatePropagation()))
    })

    test('coming back to the page finds that another tab owns the game', async ({ context }) => {
      const first = await context.newPage()
      await startParis(first, { pausedClock: true })
      const second = await context.newPage()
      await second.goto('/')
      await second.locator('.title-play').click()
      await expect(second.getByRole('dialog', { name: 'Paused' })).toBeVisible()
      await expect(elsewhere(first)).toHaveCount(0)

      await first.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await expectStoppedForOtherTab(first)
    })

    test('a checkpoint refused as notOwner stops the tab', async ({ context }) => {
      const first = await context.newPage()
      await startParis(first, { pausedClock: true })
      const second = await context.newPage()
      await second.goto('/')
      await second.locator('.title-play').click()
      await expect(second.getByRole('dialog', { name: 'Paused' })).toBeVisible()
      const stored = await first.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))

      await correctChoice(first, seededStops[0]).click()
      await expectStoppedForOtherTab(first)
      expect(await first.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))).toBe(stored)
    })
  })
})

for (const viewport of [
  { width: 375, height: 812 },
  { width: 320, height: 568 },
]) {
  test.describe(`touch phone ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })

    test('a whole Easy game by tap ends on the summary with Next game in view, and Hard is unlocked', async ({ page }) => {
      await page.goto('/')
      await page.locator('.title-play').tap()
      for (let index = 0; index < 10; index++) {
        await answer(page, 'correct', 'en', (target) => target.tap())
        await page.locator('.next').tap()
      }
      await expect(page.getByRole('heading', { name: 'Game complete' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Next game' })).toBeInViewport()
      await expect(page.locator('.summary-unlocked .fact-long')).toHaveText('Unlocked: Hard · 20 s')
      await summaryClose(page).tap()
      await expect(stars(page)).toHaveText('33 stars in total')
    })
  })
}

test('a reload in the middle of a game continues at the same question', async ({ page }) => {
  await startParis(page)
  await playStops(page, seededStops.slice(0, 3), 'correct')
  await expectState(page, 'question')
  await page.reload()
  await expect(page.locator('.title-play')).toHaveText('Continue · Easy 4/10')
  await continueGame(page)
  await expect(page.locator('.play-pill')).toHaveText('Berlin Question 4 of 10')
  await expect(page.locator('.streak')).toHaveText('Streak 3')
})

for (const stopId of ['PAR02', 'P01']) {
  test(`the flag question ${stopId} names neither its city nor its place before the result (K9)`, async ({ page }) => {
    // The flag question second, so the flight to it is checked too.
    const level = stopById(stopId).difficulty
    const flagCityId = catalog.cities.find((candidate) => candidate.questionIds[level].includes(stopId))?.id
    const others = catalog.cities
      .filter((candidate) => ![flagCityId, 'paris', 'prague'].includes(candidate.id))
      .slice(0, 9)
      .map((candidate) => candidate.questionIds[level][0])
    const seeded = levelGame(level, { questionIds: [others[0], stopId, ...others.slice(1)] })
    const flagIndex = seeded.stops.findIndex((question) => question.stopId === stopId)
    const city = seeded.stops[flagIndex].cityId
    const names = [cityName(city, 'en'), cityName(city, 'cs')].map((name) => name.toLowerCase())
    await startParis(page, { game: seeded })
    if (flagIndex > 0) {
      await correctChoice(page, stopById(seeded.stops[0].stopId)).click()
      await page.locator('.next').click()
      // The dot flies to a question mark, with no name of the city it lands in.
      await expect(page.locator('.flight-unknown')).toBeVisible()
      await expect(page.locator('.flight')).not.toContainText(cityName(city))
      // The name of the city the dot leaves (London, near the middle of the cut) stays whole and clear of the mark.
      const placement = await page.evaluate(() => {
        const svg = document.querySelector('.flight svg')?.getBoundingClientRect()
        const name = document.querySelector('.flight-name')?.getBoundingClientRect()
        const mark = document.querySelector('.flight-unknown')?.getBoundingClientRect()
        if (!svg || !name || !mark) return 'missing'
        const inside = name.left >= svg.left && name.right <= svg.right && name.top >= svg.top && name.bottom <= svg.bottom
        const overlap = name.left < mark.right && mark.left < name.right && name.top < mark.bottom && mark.top < name.bottom
        return { inside, overlap }
      })
      expect(placement).toEqual({ inside: true, overlap: false })
    }
    await expectState(page, 'question')
    await expect(page.locator('.play-pill')).toHaveText(`Question ${flagIndex + 1} of 10`)
    await expect(page.locator('.stake')).toHaveText(/^At stake: (Postcard|Silver stamp|Gold stamp)$/)
    const before = await textOutsideChoices(page)
    for (const name of names) expect(before).not.toContain(name)
    await page.keyboard.press('Escape')
    const paused = await textOutsideChoices(page)
    for (const name of names) expect(paused).not.toContain(name)
    await page.getByRole('dialog', { name: 'Paused' }).getByRole('button', { name: 'Continue' }).click()
    await correctChoice(page, stopById(stopId)).click()
    await expect(page.locator('.play-pill')).toHaveText(`${cityName(city)} Question ${flagIndex + 1} of 10`)
  })
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`while the routes load after Play a bar across the top shows the game is working (${reducedMotion} motion)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    const held: (() => void)[] = []
    await page.route('**/src/content/routes/*.json', (route) => {
      held.push(() => void route.continue())
    })
    await page.goto('/')
    await page.locator('.title-play').click()
    await expect.poll(() => held.length).toBe(10)
    await expect(page.locator('#app')).toHaveAttribute('aria-busy', 'true')
    const bar = await page.evaluate(() => {
      const app = document.querySelector('#app') as HTMLElement
      const track = getComputedStyle(app, '::before')
      const segment = getComputedStyle(app, '::after')
      return {
        cursor: getComputedStyle(app).cursor,
        track: [track.position, track.top, track.height, track.width, track.backgroundColor],
        segment: [segment.height, segment.backgroundColor, segment.animationName],
        viewport: `${innerWidth}px`,
      }
    })
    expect(bar.cursor).toBe('progress')
    expect(bar.track).toEqual(['fixed', '0px', '4px', bar.viewport, 'rgb(31, 95, 138)'])
    expect(bar.segment).toEqual(['4px', 'rgb(233, 176, 79)', reducedMotion === 'reduce' ? 'none' : 'route-loading-bar'])

    for (const release of held) release()
    await expectState(page, 'question')
    await expect(page.locator('#app')).not.toHaveAttribute('aria-busy')
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#app') as HTMLElement, '::before').content)).toBe('none')
  })
}

for (const start of ['level', 'daily'] as const) {
  test(`a ${start} start without a discard keeps a game another tab started while the routes loaded`, async ({ page }) => {
    const otherGame = levelGame('easy', { gameId: 'other-game' })
    const held: (() => void)[] = []
    await page.route('**/src/content/routes/*.json', (route) => {
      held.push(() => void route.continue())
    })
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await page.goto('/')
    if (start === 'level') await page.locator('.title-play').click()
    else {
      await page.getByRole('button', { name: 'Daily challenge' }).click()
      await page.getByRole('button', { name: 'Start' }).click()
    }
    await expect.poll(() => held.length).toBeGreaterThan(0)
    const otherSave = JSON.stringify({ version: 1, data: { ownerTabId: 'other-tab', game: otherGame } })
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [storageKey('active-game'), otherSave])
    for (const release of held) release()

    await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
    await expect(page.locator('.play')).toHaveCount(0)
    await expect(page.locator('.title-play')).toBeFocused()
    expect(await page.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))).toBe(otherSave)
    expect((await recordedEvents(page)).filter((event) => event.name === 'game_started' || event.name === 'game_left')).toEqual([])
  })
}

test('a route load error takes the focus on Try again, and Escape works like × back to the title', async ({ page }) => {
  await page.route('**/src/content/routes/*.json', (route) => route.abort())
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect(page.getByRole('alert')).toHaveText(/The questions could not load\./)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.title-play')).toBeFocused()
  expect(await savedSection(page, 'active-game')).toBeUndefined()
})

test('a failed placeholders.json is a load failure, and Try again starts the game with the scene caption', async ({ page }) => {
  let failing = true
  await page.route('**/scenes/placeholders.json', (route) => (failing ? route.abort() : route.fulfill({ json: { stopIds: [seededStops[0].id] } })))
  await seedGame(page, levelGame())
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect(page.getByRole('alert')).toHaveText(/The questions could not load\./)
  failing = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('dialog', { name: 'Paused' }).getByRole('button', { name: 'Continue' }).click()
  await expectState(page, 'question')
  await expect(page.locator('.play-pill')).toHaveText('Paris Question 1 of 10')
  await expect(page.locator('.scene-caption')).toHaveText(seededStops[0].sceneAlt.en)
})

test('routes that fail to load offer Try again and Home, and the retry starts the game', async ({ page }) => {
  let failing = true
  await page.route('**/src/content/routes/*.json', (route) => (failing ? route.abort() : route.continue()))
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect(page.getByRole('alert')).toHaveText(/The questions could not load\./)
  await expect(page.getByRole('button', { name: 'Home', exact: true })).toBeVisible()
  expect(await savedSection(page, 'active-game')).toBeUndefined()
  failing = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expectState(page, 'question')
  // The deal is random, and a flag question names no city before its result.
  await expect(page.locator('.play-pill')).toHaveText(/Question 1 of 10$/)
})

for (const size of [
  { width: 320, height: 568 },
  { width: 568, height: 320 },
  { width: 1440, height: 900 },
]) {
  test(`at ${size.width} × ${size.height} the flight from Paris and from London to a flag question keeps each name whole and clear of the question mark`, async ({ page }) => {
    await page.setViewportSize(size)
    for (const first of ['PAR01', 'LON01']) {
      const others = catalog.cities.filter((candidate) => !['paris', 'london', 'prague'].includes(candidate.id)).slice(0, 8)
      await seedGame(page, levelGame('easy', { questionIds: [first, 'P01', ...others.map((candidate) => candidate.questionIds.easy[0])], gameId: `flight-${first}` }))
      await page.goto('/')
      await continueGame(page)
      await correctChoice(page, stopById(first)).click()
      await page.locator('.next').click()
      await expect(page.locator('.flight-unknown')).toBeVisible()
      const placement = await page.evaluate(() => {
        const svg = document.querySelector('.flight svg')?.getBoundingClientRect()
        const name = document.querySelector('.flight-name')?.getBoundingClientRect()
        const mark = document.querySelector('.flight-unknown')?.getBoundingClientRect()
        if (!svg || !name || !mark) return 'missing'
        const inside = name.left >= svg.left && name.right <= svg.right && name.top >= svg.top && name.bottom <= svg.bottom
        const overlap = name.left < mark.right && mark.left < name.right && name.top < mark.bottom && mark.top < name.bottom
        return { inside, overlap }
      })
      expect(placement, first).toEqual({ inside: true, overlap: false })
    }
  })
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
]) {
  test(`at ${size.width} × ${size.height} the flight from Bratislava to Budapest keeps each name clear of both cities and the other name, the dot over the cities and under the names`, async ({ page }) => {
    await page.setViewportSize(size)
    const others = catalog.cities.filter((city) => !['bratislava', 'budapest', 'prague'].includes(city.id)).slice(0, 8)
    await seedGame(page, levelGame('easy', { questionIds: ['BRA02', 'B01', ...others.map((city) => city.questionIds.easy[0])] }))
    await page.goto('/')
    await continueGame(page)
    await answer(page, 'correct')
    await page.locator('.next').click()
    await expect(page.locator('.flight')).toBeVisible()
    const drawn = await page.evaluate(() => {
      const box = (node: Element) => node.getBoundingClientRect()
      const names = [...document.querySelectorAll('.flight-name')].map((name) => ({ text: name.textContent, box: box(name) }))
      const cities = [...document.querySelectorAll('.flight-city')].map(box)
      const apart = (a: DOMRect, b: DOMRect) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom
      const order = [...document.querySelectorAll('.flight svg > :not(.map-land, defs)')].map((node) => node.getAttribute('class'))
      return {
        order,
        names: names.map(({ text }) => text),
        clear: names.every(({ box: name }) => cities.every((city) => apart(name, city))) && apart(names[0].box, names[1].box),
      }
    })
    expect(drawn).toEqual({ order: ['flight-line', 'flight-city', 'flight-city', 'flight-dot', 'flight-name', 'flight-name'], names: ['Bratislava', 'Budapest'], clear: true })
  })
}

test('the question mark of a flight to a flag question is drawn without the icons’ outline over it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const others = catalog.cities.filter((city) => !['paris', 'vienna', 'prague'].includes(city.id)).slice(0, 8)
  await seedGame(page, levelGame('easy', { questionIds: ['VIE02', 'PAR02', ...others.map((city) => city.questionIds.easy[0])] }))
  await page.goto('/')
  await continueGame(page)
  await answer(page, 'correct')
  await page.locator('.next').click()
  await expect(page.locator('.flight-unknown')).toBeVisible()
  expect(await page.locator('.flight-unknown text').evaluate((mark) => getComputedStyle(mark).stroke)).toBe('none')
  expect(await page.locator('.flight svg > :not(.map-land, defs)').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('class')))).toEqual(['flight-line', 'flight-city', 'flight-unknown', 'flight-dot', 'flight-name'])
})
