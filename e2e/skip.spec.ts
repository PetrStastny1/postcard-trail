import { expect, test, type Locator, type Page } from '@playwright/test'
import type { Locale, Stop } from '../src/content/types.ts'
import type { GameState } from '../src/game/logic/game.ts'
import { coinsPerCorrectAnswer } from '../src/game/logic/rewards.ts'
import { reduceRun } from '../src/game/logic/run.ts'
import type { AnalyticsEvent } from '../src/platform/types.ts'
import {
  correctChoice,
  dailyGame,
  dailyQuestionResults,
  expectState,
  installClock,
  levelGame,
  pauseClock,
  recordedEvents,
  savedSection,
  seedCoins,
  seedStorage,
  seededStops,
  stopById,
} from './game.ts'
import { expectUsableLayout, layoutSizes } from './layout.ts'

type RunState = GameState
const paris = { stops: seededStops }

// The skip (brief §3, §10, §12): the pause opens the help window, where it costs 60 coins or a video (STYLE § Pomoc v nouzi).

const texts = {
  en: {
    continue: 'Continue',
    paused: 'Paused',
    skip: 'Skip the question',
    sentence: 'You’ll skip this question and keep your streak. The correct answer won’t count.',
    video: 'Skip for a video',
    loading: 'Loading the video…',
    unavailable: 'Video unavailable',
    unavailableText: 'The video couldn’t be played right now. Nothing was taken, time stands.',
    missing: '56 coins missing',
    hint: 'Skipping a question is in the pause',
  },
  cs: {
    continue: 'Pokračovat',
    paused: 'Pauza',
    skip: 'Přeskočit otázku',
    sentence: 'Přeskočíš tuto otázku a zachováš sérii. Správná odpověď se nepřičte.',
    video: 'Přeskočit za video',
    loading: 'Načítám video…',
    unavailable: 'Video není k dispozici',
    unavailableText: 'Video se teď nepodařilo pustit. Nic ti neubylo, čas stojí.',
    missing: 'Chybí 56 mincí',
    hint: 'Přeskočení otázky najdeš v pauze',
  },
} as const

/** 7.6 s of the third question's 25 s are gone when the run is saved, so its time shows 18 s. */
const savedRemainingMs = 17_400

/** The run as the rules build it: the stops before `stopIndex` answered correctly, then that stop's question begun. */
function runAt(start: RunState, stopIndex: number, phase: 'question' | 'feedback' = 'question'): RunState {
  let run = start
  for (let index = 0; index < stopIndex; index++) {
    run = reduceRun(run, { type: 'sceneReady', round: run.round })
    run = reduceRun(run, { type: 'choose', round: run.round, choiceId: run.stops[index].correctChoiceId, elapsedMs: 1_000 })
    run = reduceRun(run, { type: 'next', round: run.round })
  }
  run = reduceRun(run, { type: 'sceneReady', round: run.round })
  run = reduceRun(run, { type: 'tick', round: run.round, elapsedMs: run.remainingMs - savedRemainingMs })
  if (phase === 'feedback') run = reduceRun(run, { type: 'choose', round: run.round, choiceId: run.stops[stopIndex].correctChoiceId, elapsedMs: 1_000 })
  return run
}

const parisRun = () => levelGame('easy', { gameId: 'skip-game' })

const stopOf = (run: RunState): Stop => stopById(run.stops[run.stopIndex].stopId)

interface OpenOptions {
  search?: string
  locale?: Locale
  /**
   * The balance the player sees. The right answers of the active run count in it at once (brief „Mince za odpověď ihned“), so the wallet is
   * seeded with the rest; without it the balance is only those answer coins (4 for two right answers).
   */
  coins?: number
  shownHintIds?: string[]
}

/** Seeds the run, continues it from the title with a stopped clock and waits in the pause it opens in. */
async function continueRun(page: Page, run: RunState, { search = '', locale = 'en', coins, shownHintIds = [] }: OpenOptions = {}) {
  await seedStorage(page, { 'active-game': { ownerTabId: 'closed-tab', game: run }, settings: { locale, shownHintIds } })
  const runCoins = run.correct * coinsPerCorrectAnswer
  if (coins !== undefined) {
    expect(coins).toBeGreaterThan(runCoins)
    await seedCoins(page, coins - runCoins)
  }
  await installClock(page)
  await page.goto(`/${search}`)
  await pauseClock(page)
  await page.locator('.title-play').click()
  await expect(pauseWindow(page, locale)).toBeVisible()
}

const pauseWindow = (page: Page, locale: Locale = 'en') => page.getByRole('dialog', { name: texts[locale].paused })
const helpWindow = (page: Page) => page.locator('dialog[open].help-window')
const payButton = (page: Page) => helpWindow(page).locator('[data-focus-id="help-pay"]')
const videoButton = (page: Page) => helpWindow(page).locator('[data-focus-id="help-video"]')
const timer = (page: Page) => page.locator('.timer-value')
const savedRun = async (page: Page) => (await savedSection<{ game: RunState }>(page, 'active-game')).game
const wallet = (window: Locator) => window.locator('.wallet')

async function openOffer(page: Page, locale: Locale = 'en') {
  await pauseWindow(page, locale).getByRole('button', { name: texts[locale].skip }).click()
  await expect(helpWindow(page)).toContainText(texts[locale].sentence)
  await expect(pauseWindow(page, locale)).toHaveCount(0)
}

/** Presses the video button and lets the local spot (500 ms, a late result 2 s later) run out. */
async function playVideo(page: Page, ms = 600) {
  await videoButton(page).click()
  await page.clock.runFor(ms)
}

const eventsNamed = async (page: Page, name: AnalyticsEvent['name']) => (await recordedEvents(page)).filter((event) => event.name === name)

test('the pause offers the skip from the third stop of a city run only', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 1))
  await expect(pauseWindow(page).getByRole('button', { name: texts.en.skip })).toHaveCount(0)
  await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
  await correctChoice(page, paris.stops[1]).click()
  await page.locator('.next').click()
  await expectState(page, 'question')
  await page.getByRole('button', { name: 'Pause' }).click()
  const skip = pauseWindow(page).getByRole('button', { name: texts.en.skip })
  await expect(skip).toBeVisible()
  await expect(skip.locator('svg')).toHaveCount(1)
  await expect(pauseWindow(page).getByRole('button')).toHaveText(['', 'Continue', texts.en.skip, 'Settings', 'Home'])
})

test('the pause in a result offers no skip', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2, 'feedback'))
  await expectState(page, 'result')
  await expect(pauseWindow(page).getByRole('button', { name: texts.en.skip })).toHaveCount(0)
})

for (const locale of ['en', 'cs'] as const) {
  test(`the offer shows the balance, the sentence, the coins first and the video below, and holds the time in ${locale}`, async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 2), { locale, coins: 100 })
    await openOffer(page, locale)
    const offer = helpWindow(page)
    await expect(offer).toHaveAccessibleName(texts[locale].skip)
    await expect(wallet(offer)).toHaveAccessibleName(locale === 'en' ? 'You have 100 coins' : 'Máš 100 mincí')
    await expect(wallet(offer)).toHaveText('100')
    await expect(payButton(page)).toBeEnabled()
    await expect(payButton(page)).toBeFocused()
    await expect(payButton(page)).toHaveAccessibleName(locale === 'en' ? 'Skip the question for 60 coins' : 'Přeskočit otázku za 60 mincí')
    await expect(videoButton(page)).toHaveText(texts[locale].video)
    // The coins stand above the video, and both fill the sheet.
    const [pay, video] = [(await payButton(page).boundingBox())!, (await videoButton(page).boundingBox())!]
    expect(pay.y).toBeLessThan(video.y)
    expect(pay.width).toBe(video.width)
    await page.clock.runFor(10_000)
    await expect(timer(page)).toHaveText(locale === 'en' ? '18 s' : '18 s')
    expect(await eventsNamed(page, 'rewarded_ad_offered')).toEqual([{ name: 'rewarded_ad_offered', placement: 'skip' }])
  })
}

test('× and Escape return from the offer to the pause, where the skip is focused again, and nothing is taken', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { coins: 100 })
  await openOffer(page)
  await helpWindow(page).getByRole('button', { name: 'Back to the pause' }).click()
  await expect(pauseWindow(page)).toBeVisible()
  await expect(pauseWindow(page).getByRole('button', { name: texts.en.skip })).toBeFocused()
  await openOffer(page)
  await page.keyboard.press('Escape')
  await expect(pauseWindow(page)).toBeVisible()
  await expect(timer(page)).toHaveText('18 s')
  await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
  await expectState(page, 'question')
  const run = await savedRun(page)
  expect(run).toMatchObject({ coinsSpent: 0, skipAttemptId: null })
  expect(run.usedLifelines).not.toContain('skipVideo')
  expect(await eventsNamed(page, 'coins_spent')).toEqual([])
})

test('paying 60 coins skips at once: the result says Skipped, the streak and score stay, the coin is spent once and tracked', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { coins: 100 })
  await expect(page.locator('.streak')).toHaveText('Streak 2')
  await openOffer(page)
  await payButton(page).click()
  await expect(helpWindow(page)).toHaveCount(0)
  await expectState(page, 'result')
  await expect(page.locator('.play')).toHaveAttribute('data-verdict', 'skipped')
  await expect(page.locator('.result-word')).toHaveText('Skipped')
  await expect(page.locator('.result-sentence')).toHaveText(paris.stops[2].feedback.en)
  await expect(page.locator('.next')).toBeFocused()
  await expect(correctChoice(page, paris.stops[2])).toHaveClass(/is-correct/)
  await expect(page.locator('.choice.is-wrong')).toHaveCount(0)
  await expect(page.locator('.streak')).toHaveText('Streak 2')
  const run = await savedRun(page)
  expect(run).toMatchObject({ correct: 2, streak: 2, usedLifelines: ['skipVideo'], coinsSpent: 60, skipAttemptId: null })
  expect(run.results.at(-1)).toMatchObject({ outcome: 'skipped', chosenChoiceId: null })
  const events = await recordedEvents(page)
  expect(events.filter((event) => ['rewarded_ad_outcome', 'coins_spent', 'lifeline_used', 'question_resolved'].includes(event.name))).toEqual([
    { name: 'question_resolved', cityId: 'rome', index: 3, mode: 'easy', outcome: 'skipped' },
    { name: 'lifeline_used', lifeline: 'skipVideo', mode: 'easy' },
    { name: 'coins_spent', amount: 60, reason: 'skip' },
  ])

  await page.locator('.next').click()
  await expectState(page, 'question')
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(pauseWindow(page).getByRole('button', { name: texts.en.skip })).toHaveCount(0)
})

test('the payment survives a reload: 60 coins are gone once, and the next paid help sees the 40 left plus the next right answer', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { coins: 100 })
  await openOffer(page)
  await payButton(page).click()
  await expectState(page, 'result')
  await page.reload()
  await page.locator('.title-play').click()
  await expect(pauseWindow(page)).toBeVisible()
  await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
  await expectState(page, 'result')
  expect(await savedRun(page)).toMatchObject({ coinsSpent: 60, usedLifelines: ['skipVideo'] })
  await page.locator('.next').click()
  await expectState(page, 'question')
  // The free 50:50 and +10 s of the game are still unused, so they are free; use them up to bring the paid offer.
  await page.locator('[data-lifeline="fifty"]').click()
  await page.locator('[data-lifeline="time"]').click()
  await correctChoice(page, paris.stops[3]).click()
  await page.locator('.next').click()
  await expectState(page, 'question')
  await page.locator('[data-lifeline="fifty"]').click()
  // 100 − 60, and the right answer to the fourth stop landed in the balance at once.
  await expect(wallet(helpWindow(page))).toHaveText(String(40 + coinsPerCorrectAnswer))
  await expect(payButton(page)).toBeEnabled()
})

test('with 59 coins the main button is disabled and says 1 coin is missing; the video is still offered', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { coins: 59 })
  await openOffer(page)
  await expect(wallet(helpWindow(page))).toHaveText('59')
  await expect(payButton(page)).toBeDisabled()
  await expect(payButton(page)).toHaveText('1 coin missing')
  await expect(videoButton(page)).toBeVisible()
  await expect(helpWindow(page).getByRole('button', { name: 'Back to the pause' })).toBeFocused()
  await payButton(page).click({ force: true })
  await expect(helpWindow(page)).toBeVisible()
  expect((await savedRun(page)).coinsSpent).toBe(0)
})

for (const locale of ['en', 'cs'] as const) {
  test(`without coins the main button names what is missing in ${locale}`, async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 2), { locale })
    await openOffer(page, locale)
    await expect(payButton(page)).toBeDisabled()
    await expect(payButton(page)).toHaveText(texts[locale].missing)
  })
}

test('with ?ads=none the pause still offers the skip for coins, and the offer has no video button', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ads=none', coins: 100 })
  await openOffer(page)
  await expect(videoButton(page)).toHaveCount(0)
  await expect(helpWindow(page).getByRole('button', { name: /video/i })).toHaveCount(0)
  expect(await eventsNamed(page, 'rewarded_ad_offered')).toEqual([])
  await payButton(page).click()
  await expectState(page, 'result')
  await expect(page.locator('.result-word')).toHaveText('Skipped')
})

test('with ?ads=none and no coins the offer has only the disabled coin button', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ads=none' })
  await openOffer(page)
  await expect(helpWindow(page).getByRole('button')).toHaveText(['', texts.en.missing])
})

test('?ad=completed: input is blocked during the spot, then the question is skipped with the streak and score kept and no coins spent', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ad=completed' })
  await openOffer(page)
  await videoButton(page).click()
  const wait = helpWindow(page)
  await expect(wait).toContainText('Loading the video…')
  await expect(wait).toHaveAccessibleName('Loading the video…')
  await expect(wait.getByRole('button')).toHaveCount(0)
  expect((await savedRun(page)).skipAttemptId).toMatch(/^[0-9a-f-]{36}$/)
  for (const key of ['1', 'Escape', 'Tab', 'Shift+Tab']) await page.keyboard.press(key)
  await page.mouse.click(5, 5)
  await expect(wait).toContainText('Loading the video…')
  await expectState(page, 'question')

  await page.clock.runFor(600)
  await expect(helpWindow(page)).toHaveCount(0)
  await expectState(page, 'result')
  await expect(page.locator('.play')).toHaveAttribute('data-verdict', 'skipped')
  await expect(page.locator('.result-word')).toHaveText('Skipped')
  await expect(page.locator('.next')).toBeFocused()
  await expect(page.locator('.streak')).toHaveText('Streak 2')
  const run = await savedRun(page)
  expect(run).toMatchObject({ correct: 2, streak: 2, usedLifelines: ['skipVideo'], coinsSpent: 0, skipAttemptId: null })
  const events = await recordedEvents(page)
  expect(events.filter((event) => ['rewarded_ad_offered', 'rewarded_ad_outcome', 'coins_spent', 'lifeline_used', 'question_resolved'].includes(event.name))).toEqual([
    { name: 'rewarded_ad_offered', placement: 'skip' },
    { name: 'rewarded_ad_outcome', placement: 'skip', outcome: 'completed' },
    { name: 'question_resolved', cityId: 'rome', index: 3, mode: 'easy', outcome: 'skipped' },
    { name: 'lifeline_used', lifeline: 'skipVideo', mode: 'easy' },
  ])
})

for (const { search, outcome } of [
  { search: '?ad=cancelled', outcome: 'cancelled' },
  { search: '?ad=unavailable', outcome: 'unavailable' },
  { search: '', outcome: 'unavailable' },
] as const) {
  test(`${search || 'no ?ad'}: the window says the video is unavailable, Back returns to the offer and nothing is taken`, async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 2), { search, coins: 100 })
    await openOffer(page)
    await playVideo(page)
    const unavailable = helpWindow(page)
    await expect(unavailable).toHaveAccessibleName(texts.en.unavailable)
    await expect(unavailable.locator('.sheet-text')).toHaveText(texts.en.unavailableText)
    await expect(unavailable).not.toContainText(/block/i)
    await expect(unavailable.getByRole('button', { name: 'Back' }).last()).toBeFocused()
    expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'skip', outcome }])
    await unavailable.getByRole('button', { name: 'Back' }).last().click()
    await expect(helpWindow(page)).toContainText(texts.en.sentence)
    await expect(wallet(helpWindow(page))).toHaveText('100')

    await page.keyboard.press('Escape')
    await expect(pauseWindow(page)).toBeVisible()
    await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
    await expectState(page, 'question')
    await page.keyboard.press('Escape')
    await openOffer(page)
    await playVideo(page)
    await page.clock.runFor(10_000)
    await helpWindow(page).getByRole('button', { name: 'Back' }).last().click()
    await helpWindow(page).getByRole('button', { name: 'Back to the pause' }).click()
    await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
    expect(await eventsNamed(page, 'question_resolved')).toEqual([])
    expect(await eventsNamed(page, 'rewarded_ad_outcome')).toHaveLength(2)
    const run = await savedRun(page)
    expect(run.coinsSpent).toBe(0)
    expect(run.usedLifelines).not.toContain('skipVideo')
  })
}

test('?ad=duplicate skips once', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ad=duplicate' })
  await openOffer(page)
  await playVideo(page, 3_000)
  await expectState(page, 'result')
  await expect(page.locator('.streak')).toHaveText('Streak 2')
  expect(await eventsNamed(page, 'question_resolved')).toEqual([{ name: 'question_resolved', cityId: 'rome', index: 3, mode: 'easy', outcome: 'skipped' }])
  expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'skip', outcome: 'completed' }])
  expect(await eventsNamed(page, 'lifeline_used')).toHaveLength(1)
})

test('?ad=late: a completed after the cancelled result does not skip the question it returned to', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ad=late' })
  await openOffer(page)
  await playVideo(page)
  await expect(helpWindow(page).locator('.sheet-text')).toHaveText(texts.en.unavailableText)
  await helpWindow(page).getByRole('button', { name: 'Back' }).last().click()
  await page.keyboard.press('Escape')
  await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
  await expectState(page, 'question')
  await page.clock.runFor(2_500)
  await expectState(page, 'question')
  expect(await eventsNamed(page, 'question_resolved')).toEqual([])
  expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([{ name: 'rewarded_ad_outcome', placement: 'skip', outcome: 'cancelled' }])
  expect((await savedRun(page)).usedLifelines).not.toContain('skipVideo')
})

test('?ad=interrupted: the way back appears only 90 s after the spot started and gives the attempt up', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ad=interrupted' })
  await openOffer(page)
  await playVideo(page, 100)
  const wait = helpWindow(page)
  await page.clock.runFor(89_000)
  await page.keyboard.press('Escape')
  await expect(wait).toContainText('Loading the video…')
  await expect(wait.getByRole('button')).toHaveCount(0)
  await page.clock.runFor(1_000)
  const back = wait.getByRole('button', { name: 'Back to the game' })
  await expect(back).toBeVisible()
  await expect(back).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(back).toBeVisible()
  await back.click()
  await expect(helpWindow(page)).toHaveCount(0)
  await expectState(page, 'question')
  const run = await savedRun(page)
  expect(run.skipAttemptId).toBeNull()
  expect(run.usedLifelines).not.toContain('skipVideo')
  expect(run.coinsSpent).toBe(0)
  expect(await eventsNamed(page, 'rewarded_ad_outcome')).toEqual([])
})

test('a reload during the blocked spot comes back in the pause with the skip and no attempt', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ad=interrupted' })
  await openOffer(page)
  await playVideo(page, 100)
  await expect(helpWindow(page)).toContainText('Loading the video…')
  await page.reload()
  await page.locator('.title-play').click()
  await expect(pauseWindow(page)).toBeVisible()
  await expectState(page, 'question')
  await expect(timer(page)).toHaveText('18 s')
  const run = await savedRun(page)
  expect(run.skipAttemptId).toBeNull()
  expect(run.usedLifelines).not.toContain('skipVideo')
  await openOffer(page)
  await videoButton(page).click()
  await expect(helpWindow(page)).toContainText('Loading the video…')
})

test('the daily challenge offers the skip from its third question, where it works the same and the day ends on the daily summary', async ({ page }) => {
  const run = dailyGame('2026-12-05', 'daily-skip-game')
  const third = run.stops[2]
  await continueRun(page, runAt(run, 1), { search: '?ad=completed' })
  await expect(pauseWindow(page).getByRole('button', { name: texts.en.skip })).toHaveCount(0)
  await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
  await correctChoice(page, stopOf(runAt(run, 1))).click()
  await page.locator('.next').click()
  await expectState(page, 'question')
  await page.getByRole('button', { name: 'Pause' }).click()
  await openOffer(page)
  await playVideo(page)
  await expectState(page, 'result')
  await expect(page.locator('.result-word')).toHaveText('Skipped')
  expect((await eventsNamed(page, 'question_resolved')).at(-1)).toEqual({ name: 'question_resolved', cityId: third.cityId, index: 3, mode: 'daily', outcome: 'skipped' })
  expect(await eventsNamed(page, 'lifeline_used')).toEqual([{ name: 'lifeline_used', lifeline: 'skipVideo', mode: 'daily' }])
  expect(await savedRun(page)).toMatchObject({ correct: 2, streak: 2 })

  // The skipped question counts as not correct; the fourth and fifth are answered wrong, so the day ends with two.
  for (const index of [3, 4]) {
    await page.locator('.next').click()
    await expectState(page, 'question')
    const stop = stopById(run.stops[index].stopId)
    await page.locator('.choice').filter({ hasNot: page.locator('.choice-label').getByText(stop.choices.find((choice) => choice.id === stop.correctChoiceId)?.label.en ?? '', { exact: true }) }).first().click()
  }
  await page.locator('.next').click()
  await expect(page.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
  await expect(page.locator('.summary-score-value')).toHaveText('2/5')
  expect((await recordedEvents(page)).slice(-4)).toEqual([
    { name: 'game_completed', mode: 'daily', correct: 2, stars: 0 },
    { name: 'daily_completed', utcDate: '2026-12-05', correct: 2 },
    { name: 'coins_earned', amount: 4, reason: 'answer' },
    { name: 'rewarded_ad_offered', placement: 'double' },
  ])
  const questions = dailyQuestionResults(run, ['correct', 'correct', 'skipped', 'wrong', 'wrong'])
  expect(await savedSection(page, 'daily-scores')).toEqual({ '2026-12-05': { correct: 2, questionCount: 5, questions } })
})

const hint = (page: Page) => page.locator('.pause-hint')

/** The controls, choices, time, pill, trail, difficulty and question the hint by the pause button lies over. */
const coveredByHint = (page: Page) =>
  hint(page).evaluate((label) => {
    const box = label.getBoundingClientRect()
    return [...document.querySelectorAll('button, .choice, .timer, .play-pill, .trail, .difficulty, .question, .scene-frame')]
      .filter((control) => {
        const other = control.getBoundingClientRect()
        return Math.min(box.right, other.right) - Math.max(box.left, other.left) > 0 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 0
      })
      .map((control) => control.getAttribute('aria-label') ?? control.textContent)
  })

test.describe('the hint by the pause button', () => {
  test('shows once when a question first runs with a streak of 3, keeps the time running and covers no control', async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 3))
    await expect(hint(page)).toBeHidden()
    await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
    await expect(hint(page)).toBeVisible()
    await expect(hint(page)).toHaveText(texts.en.hint)
    await expect(page.getByRole('button', { name: 'Pause' })).toHaveAccessibleDescription(texts.en.hint)
    expect((await savedSection<{ shownHintIds: string[] }>(page, 'settings')).shownHintIds).toEqual(['skip-video'])
    expect(await coveredByHint(page)).toEqual([])
    await page.clock.runFor(1_000)
    await expect(timer(page)).toHaveText('17 s')
    await page.clock.runFor(2_000)
    await expect(hint(page)).toBeHidden()

    await page.reload()
    await page.locator('.title-play').click()
    await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
    await expectState(page, 'question')
    await page.clock.runFor(100)
    await expect(hint(page)).toBeHidden()
  })

  test('goes away when the pause opens', async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 3))
    await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
    await expect(hint(page)).toBeVisible()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(hint(page)).toBeHidden()
  })

  test('is shown also when the portal offers no rewarded spots, because the skip is for coins too', async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 3), { search: '?ads=none' })
    await pauseWindow(page).getByRole('button', { name: 'Continue' }).click()
    await expect(hint(page)).toBeVisible()
  })

  for (const locale of ['en', 'cs'] as const) {
    for (const size of layoutSizes) {
      test(`covers nothing at ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
        await page.setViewportSize(size)
        await continueRun(page, runAt(parisRun(), 3), { locale })
        await pauseWindow(page, locale).getByRole('button', { name: texts[locale].continue }).click()
        await expect(hint(page)).toBeVisible()
        expect(await coveredByHint(page)).toEqual([])
        // The card cuts off what stands out of it.
        const [card, label] = [(await page.locator('.card').boundingBox())!, (await hint(page).boundingBox())!]
        expect(label.y).toBeGreaterThanOrEqual(card.y)
        expect(label.x + label.width).toBeLessThanOrEqual(card.x + card.width)
      })
    }
  }
})

for (const locale of ['en', 'cs'] as const) {
  for (const size of layoutSizes) {
    test(`the help windows of the skip are usable at ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
      await page.setViewportSize(size)
      await continueRun(page, runAt(parisRun(), 2), { search: '?ad=cancelled', locale, coins: 100 })
      await openOffer(page, locale)
      await expectUsableLayout(page)
      await expect(helpWindow(page).locator('[data-focus-id="help-pay"], [data-focus-id="help-video"]')).toHaveCount(2)

      await videoButton(page).click()
      await expect(helpWindow(page)).toContainText(texts[locale].loading)
      await expectUsableLayout(page)

      await page.clock.runFor(600)
      await expect(helpWindow(page)).toHaveAccessibleName(texts[locale].unavailable)
      await expectUsableLayout(page)
    })

    test(`the window of a hung spot is usable at ${size.width} × ${size.height} in ${locale}, and keeps its height when Back appears`, async ({ page }) => {
      await page.setViewportSize(size)
      await continueRun(page, runAt(parisRun(), 2), { search: '?ad=interrupted', locale })
      await openOffer(page, locale)
      await videoButton(page).click()
      await page.clock.runFor(100)
      const window = helpWindow(page)
      await expect(window).toContainText(texts[locale].loading)
      await expectUsableLayout(page)
      const waitHeight = (await window.boundingBox())?.height
      await page.clock.runFor(90_000)
      await expect(window.locator('[data-focus-id="help-back"]')).toBeVisible()
      await expectUsableLayout(page)
      expect((await window.boundingBox())?.height, 'the window keeps its height when Back appears').toBe(waitHeight)
    })
  }
}

const spinnerAnimation = (page: Page) =>
  helpWindow(page)
    .locator('.help-wait-spinner')
    .evaluate((spinner) => getComputedStyle(spinner, '::before').animationName)

test('the spinner in the wait for the spot turns', async ({ page }) => {
  await continueRun(page, runAt(parisRun(), 2), { search: '?ad=interrupted' })
  await openOffer(page)
  await playVideo(page, 100)
  await expect(helpWindow(page)).toContainText('Loading the video…')
  expect(await spinnerAnimation(page)).toBe('spin')
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the spinner in the wait for the spot stands still', async ({ page }) => {
    await continueRun(page, runAt(parisRun(), 2), { search: '?ad=interrupted' })
    await openOffer(page)
    await playVideo(page, 100)
    await expect(helpWindow(page)).toContainText('Loading the video…')
    expect(await spinnerAnimation(page)).toBe('none')
  })
})
