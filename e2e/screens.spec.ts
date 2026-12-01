import { expect, test, type Page } from '@playwright/test'
import { catalog, dailyGame, expectState, levelGame, recordedEvents, savedSection, seedGame, seedStorage } from './game.ts'
import { continueToSummary, dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

const dialog = (page: Page, name: string) => page.getByRole('dialog', { name })
const level = (page: Page, name: string) => page.locator('.level-card').filter({ has: page.getByRole('heading', { name }) })
const czech = { locale: 'cs', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] }

test.describe('levels', () => {
  test('every level shows its time, round and its progress; a new player has Easy open and the others locked with their condition', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Levels' }).click()
    await expect(page.getByRole('heading', { name: 'Levels' })).toBeVisible()
    await expect(page.locator('.level-name')).toHaveText(['Easy', 'Hard', 'Expert'])
    await expect(page.locator('.level-facts')).toHaveText(['25 s per question · round 1 · 0 of 80', '20 s per question · round 1 · 0 of 80', '18 s per question · round 1 · 0 of 40'])
    await expect(level(page, 'Easy')).toContainText('not played yet')
    await expect(level(page, 'Hard').locator('.level-condition')).toHaveText('Unlocks after an Easy game with 1 ★')
    await expect(level(page, 'Expert').locator('.level-condition')).toHaveText('Unlocks after a Hard game with 2 ★')
    await expect(page.locator('.level-card[data-locked="true"] button')).toHaveCount(0)
    await expect(page.locator('[data-focus-id="level-easy"]')).toBeFocused()
    await page.locator('[data-focus-id="level-easy"]').click()
    await expectState(page, 'question')
    await expect(page.locator('.difficulty')).toHaveText('Easy')
  })

  test('the best game, the number of games and the round progress come from the saved games and rounds', async ({ page }) => {
    await seedStorage(page, {
      games: { a: { level: 'easy', correct: 4 }, b: { level: 'easy', correct: 9 }, c: { level: 'hard', correct: 2 } },
      'unlocked-levels': ['easy', 'hard'],
      'level-rounds': { easy: { number: 2, cityIds: catalog.cities.map((city) => city.id).sort(), playedIds: ['PAR01', 'LON01'], nextRoundPlayedIds: [] } },
      'route-migration': { formatNoticePending: false },
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Levels' }).click()
    await expect(level(page, 'Easy').locator('.level-best')).toContainText('best 9/10')
    await expect(level(page, 'Easy').locator('.level-best .visually-hidden')).toHaveText('3 of 3 stars')
    await expect(level(page, 'Easy').locator('.level-facts')).toHaveText('25 s per question · round 2 · 2 of 80 · 2 games')
    await expect(level(page, 'Hard').locator('.level-facts')).toHaveText('20 s per question · round 1 · 0 of 80 · 1 game')
    await expect(level(page, 'Hard').getByRole('button', { name: 'Play' })).toBeVisible()
  })

  for (const [mode, game, title, state, start] of [
    ['easy', () => levelGame('easy'), 'Zahodit rozehranou lehkou hru?', 'Máš rozehranou lehkou hru na otázce 1 z 10.', 'Zahodit a začít těžkou hru'],
    ['hard', () => levelGame('hard'), 'Zahodit rozehranou těžkou hru?', 'Máš rozehranou těžkou hru na otázce 1 z 10.', 'Zahodit a začít lehkou hru'],
    ['expert', () => levelGame('expert'), 'Zahodit rozehranou expertní hru?', 'Máš rozehranou expertní hru na otázce 1 z 10.', 'Zahodit a začít lehkou hru'],
    ['daily', () => dailyGame('2026-12-05'), 'Zahodit rozehranou denní výzvu?', 'Máš rozehranou denní výzvu na otázce 1 z 5.', 'Zahodit a začít lehkou hru'],
  ] as const) {
    test(`another level over a saved ${mode} game asks "${title}"; Keep, × and Escape return to the button`, async ({ page }) => {
      await seedGame(page, game(), { settings: czech, 'unlocked-levels': ['easy', 'hard', 'expert'] })
      await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
      await page.goto('/')
      await page.getByRole('button', { name: 'Úrovně' }).click()
      // The saved level game continues from its own card without asking; another level asks first.
      const other = mode === 'easy' ? 'level-hard' : 'level-easy'
      if (mode !== 'daily') await expect(page.locator(`[data-focus-id="level-${mode}"]`)).toHaveText(/^Pokračovat 1\/10$/)
      await expect(page.locator(`[data-focus-id="${other}"]`)).toHaveClass(/secondary/)
      for (const close of ['keep', 'close', 'escape'] as const) {
        await page.locator(`[data-focus-id="${other}"]`).click()
        const confirm = dialog(page, title)
        await expect(confirm).toBeVisible()
        await expect(confirm.locator('.game-change-text')).toHaveText(`${state} Odpovědi, které už padly, se počítají. Nezodpovězené otázky se vrátí do kola.`)
        await expect(confirm.getByRole('button', { name: start, exact: true })).toBeVisible()
        if (close === 'keep') await confirm.getByRole('button', { name: 'Ponechat rozehranou hru' }).click()
        else if (close === 'close') await confirm.getByRole('button', { name: 'Zavřít' }).click()
        else await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(page.locator(`[data-focus-id="${other}"]`)).toBeFocused()
      }
      expect(await savedSection(page, 'active-game')).not.toBeNull()
    })
  }

  test('Discard and start removes only the saved game, counts its answers, reports it abandoned and starts the chosen level', async ({ page }) => {
    await seedGame(page, levelGameBeforeLastNext(3), { 'unlocked-levels': ['easy', 'hard'] })
    await page.goto('/')
    await page.getByRole('button', { name: 'Levels' }).click()
    await page.locator('[data-focus-id="level-hard"]').click()
    await dialog(page, 'Discard your Easy game in progress?').getByRole('button', { name: 'Discard and start' }).click()
    await expectState(page, 'question')
    await expect(page.locator('.difficulty')).toHaveText('Hard')
    expect(await recordedEvents(page)).toEqual([
      { name: 'game_left', mode: 'easy', index: 10, reason: 'abandoned' },
      { name: 'game_started', mode: 'hard', resumed: false },
    ])
    // The ten results shown before the discard count, the discarded game adds no record.
    expect(((await savedSection(page, 'played-questions')) as string[]).length).toBeGreaterThanOrEqual(10)
    expect(await savedSection(page, 'games')).toBeUndefined()
  })
})

test.describe('game summary', () => {
  test('a first Easy game with 4 right: Game complete, 4/10 with 1 ★, the cities in two columns, Hard unlocked, the goals, then Next game', async ({ page }) => {
    await seedGame(page, levelGameBeforeLastNext(4))
    await page.goto('/')
    await continueToSummary(page)
    await expect(page.getByRole('heading', { name: 'Game complete' })).toBeVisible()
    await expect(page.locator('.summary-score-value')).toHaveText('4/10')
    await expect(page.locator('.summary-score .visually-hidden')).toHaveText('1 of 3 stars')
    await expect(page.locator('.summary-stats > div')).toHaveText(['LevelEasy', 'Best answer streak4'])
    const cities = page.locator('.result-city')
    await expect(cities).toHaveCount(10)
    await expect(cities.first()).toHaveText('Paris, correct')
    await expect(cities.nth(4)).toHaveText('Madrid, not correct')
    const [first, second, third] = await cities.evaluateAll((items) => items.slice(0, 3).map((item) => item.getBoundingClientRect().toJSON() as DOMRect))
    expect(Math.abs(first.top - second.top)).toBeLessThan(1)
    expect(third.top).toBeGreaterThan(first.top)
    await expect(page.locator('.summary-unlocked')).toHaveText('Unlocked: Hard (20 s per question)')
    await expect(page.locator('.summary-nothing')).toHaveText('Nothing new for your collection this time.')
    await expect(page.locator('.goal-list li')).toHaveText(['Paris · postcard 1/2', 'London · postcard 1/2', 'Rome · postcard 1/2'])
    await expect(page.locator('.summary .primary')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Next game' })).toBeFocused()
    await expect(page.getByRole('button', { name: 'Next game' })).toBeInViewport()

    await page.getByRole('button', { name: 'Next game' }).click()
    await expectState(page, 'question')
    await expect(page.locator('.difficulty')).toHaveText('Easy')
    expect(await recordedEvents(page)).toContainEqual({ name: 'level_unlocked', level: 'hard' })
  })

  test('a new postcard shows as a thumbnail; Other level and Collection lead on', async ({ page }) => {
    await seedGame(page, levelGameBeforeLastNext(1), { 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'] })
    await page.goto('/')
    await continueToSummary(page)
    const item = page.locator('.new-item')
    await expect(item).toHaveCount(1)
    await expect(item.locator('.postcard-art')).toHaveAttribute('src', `/${catalog.cities[0].postcard.sceneAsset}`)
    await expect(item).toHaveText('ParispostcardNew postcard')
    await expect(page.locator('.summary-unlocked')).toHaveCount(0)
    await page.getByRole('button', { name: 'Other level' }).click()
    await expect(page.getByRole('heading', { name: 'Levels' })).toBeVisible()
    await page.locator('.window-bar').getByRole('button', { name: 'Home' }).click()
    await page.getByRole('button', { name: 'Collection' }).click()
    await expect(page.locator('.collection-count')).toHaveText('1/20 postcards')
  })

  test('the daily summary shows x/5, the day streak and no stars, and Play leads to a level game', async ({ page }) => {
    await seedGame(page, dailyGameBeforeLastNext('2026-12-05', 3), { 'daily-scores': { '2026-12-04': { correct: 1, questionCount: 3 } } })
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await page.goto('/')
    await continueToSummary(page)
    await expect(page.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
    await expect(page.locator('.summary-score-value')).toHaveText('3/5')
    await expect(page.locator('.summary-score .star-rating')).toHaveCount(0)
    await expect(page.locator('.summary-stats > div').first()).toHaveText('Day streak2 days')
    await expect(page.locator('.result-city')).toHaveCount(5)
    await expect(page.locator('.summary-note')).toHaveText('The daily challenge adds no stars. Correct answers count toward your collection.')
    await page.getByRole('button', { name: 'Play · Easy' }).click()
    await expectState(page, 'question')
  })
})

test.describe('map and collection over the new data', () => {
  test('the map lists every city with the questions answered right; a city detail shows its postcard and pieces and plays nothing', async ({ page }) => {
    await seedStorage(page, { 'correct-questions': ['PAR01', 'PAR03', 'PAR05'], 'played-questions': ['PAR01', 'PAR03', 'PAR05', 'PAR09'], 'route-migration': { formatNoticePending: false } })
    await page.goto('/')
    await page.getByRole('button', { name: 'Map' }).click()
    await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible()
    await expect(page.locator('.city-row')).toHaveCount(20)
    await expect(page.locator('.city-name')).toHaveText(catalog.cities.map((city) => city.name.en))
    await expect(page.locator('.city-row').first().locator('.city-state')).toHaveText('3/10 right')
    await expect(page.locator('.city-row').nth(1).locator('.city-state')).toHaveText('0/10 right')
    await page.locator('.city-row').first().click()
    const paris = dialog(page, 'Paris')
    await expect(paris.locator('.postcard-art')).toBeVisible()
    await expect(paris.locator('.city-pieces li')).toHaveText(['Postcard: collected', 'Silver stamp: 1/2', 'Gold stamp: 0/2'])
    await expect(paris.locator('.window-body button')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.locator('.city-row').first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Map' })).toBeFocused()
  })

  test('the collection has one place per city; a card keeps its sentence until its stop was played', async ({ page }) => {
    await seedStorage(page, { 'legacy-postcards': ['london', 'paris'], 'played-questions': [catalog.cities[0].postcard.stopId], 'route-migration': { formatNoticePending: false } })
    await page.goto('/')
    await page.getByRole('button', { name: 'Collection' }).click()
    await expect(page.locator('.collection-count')).toHaveText('2/20 postcards')
    await expect(page.locator('.postcard-slot')).toHaveCount(20)
    await expect(page.locator('.collection-empty')).toHaveCount(0)
    await page.locator('.postcard-card').first().click()
    await expect(dialog(page, 'Paris').locator('.postcard-sentence')).toHaveText(catalog.cities[0].postcard.sentence.en)
    await page.keyboard.press('Escape')
    await page.locator('.postcard-card').nth(1).click()
    await expect(dialog(page, 'London').locator('.postcard-sentence')).toHaveText('This stop is still waiting for you.')
  })

  for (const [locale, title, count, sentence] of [
    ['en', 'Collection', '0/20 postcards', 'Answer two Easy questions of a city right to earn its postcard.'],
    ['cs', 'Sbírka', '0/20 pohlednic', 'Odpověz správně na dvě lehké otázky města a získáš jeho pohlednici.'],
  ] as const) {
    test(`an empty collection says under the count how to earn a postcard in ${locale}`, async ({ page }) => {
      await seedStorage(page, { settings: { ...czech, locale } })
      await page.goto('/')
      await page.getByRole('button', { name: title }).click()
      await expect(page.locator('.collection-count')).toHaveText(count)
      await expect(page.locator('.collection-count + .collection-empty')).toHaveText(sentence)
    })
  }
})

test.describe('Escape works like × on every window screen, with the focus on the page', () => {
  async function escapeWithoutFocus(page: Page) {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Escape')
  }

  test('levels, map, collection and daily overview return to their title button', async ({ page }) => {
    await page.goto('/')
    for (const name of ['Levels', 'Map', 'Collection', 'Daily challenge']) {
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      await escapeWithoutFocus(page)
      await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0)
      await expect(page.getByRole('button', { name, exact: true })).toBeFocused()
    }
  })

  test('the game summary goes to the title', async ({ page }) => {
    await seedGame(page, levelGameBeforeLastNext(4))
    await page.goto('/')
    await continueToSummary(page)
    await expect(page.getByRole('heading', { name: 'Game complete' })).toBeVisible()
    await escapeWithoutFocus(page)
    await expect(page.locator('.title-play')).toBeFocused()
  })
})
