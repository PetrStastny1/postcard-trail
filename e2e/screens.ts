import { expect, type Page } from '@playwright/test'
import type { GameState } from '../src/game/logic/game.ts'
import { reduceRun } from '../src/game/logic/run.ts'
import { dailyGame, levelGame } from './game.ts'
import type { Difficulty } from '../src/content/types.ts'

/**
 * A game answered at every question up to the last result, as the rules play it: one Next away from its summary.
 * The first `correct` questions are answered right, the rest wrong.
 */
export function answeredGame(game: GameState, correct: number): GameState {
  let answered = game
  for (let index = 0; index < game.stops.length; index++) {
    const question = answered.stops[index]
    const choiceId = index < correct ? question.correctChoiceId : (question.choiceIds.find((id) => id !== question.correctChoiceId) ?? '')
    answered = reduceRun(answered, { type: 'sceneReady', round: answered.round })
    answered = reduceRun(answered, { type: 'choose', round: answered.round, choiceId, elapsedMs: 1_000 })
    if (index < game.stops.length - 1) answered = reduceRun(answered, { type: 'next', round: answered.round })
  }
  return answered
}

/** The default seeded game of a level, Easy by default (PAR01 first), one Next before its summary. */
export const levelGameBeforeLastNext = (correct: number, gameId = 'last-next-game', level: Difficulty = 'easy') => answeredGame(levelGame(level, { gameId }), correct)

export const dailyGameBeforeLastNext = (utcDate: string, correct: number) => answeredGame(dailyGame(utcDate, `last-next-daily-${utcDate}`), correct)

/** Continues the saved game from the title and confirms its last result, which opens the summary. */
export async function continueToSummary(page: Page) {
  await page.locator('.title-play').click()
  const pause = page.getByRole('dialog')
  await expect(pause).toBeVisible()
  await pause.locator('.sheet-body .primary').click()
  await page.locator('.next').click()
}

/** × of the game summary, which has no "Home" of its own: it leads to the title like Home does. */
export const summaryClose = (page: Page) => page.locator('.summary-bar [data-focus-id="window-close"]')

export const windowHome = (page: Page) => page.locator('.window-bar, .sheet-head').getByRole('button', { name: /^(Home|Úvod)$/ })

/**
 * The map draws its groups for its measured size from a resize observer on its frame. Observers are notified in the
 * order they were made and a new one is always notified of the current size, so when one made now is notified, the
 * map's own has handled that size.
 */
export async function mapDrawn(page: Page) {
  await expect(page.locator('.map-point').first()).toBeVisible()
  await page.locator('.map-frame').evaluate(
    (frame) =>
      new Promise<void>((done) => {
        const observer = new ResizeObserver(() => {
          observer.disconnect()
          done()
        })
        observer.observe(frame)
      }),
  )
}
