import { devices, expect, test, type Locator, type Page } from '@playwright/test'
import type { Stop } from '../src/content/types.ts'
import { answer, currentQuestion, titleBeforeResult, expectState, inspectPlayLayout, installClock, pauseClock, savedGame, savedSection } from './game.ts'

// K12: the first Easy game through the real UI, from an empty storage to Hard unlocked, on a desktop and on phones.

type Press = (target: Locator) => Promise<void>
type Size = { width: number; height: number }

const timer = (page: Page) => page.locator('.timer-value')
const pause = (page: Page, name = 'Paused') => page.getByRole('dialog', { name })
const choiceLabels = (page: Page) => page.locator('.choice-label').allTextContents()

/** The labels of the shown order in the other language, found by choice ID, so the order is compared, not the words. */
function labelsIn(stop: Stop, labels: string[], from: 'en' | 'cs', to: 'en' | 'cs'): string[] {
  return labels.map((label) => stop.choices.find((choice) => choice.label[from] === label)?.label[to] ?? `missing ${label}`)
}

async function expectPlayLayout(page: Page, what: string) {
  expect((await inspectPlayLayout(page)).problems, what).toEqual([])
}

/**
 * The screen stacks the choices for its new size from a resize observer on `.play`, run in the next frame after a
 * turn. Observers are notified in the order they were made and a new one always reports the current size, so when one
 * made now reports, the screen's own has laid out the turned screen. The frames do not wait for the paused clock.
 */
async function playLaidOut(page: Page) {
  await page.locator('.play').evaluate(
    (play) =>
      new Promise<void>((done) => {
        const observer = new ResizeObserver(() => {
          observer.disconnect()
          done()
        })
        observer.observe(play)
      }),
  )
}

interface FlowOptions {
  press: Press
  /** Mobile only: the portrait size whose landscape twin the question is turned to and back. */
  turn?: Size
}

/** Reload on the game screen and continue from the title; the game comes back in the pause. */
async function reloadAndContinue(page: Page, press: Press) {
  await page.reload()
  await press(page.getByRole('button', { name: /^Continue · Easy \d+\/10$/ }))
  await expect(pause(page)).toBeVisible()
}

async function playFirstGameThroughTheUi(page: Page, { press, turn }: FlowOptions) {
  await installClock(page)
  await page.goto('/')
  await expect(page.locator('.title-progress li')).toHaveText(['postcards 0/20Postcards 0 of 20', 'collection 0/60Collection 0 of 60', '★ 00 stars in total', 'streak 0 days'])
  await expect(page.locator('.storage-notice')).toHaveCount(0)
  await pauseClock(page)
  await press(page.getByRole('button', { name: 'Play · Easy' }))
  const next = () => press(page.locator('.next'))
  // Play deals at random, so a flag question (PAR02, P01) may come up anywhere: its bar and stake name no city or count.
  const title = async () => {
    const { question, game } = await currentQuestion(page)
    return titleBeforeResult(question, game.stopIndex + 1, 10)
  }

  // 1: correct.
  await expectState(page, 'question')
  await expect(page.locator('.play-pill')).toHaveText(await title())
  await expect(page.locator('.difficulty')).toHaveText('Easy')
  const flagFirst = (await currentQuestion(page)).question.hidesCityBeforeAnswer
  await expect(page.locator('.stake')).toHaveText(flagFirst ? 'At stake: Postcard' : 'At stake: Postcard 0/2')
  await answer(page, 'correct', 'en', press)
  await expect(page.locator('.result-word')).toHaveText('Correct!')
  await expect(page.locator('.stake')).toHaveText(flagFirst ? 'At stake: Postcard' : 'At stake: Postcard 1/2')
  await next()

  // 2: 50:50, then a wrong answer among the two left.
  await expectState(page, 'question')
  await press(page.locator('[data-lifeline="fifty"]'))
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  await answer(page, 'wrong', 'en', press)
  await expect(page.locator('.result-word')).toHaveText('Not quite')
  await next()

  // 3: +10 s adds ten seconds to the 25 s of Easy, then correct.
  await expectState(page, 'question')
  await expect(timer(page)).toHaveText('25 s')
  await press(page.locator('[data-lifeline="time"]'))
  await expect(timer(page)).toHaveText('35 s')
  await answer(page, 'correct', 'en', press)
  await next()

  // 4: the controlled clock runs the whole time out.
  await expectState(page, 'question')
  await page.clock.runFor((await savedGame(page)).remainingMs)
  await expectState(page, 'result')
  await expect(page.locator('.result-word')).toHaveText('Time’s up')
  await next()

  // 5: the question survives a turn of the phone, a reload and a language switch in the pause.
  await expectState(page, 'question')
  await page.clock.runFor(3_000)
  await expect(timer(page)).toHaveText('22 s')
  const order = await choiceLabels(page)
  const { stop: stop5, question: question5 } = await currentQuestion(page)
  if (turn) {
    await expectPlayLayout(page, 'portrait question')
    await page.setViewportSize({ width: turn.height, height: turn.width })
    await expect(page.locator('.play-main')).toHaveCSS('grid-template-columns', /^[\d.]+px [\d.]+px$/)
    await playLaidOut(page)
    await expectState(page, 'question')
    await expect(timer(page)).toHaveText('22 s')
    expect(await choiceLabels(page)).toEqual(order)
    await expectPlayLayout(page, 'landscape question')
    // The time keeps running after the turn.
    await page.clock.runFor(1_000)
    await expect(timer(page)).toHaveText('21 s')
    await page.setViewportSize(turn)
    await expect(page.locator('.play-main')).toHaveCSS('grid-template-columns', /^[\d.]+px$/)
    await playLaidOut(page)
    await expectState(page, 'question')
    await expect(timer(page)).toHaveText('21 s')
    expect(await choiceLabels(page)).toEqual(order)
    await expectPlayLayout(page, 'portrait question after the turn')
  }
  const remaining5 = (await savedGame(page)).remainingMs
  await reloadAndContinue(page, press)
  await expectState(page, 'question')
  await expect(page.locator('.play-pill')).toHaveText(titleBeforeResult(question5, 5, 10))
  await expect(page.locator('.question')).toHaveText(stop5.question.en)
  expect(await choiceLabels(page)).toEqual(order)
  expect((await savedGame(page)).remainingMs).toBe(remaining5)
  await expect(timer(page)).toHaveText(`${Math.ceil(remaining5 / 1000)} s`)

  await press(pause(page).getByRole('button', { name: 'Settings' }))
  await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Čeština' }))
  await press(page.getByRole('dialog', { name: 'Nastavení' }).getByRole('button', { name: 'Zavřít', exact: true }))
  await expect(pause(page, 'Pauza')).toBeVisible()
  await expect(page.locator('.question')).toHaveText(stop5.question.cs)
  expect(await choiceLabels(page)).toEqual(labelsIn(stop5, order, 'en', 'cs'))
  await expect(page.locator('.play-pill')).toHaveText(titleBeforeResult(question5, 5, 10, 'cs'))
  await expect(page.locator('.difficulty')).toHaveText('Lehká')
  await press(pause(page, 'Pauza').getByRole('button', { name: 'Nastavení' }))
  await press(page.getByRole('dialog', { name: 'Nastavení' }).getByRole('button', { name: 'English' }))
  await press(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close', exact: true }))
  expect(await choiceLabels(page)).toEqual(order)
  await press(pause(page).getByRole('button', { name: 'Continue' }))
  await answer(page, 'correct', 'en', press)
  await next()

  // 6: the result survives a reload: the same verdict, sentence, marked choices and order.
  await expectState(page, 'question')
  const order6 = await choiceLabels(page)
  const { stop: stop6 } = await currentQuestion(page)
  await answer(page, 'wrong', 'en', press)
  await reloadAndContinue(page, press)
  await expectState(page, 'result')
  expect(await choiceLabels(page)).toEqual(order6)
  await expect(page.locator('.result-word')).toHaveText('Not quite')
  await expect(page.locator('.result-sentence')).toHaveText(stop6.feedback.en)
  await expect(page.locator('.choice.is-wrong')).toHaveCount(1)
  await expect(page.locator('.choice.is-correct .choice-label')).toHaveText(stop6.choices.find((choice) => choice.id === stop6.correctChoiceId)?.label.en ?? '')
  await press(pause(page).getByRole('button', { name: 'Continue' }))
  await expect(page.locator('.next')).toBeVisible()
  await next()

  // 7–10: a mix, the last one ends the game.
  for (const outcome of ['correct', 'wrong', 'correct', 'correct'] as const) {
    await answer(page, outcome, 'en', press)
    await next()
  }

  // Correct at questions 1, 3, 5, 7, 9 and 10: 6/10 is 1 ★ and unlocks Hard.
  await expect(page.getByRole('heading', { name: 'Game complete' })).toBeVisible()
  await expect(page.locator('.summary-score-value')).toHaveText('6/10')
  await expect(page.locator('.summary-score .visually-hidden')).toHaveText('1 of 3 stars')
  await expect(page.locator('.summary-stats > div').first()).toHaveText(/^LevelEasy$/)
  await expect(page.locator('.result-city')).toHaveCount(10)
  await expect(page.locator('.result-city[data-correct="true"]')).toHaveCount(6)
  await expect(page.locator('.summary-unlocked')).toHaveText('Unlocked: Hard (20 s per question)')
  await expect(page.getByRole('button', { name: 'Next game' })).toBeInViewport()
  expect(await savedSection(page, 'active-game')).toBeNull()

  await press(page.locator('.window-screen [data-focus-id="window-home"]'))
  await expect(page.locator('.title-progress li').nth(2)).toHaveText('★ 11 star in total')
  await press(page.getByRole('button', { name: 'Levels' }))
  const level = (name: string) => page.locator('.level-card').filter({ has: page.getByRole('heading', { name }) })
  await expect(level('Easy')).toContainText('best 6/10')
  await expect(level('Easy')).toContainText('round 1 · 10 of 80 · 1 game')
  await expect(level('Hard').getByRole('button', { name: 'Play' })).toBeVisible()
  await expect(level('Expert')).toContainText('Unlocks after a Hard game with 2 ★')
  await expect(level('Expert').getByRole('button')).toHaveCount(0)
}

test.describe('desktop 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the first Easy game from an empty storage by mouse: reloads, language, summary, Hard unlocked', async ({ page }) => {
    await playFirstGameThroughTheUi(page, { press: (target) => target.click() })
  })
})

const pixel7 = devices['Pixel 7']

for (const size of [
  { width: 412, height: 915 },
  { width: 320, height: 568 },
]) {
  test.describe(`touch phone ${size.width} × ${size.height}`, () => {
    test.use({ userAgent: pixel7.userAgent, deviceScaleFactor: pixel7.deviceScaleFactor, isMobile: true, hasTouch: true, viewport: size, screen: size })

    test('the first Easy game by tap, turned to landscape and back in the middle of a question', async ({ page }) => {
      await playFirstGameThroughTheUi(page, { press: (target) => target.tap(), turn: size })
    })
  })
}
