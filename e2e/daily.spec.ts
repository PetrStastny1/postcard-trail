import { expect, test, type Page } from '@playwright/test'
import { answer, catalog, cityName, correctChoice, dailyGame, dailyQuestionResults, expectState, levelGame, playQuestions, recordedEvents, savedGame, savedSection, seedGame, seedStorage, stopById, storageKey, textOutsideChoices, wrongChoice } from './game.ts'
import { summaryClose } from './screens.ts'

const today = '2026-12-05'
const untimedSettings = { locale: 'en', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: true, shownHintIds: [] }

async function openDailyOn(page: Page, isoTime: string) {
  await page.clock.install({ time: new Date(isoTime) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Daily challenge' })).toBeVisible()
}

const daily = (page: Page) => page.locator('.daily')
/** The one action sits under the card, outside the scrolling body. */
const dailyAction = (page: Page) => page.locator('.daily-actions')

test('the daily challenge is open from the start, with no lock, and shows today, the five slots and their times', async ({ page }) => {
  await openDailyOn(page, `${today}T08:00:00Z`)
  await expect(page.locator('.daily-date')).toHaveText('Today, December 5')
  await expect(page.locator('.daily-heading')).toHaveText('5 questions · 5 cities')
  await expect(page.locator('.daily-route li')).toHaveText(['1Easy 25 s', '2Easy 25 s', '3Hard 20 s', '4Hard 20 s', '5Expert 18 s'])
  await expect(page.getByRole('button', { name: 'Start' })).toBeFocused()
})

for (const device of [
  { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  { name: 'mobile', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
] as const) {
  test.describe(device.name, () => {
    test.use(device.use)

    test(`in Czech on ${device.name} the overview says Dnes, 5. prosince, Pokračovat finishes a daily game left on the game screen, and the day shows as done`, async ({ page }) => {
      await seedStorage(page, { settings: { ...untimedSettings, locale: 'cs', untimed: false } })
      await page.clock.install({ time: new Date(`${today}T08:00:00Z`) })
      await page.goto('/')
      await page.getByRole('button', { name: 'Denní výzva', exact: true }).click()
      await expect(page.locator('.daily-date')).toHaveText('Dnes, 5. prosince')
      await expect(page.locator('.daily-heading')).toHaveText('5 otázek · 5 měst')
      await expect(page.locator('.daily-route li')).toHaveText(['1Lehká 25 s', '2Lehká 25 s', '3Těžká 20 s', '4Těžká 20 s', '5Expert 18 s'])
      await page.getByRole('button', { name: 'Start' }).click()
      for (let index = 0; index < 2; index++) {
        await answer(page, 'correct', 'cs')
        await page.locator('.next').click()
      }
      await page.locator('.play-bar').getByRole('button', { name: 'Uložit a přejít na úvod' }).click()
      await page.getByRole('button', { name: 'Denní výzva', exact: true }).click()
      await expect(page.locator('.daily-route li')).toHaveCount(5)
      await page.getByRole('button', { name: 'Pokračovat 3/5' }).click()
      await page.getByRole('dialog', { name: 'Pauza' }).getByRole('button', { name: 'Pokračovat' }).click()
      for (let index = 2; index < 5; index++) {
        await answer(page, index === 4 ? 'wrong' : 'correct', 'cs')
        await page.locator('.next').click()
      }
      await expect(page.getByRole('heading', { name: 'Denní výzva hotová' })).toBeVisible()
      await expect(page.locator('.summary-score-value')).toHaveText('4/5')
      await summaryClose(page).click()
      await page.getByRole('button', { name: 'Denní výzva', exact: true }).click()
      await expect(page.locator('.daily-state')).toHaveText('Dnešní výzva je hotová. Nová bude zítra.')
      await expect(page.locator('.daily .daily-stop-row[data-correct="true"]')).toHaveCount(4)
      await expect(page.locator('.daily .daily-stop-row[data-correct="false"]')).toHaveCount(1)
      await expect(dailyAction(page).getByRole('button')).toHaveText(['Hrát · Lehká'])
    })
  })
}

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('each stop names its level and under it its time, in the middle below its circle', async ({ page }) => {
    await openDailyOn(page, `${today}T08:00:00Z`)
    const stops = await page.locator('.daily-stop-row').evaluateAll((rows) =>
      rows.map((row) => {
        const part = (selector: string) => (row.querySelector(selector) as HTMLElement).getBoundingClientRect()
        const [circle, level, time] = ['.daily-stop', '.slot-level', '.slot-time'].map(part)
        const middle = (box: DOMRect) => box.left + box.width / 2
        return { order: circle.bottom <= level.top && level.bottom <= time.top, off: Math.max(Math.abs(middle(circle) - middle(level)), Math.abs(middle(circle) - middle(time))) }
      }),
    )
    expect(stops).toHaveLength(5)
    for (const stop of stops) {
      expect(stop.order).toBe(true)
      expect(stop.off).toBeLessThanOrEqual(1)
    }
  })
})

test('the day before the catalog is effective no daily challenge is offered', async ({ page }) => {
  await openDailyOn(page, '2026-11-30T23:30:00Z')
  await expect(page.locator('.daily-date')).toHaveText('Today, November 30')
  await expect(page.locator('.daily-heading')).toHaveText('Not offered yet')
  await expect(page.locator('.daily-state')).toHaveText('The first daily challenge is on December 1, 2026.')
  await expect(dailyAction(page).getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Daily challenge', exact: true })).toBeFocused()
})

test.describe('in Prague time', () => {
  test.use({ timezoneId: 'Europe/Prague' })

  test('just after local midnight the challenge still belongs to the UTC day', async ({ page }) => {
    await openDailyOn(page, '2026-12-05T23:30:00Z')
    await expect(page.locator('.daily-date')).toHaveText('Today, December 5')
    await page.getByRole('button', { name: 'Start' }).click()
    await expectState(page, 'question')
    expect((await savedGame(page)).daily?.utcDate).toBe(today)
  })
})

test('the daily challenge plays the five questions of the day in 25, 25, 20, 20 and 18 s, hides the place, ends on the summary and cannot start again', async ({ page }) => {
  const expected = dailyGame(today)
  await openDailyOn(page, `${today}T08:00:00Z`)
  await expect(page.locator('.daily-date')).toHaveText('Today, December 5')
  await expect(page.locator('.daily-state')).toHaveText('Everyone gets the same questions today.')
  await expect(daily(page).locator('.daily-facts > div')).toHaveText([/^Today’s scorenot played yet$/, /^Day streak0 days$/])
  await page.getByRole('button', { name: 'Start' }).click()

  await expectState(page, 'question')
  expect(await recordedEvents(page)).toEqual([{ name: 'game_started', mode: 'daily', resumed: false }])
  const game = await savedGame(page)
  // The same questions and the same order of choices for everyone on the day.
  expect(game.stops).toEqual(expected.stops)
  expect(game.stops.map((question) => question.timeLimitMs)).toEqual([25_000, 25_000, 20_000, 20_000, 18_000])
  expect(game.stops.map((question) => question.level)).toEqual(['easy', 'easy', 'hard', 'hard', 'expert'])

  for (const [index, question] of game.stops.entries()) {
    const stop = stopById(question.stopId)
    await expectState(page, 'question')
    if (!question.hidesCityBeforeAnswer) await expect(page.locator('.play-pill')).toHaveText(`${cityName(question.cityId)} Question ${index + 1} of 5`)
    await expect(page.locator('.question')).toHaveText(stop.question.en)
    await expect(page.locator('.timer-value')).toHaveText(`${question.timeLimitMs / 1000} s`)
    const text = await textOutsideChoices(page)
    for (const place of [stop.place.en, stop.place.cs]) expect(text, `${stop.id} shows "${place}"`).not.toContain(place.toLowerCase())
    if (index === 1) {
      // After a reload the restored question still keeps the place hidden.
      await page.reload()
      await page.locator('.title-play').click()
      await page.getByRole('dialog', { name: 'Paused' }).getByRole('button', { name: 'Continue' }).click()
      await expectState(page, 'question')
      const restored = await textOutsideChoices(page)
      for (const place of [stop.place.en, stop.place.cs]) expect(restored, `${stop.id} shows "${place}" after a reload`).not.toContain(place.toLowerCase())
    }
    await (index === 4 ? await wrongChoice(page, stop) : correctChoice(page, stop)).click()
    await page.locator('.next').click()
  }

  await expect(page.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
  await expect(page.locator('.summary-score-value')).toHaveText('4/5')
  const events = await recordedEvents(page)
  expect(events.slice(-4)).toEqual([
    { name: 'game_completed', mode: 'daily', correct: 4, stars: 0 },
    { name: 'daily_completed', utcDate: today, correct: 4 },
    { name: 'coins_earned', amount: 8, reason: 'answer' },
    { name: 'rewarded_ad_offered', placement: 'double' },
  ])
  expect(await savedSection(page, 'games')).toBeUndefined()

  await summaryClose(page).click()
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await expect(page.locator('.daily-state')).toHaveText('Done for today. A new challenge comes tomorrow.')
  await expect(daily(page).locator('.daily-facts > div')).toHaveText([/^Today’s score4\/5$/, /^Day streak1 day$/])
  // Done today: the five cities right and wrong instead of the slots, and the next game as the one filled action.
  await expect(daily(page).locator('.daily-route .slot-level')).toHaveCount(0)
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(game.stops.map((question, index) => `${cityName(question.cityId)}${index === 4 ? ', not correct' : ', correct'}`))
  await expect(dailyAction(page).getByRole('button')).toHaveText(['Play · Easy'])
  await expect(dailyAction(page).locator('.primary')).toHaveCount(1)
  await page.getByRole('button', { name: 'Play · Easy' }).click()
  await expectState(page, 'question')
  await expect(page.locator('.trail li')).toHaveCount(10)
})

test('the untimed setting applies to the daily challenge started after it', async ({ page }) => {
  await seedStorage(page, { settings: untimedSettings })
  await openDailyOn(page, `${today}T08:00:00Z`)
  await page.getByRole('button', { name: 'Start' }).click()
  await expectState(page, 'question')
  await expect(page.locator('.timer')).toBeHidden()
  expect((await savedGame(page)).untimed).toBe(true)
})

test('the day streak counts consecutive days with a result up to yesterday, old x/3 results included', async ({ page }) => {
  const scores = {
    '2026-12-02': { correct: 1, questionCount: 3 },
    '2026-12-03': { correct: 3, questionCount: 3 },
    '2026-12-04': { correct: 2, questionCount: 5 },
  }
  await seedStorage(page, { 'daily-scores': scores })
  await openDailyOn(page, `${today}T08:00:00Z`)
  await expect(daily(page).locator('.daily-facts > div')).toHaveText([/^Today’s scorenot played yet$/, /^Day streak3 days$/])
})

test('a daily game left on the game screen shows as in progress and Continue resumes it', async ({ page }) => {
  await openDailyOn(page, `${today}T08:00:00Z`)
  await page.getByRole('button', { name: 'Start' }).click()
  await expectState(page, 'question')
  await page.locator('.play-bar').getByRole('button', { name: 'Save and go to Home' }).click()
  await expect(page.locator('.title-play')).toHaveText('Continue · Daily challenge 1/5')
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await expect(page.locator('.daily-state')).toHaveText('Your daily challenge is in progress.')
  await expect(daily(page).locator('.daily-facts > div').first()).toHaveText(/^Today’s scorein progress$/)
  await expect(page.getByRole('button', { name: 'Continue 1/5' })).toBeFocused()
  await page.getByRole('button', { name: 'Continue 1/5' }).click()
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible()
  await expect(page.locator('.play-pill')).toHaveText(/Question 1 of 5$/)
})

test('Start with a level game in progress asks first, and Discard and start begins the daily game', async ({ page }) => {
  await seedGame(page, levelGame('easy'))
  await openDailyOn(page, `${today}T08:00:00Z`)
  await page.getByRole('button', { name: 'Start' }).click()
  const change = page.getByRole('dialog', { name: 'Discard your Easy game in progress?' })
  await change.getByRole('button', { name: 'Keep my game' }).click()
  await expect(page.getByRole('button', { name: 'Start' })).toBeFocused()
  await page.getByRole('button', { name: 'Start' }).click()
  await change.getByRole('button', { name: 'Discard and start' }).click()
  await expectState(page, 'question')
  await expect(page.locator('.trail li')).toHaveCount(5)
  expect(await recordedEvents(page)).toEqual([
    { name: 'game_left', mode: 'easy', index: 1, reason: 'abandoned' },
    { name: 'game_started', mode: 'daily', resumed: false },
  ])
  expect((await savedGame(page)).daily).toEqual({ utcDate: today, catalogEffectiveUtcDate: catalog.versions[0].effectiveUtcDate })
})

test('a day done shows its cities right and wrong from the questions ever answered right, and no verdict where that cannot tell', async ({ page }) => {
  const slots = dailyGame(today).stops
  const ids = slots.map((question) => question.stopId)
  await seedStorage(page, { 'daily-scores': { [today]: { correct: 2, questionCount: 5 } }, 'correct-questions': ids.slice(0, 2), 'played-questions': ids })
  await openDailyOn(page, `${today}T08:00:00Z`)
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question, index) => `${cityName(question.cityId)}${index < 2 ? ', correct' : ', not correct'}`))
  await expect(daily(page).locator('.daily-unknown-note')).toHaveCount(0)

  // Three ever right but two today: one of those three was wrong today, so none of them has a verdict; the two never
  // answered right were wrong.
  await rewriteAndOpenDaily(page, { 'correct-questions': ids.slice(0, 3) })
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question, index) => `${cityName(question.cityId)}${index < 3 ? ', result not known' : ', not correct'}`))
  await expect(daily(page).locator('.daily-unknown-note')).toHaveText('Without a mark: the game keeps only today’s score, not which answers were right.')
  await expect(daily(page).locator('.daily-facts > div').first()).toHaveText(/^Today’s score2\/5$/)

  // Today's questions missing from the played ones (a schedule changed since, or a damaged section): no verdict at all.
  await rewriteAndOpenDaily(page, { 'correct-questions': ids.slice(0, 2), 'played-questions': ids.slice(0, 4) })
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question) => `${cityName(question.cityId)}, result not known`))
})

/** Writes saved sections into the open page, reloads it and opens the daily overview again. */
async function rewriteAndOpenDaily(page: Page, sections: Record<string, unknown>) {
  await page.evaluate(
    (entries) => {
      for (const [key, data] of entries) localStorage.setItem(key, JSON.stringify({ version: 1, data }))
    },
    Object.entries(sections).map(([section, data]) => [storageKey(section), data] as const),
  )
  await page.reload()
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click()
}

test('a day done whose right answers are missing from the progress shows no city as wrong', async ({ page }) => {
  const slots = dailyGame(today).stops
  await seedStorage(page, { settings: { ...untimedSettings, locale: 'cs', untimed: false }, 'daily-scores': { [today]: { correct: 2, questionCount: 5 } } })
  await page.clock.install({ time: new Date(`${today}T08:00:00Z`) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Denní výzva', exact: true }).click()
  await expect(daily(page).locator('.daily-stop-row')).toHaveCount(5)
  await expect(daily(page).locator('.daily-stop-row[data-correct="false"]')).toHaveCount(0)
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question) => `${cityName(question.cityId, 'cs')}, výsledek neznámý`))
  await expect(daily(page).locator('.daily-unknown-note')).toHaveText('Bez značky: hra si ukládá jen dnešní skóre, ne které odpovědi byly správně.')
})

test('a day played shows exactly the cities right and wrong today, also where a question right before was wrong today', async ({ page }) => {
  const slots = dailyGame(today).stops
  const ids = slots.map((question) => question.stopId)
  // Every question of the day answered right before: the progress alone could not tell which were wrong today.
  await seedStorage(page, { 'route-migration': { formatNoticePending: false }, 'correct-questions': ids, 'played-questions': ids })
  await openDailyOn(page, `${today}T08:00:00Z`)
  await page.getByRole('button', { name: 'Start' }).click()
  const outcomes = ['correct', 'wrong', 'correct', 'wrong', 'wrong'] as const
  await playQuestions(page, [...outcomes])
  await expect(page.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
  await expect(page.locator('.summary-score-value')).toHaveText('2/5')
  expect((await savedSection<Record<string, unknown>>(page, 'daily-scores'))[today]).toEqual({
    correct: 2,
    questionCount: 5,
    questions: dailyQuestionResults(dailyGame(today), [...outcomes]),
  })

  await summaryClose(page).click()
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question, index) => `${cityName(question.cityId)}${outcomes[index] === 'correct' ? ', correct' : ', not correct'}`))
  await expect(daily(page).locator('.daily-stop-row[data-correct="unknown"]')).toHaveCount(0)
  await expect(daily(page).locator('.daily-unknown-note')).toHaveCount(0)
  await expect(daily(page).locator('.daily-facts > div').first()).toHaveText(/^Today’s score2\/5$/)

  // The verdicts stay after a reload, whatever the progress says.
  await rewriteAndOpenDaily(page, { 'correct-questions': [] })
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question, index) => `${cityName(question.cityId)}${outcomes[index] === 'correct' ? ', correct' : ', not correct'}`))
})

test('a day done saved without its question results, or with results that contradict the score, shows no verdict where the progress cannot tell', async ({ page }) => {
  const slots = dailyGame(today).stops
  const ids = slots.map((question) => question.stopId)
  const results = dailyQuestionResults(dailyGame(today), ['correct', 'correct', 'correct', 'wrong', 'wrong'])
  await seedStorage(page, {
    'route-migration': { formatNoticePending: false },
    'daily-scores': { [today]: { correct: 2, questionCount: 5 } },
    'correct-questions': ids,
    'played-questions': ids,
  })
  await openDailyOn(page, `${today}T08:00:00Z`)
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question) => `${cityName(question.cityId)}, result not known`))
  await expect(daily(page).locator('.daily-unknown-note')).toHaveText('Without a mark: the game keeps only today’s score, not which answers were right.')

  // Three right in the results but a score of two: the results are not used.
  await rewriteAndOpenDaily(page, { 'daily-scores': { [today]: { correct: 2, questionCount: 5, questions: results } } })
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question) => `${cityName(question.cityId)}, result not known`))
  await expect(daily(page).locator('.daily-facts > div').first()).toHaveText(/^Today’s score2\/5$/)

  // The same results with a matching score are shown.
  await rewriteAndOpenDaily(page, { 'daily-scores': { [today]: { correct: 3, questionCount: 5, questions: results } } })
  await expect(daily(page).locator('.daily-stop-row')).toHaveText(slots.map((question, index) => `${cityName(question.cityId)}${index < 3 ? ', correct' : ', not correct'}`))
  await expect(daily(page).locator('.daily-unknown-note')).toHaveCount(0)
})
