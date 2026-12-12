import { expect, test, type Page } from '@playwright/test'
import type { Difficulty, Locale, Stop } from '../src/content/types.ts'
import { startLevelGame, type GameState } from '../src/game/logic/game.ts'
import { levels } from '../src/game/logic/levelRounds.ts'
import { firstPlayerProgress } from '../src/game/logic/playerProgress.ts'
import { catalog, readRoute, seedStorage, storageKey } from './game.ts'
import { drawPlainly, installInPagePlay } from './plainDrawing.ts'

declare global {
  interface Window {
    resultProblems: typeof resultProblems
  }
}

/**
 * K15: right after an answer, with no input from the player, the whole sentence of the result lies inside the visible
 * area and nothing covers it (the pinned row, its shadow or the bar on top); the verdict, Next, the chosen and the
 * correct choice are in view as well. Every question in both languages on the five low landscape frames, after a right
 * answer, a wrong one, a timeout and a wrong one after 50:50, without sampling.
 *
 * The clock is paused, so the page's own animation frames never run and clicks skip the stability wait (`force`). To be
 * fast the test answers from inside the page (`installInPagePlay`) and plays games it writes into the save: ten questions
 * of one level each, continued from the title after × saved the previous one. Nothing in the game knows about the test.
 */

const sizes = [
  { width: 568, height: 320 },
  { width: 640, height: 360 },
  { width: 800, height: 450 },
  { width: 821, height: 462 },
  { width: 844, height: 390 },
] as const
/** Landscape frames taller than 30rem, which keep all four choices in the result. */
const tallerSizes = [
  { width: 836, height: 470 },
  { width: 1031, height: 580 },
] as const
const locales: Locale[] = ['en', 'cs']
type Outcome = 'correct' | 'wrong' | 'timeout' | 'fiftyFifty'
const outcomes: Outcome[] = ['correct', 'wrong', 'timeout', 'fiftyFifty']

const stops = new Map<string, Stop>(catalog.cities.flatMap((city) => readRoute(city.id).stops.map((stop) => [stop.id, stop] as const)))
const questionsOf = (level: Difficulty) => catalog.cities.flatMap((city) => city.questionIds[level].map((questionId) => ({ questionId, cityId: city.id })))
const timeLimitMs: Record<Difficulty, number> = { easy: 25_000, hard: 20_000, expert: 18_000 }

/** A saved level game of the given questions at its first one, as the game itself would save it. */
function savedGame(level: Difficulty, questions: { questionId: string; cityId: string }[], gameNumber: number): GameState {
  const progress = firstPlayerProgress(catalog)
  return startLevelGame({
    deal: { level, questions: questions.map((question) => ({ ...question, levelRoundNumber: 1 })) },
    stops: [...stops.values()],
    gameId: `k15-${gameNumber}`,
    startedAtMs: gameNumber,
    progress,
    catalog,
    untimed: false,
    random: () => 0.5,
  })
}

/** Writes the game as the one saved game and continues it from the title; the restored game opens in the pause. */
async function continueSavedGame(page: Page, game: GameState) {
  await page.evaluate(
    ([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })),
    [storageKey('active-game'), { ownerTabId: 'k15', game }] as const,
  )
  // Generous waits: the test runs 4 800 answers, and a busy CI machine may take a moment for the routes or a scene.
  await expect(page.locator('.title-play')).toBeVisible({ timeout: 15_000 })
  await page.locator('.title-play').click({ force: true })
  await expect(page.locator('[data-focus-id="pause-continue"]')).toBeVisible({ timeout: 15_000 })
  await page.locator('[data-focus-id="pause-continue"]').click({ force: true })
  // Off the choices, so none of them is raised under the pointer.
  await page.mouse.move(0, 0)
  await expect(page.locator('.play')).toHaveAttribute('data-state', 'question')
}

/** Runs in the page. Problems of the result as the game left it: every word of the sentence, the verdict, Next and the marked choices. */
function resultProblems() {
  const found: string[] = []
  const bar = document.querySelector('.play-bar')?.getBoundingClientRect()
  const top = bar ? bar.bottom : 0
  // Pinned rows with the shadow above them; the shadow reaches 12 px up.
  const shadows = [...document.querySelectorAll('.has-more > .action-row')].filter((node) => getComputedStyle(node).boxShadow !== 'none')
  const scrollers = (node: Element) => {
    const list: Element[] = []
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const overflow = getComputedStyle(parent).overflowY
      if (overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden') list.push(parent)
    }
    return list
  }
  const inside = (rect: DOMRect | DOMRectReadOnly, node: Element) => {
    if (rect.top < top - 0.5 || rect.bottom > innerHeight + 0.5 || rect.left < -0.5 || rect.right > innerWidth + 0.5) return false
    return scrollers(node).every((scroller) => {
      const box = scroller.getBoundingClientRect()
      return rect.top >= box.top - 0.5 && rect.bottom <= box.bottom + 0.5
    })
  }
  const onTop = (node: Element, rect: DOMRect | DOMRectReadOnly) =>
    [
      [0.5, 0.5],
      [0.1, 0.2],
      [0.9, 0.2],
      [0.1, 0.8],
      [0.9, 0.8],
    ].every(([fx, fy]) => {
      const hit = document.elementFromPoint(rect.left + rect.width * fx, rect.top + rect.height * fy)
      return hit !== null && (node.contains(hit) || hit.contains(node))
    })
  const shaded = (node: Element, rect: DOMRect | DOMRectReadOnly) =>
    shadows.some((row) => {
      if (row.contains(node)) return false
      const shadowTop = row.getBoundingClientRect().top - 12
      return rect.bottom > shadowTop + 0.5 && rect.top < row.getBoundingClientRect().top
    })
  const check = (name: string, node: Element | null) => {
    if (!node) return found.push(`${name} missing`)
    const rect = node.getBoundingClientRect()
    if (!inside(rect, node)) found.push(`${name} outside the visible area`)
    else if (!onTop(node, rect)) found.push(`${name} covered`)
    else if (shaded(node, rect)) found.push(`${name} under a shadow`)
  }
  const sentence = document.querySelector('.result-sentence')
  check('sentence', sentence)
  // Every line of the sentence, so a last line under the edge is found even when the box itself is clipped.
  if (sentence?.firstChild) {
    const range = document.createRange()
    range.selectNodeContents(sentence)
    for (const line of range.getClientRects()) {
      if (!inside(line, sentence)) found.push('a sentence line outside the visible area')
      else if (!onTop(sentence, line)) found.push('a sentence line covered')
      else if (shaded(sentence, line)) found.push('a sentence line under a shadow')
    }
    if (sentence.scrollHeight > sentence.clientHeight + 1) found.push('the sentence is cut')
  }
  check('verdict', document.querySelector('.result-verdict'))
  check('Next', document.querySelector('.next'))
  check('correct choice', document.querySelector('.choice.is-correct'))
  if (document.querySelector('[data-verdict="wrong"]')) check('chosen choice', document.querySelector('.choice.is-wrong'))
  for (const target of document.querySelectorAll('.next, .play-bar button, .zoom-button')) {
    const rect = target.getBoundingClientRect()
    if (rect.width > 0 && (rect.width < 44 || rect.height < 44)) found.push(`${target.className} smaller than 44 px`)
  }
  const size = (selector: string) => parseFloat(getComputedStyle(document.querySelector(selector) as Element).fontSize)
  if (size('.result-sentence') < 16 || size('.result-verdict') < 16) found.push('result type under 16 px')
  if (size('.question') < 18) found.push('question type under 18 px')
  if (document.documentElement.scrollWidth > innerWidth) found.push('the page scrolls horizontally')
  return found
}

const runs = [
  ...locales.flatMap((locale) => sizes.map((size) => ({ locale, size, checkedOutcomes: outcomes }))),
  // Taller landscape frames (the Poki frames) show all four choices in the result; a wrong answer marks two of them.
  ...locales.flatMap((locale) => tallerSizes.map((size) => ({ locale, size, checkedOutcomes: ['wrong'] as Outcome[] }))),
]

for (const { locale, size, checkedOutcomes } of runs) {
  {
    test(`K15: every ${checkedOutcomes.length === 1 ? 'wrong-answer ' : ''}result is in view on ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
      test.setTimeout(Number(process.env.K15_TIMEOUT ?? 20 * 60_000))
      await page.setViewportSize(size)
      await drawPlainly(page)
      await installInPagePlay(page)
      await page.addInitScript({ content: `window.resultProblems = ${resultProblems}` })
      await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
      // `seedStorage` also keeps the window of the daily reward from covering the title the test comes back to.
      await seedStorage(page, {
        settings: {
          locale,
          soundEnabled: false,
          musicEnabled: false,
          volume: 0.6,
          vibrationEnabled: false,
          reducedMotion: true,
          untimed: false,
          shownHintIds: ['fifty-fifty', 'skip-video'],
        },
      })
      await page.goto('/')
      await expect(page.locator('.title-play')).toBeVisible()
      await page.clock.pauseAt(new Date('2026-12-05T08:01:00Z'))

      const failures: string[] = []
      let checked = 0
      let gameNumber = 0
      for (const outcome of checkedOutcomes) {
        for (const level of levels) {
          const questions = questionsOf(level)
          // 50:50 is used once per game, so each question gets a game of its own with it first; the other outcomes play
          // ten questions in a row.
          const perGame = outcome === 'fiftyFifty' ? 1 : 10
          for (let start = 0; start < questions.length; start += perGame) {
            const rotated = [...questions.slice(start), ...questions.slice(0, start)]
            const game = savedGame(level, rotated.slice(0, 10), ++gameNumber)
            await continueSavedGame(page, game)
            for (const [index, question] of game.stops.slice(0, perGame).entries()) {
              if (outcome === 'timeout') await page.clock.runFor(timeLimitMs[level] + 1_000)
              // 50:50 keeps the correct choice and the first wrong one in the shown order (logic R7), so the first
              // wrong choice can be chosen in both cases.
              const chosen = question.choiceIds.findIndex((choiceId) => (choiceId === question.correctChoiceId) === (outcome === 'correct'))
              const problems = await page.evaluate(
                async ({ outcome, chosen, last }) => {
                  if (outcome === 'fiftyFifty') document.querySelector<HTMLElement>('[data-lifeline="fifty"]')?.click()
                  if (outcome !== 'timeout') document.querySelectorAll<HTMLElement>('.choice')[chosen].click()
                  await window.shown('.play[data-state="result"]')
                  await window.drawn()
                  const removed = document.querySelectorAll('.choice.is-removed').length
                  const problems = window.resultProblems()
                  if (document.querySelector<HTMLElement>('.play')?.dataset.verdict !== (outcome === 'fiftyFifty' ? 'wrong' : outcome)) problems.push('another outcome')
                  if (removed !== (outcome === 'fiftyFifty' ? 2 : 0)) problems.push(`${removed} choices removed`)
                  // × saves the game and goes to the title, where the next saved game is continued.
                  document.querySelector<HTMLElement>(last ? '[data-focus-id="play-leave"]' : '.next')?.click()
                  await window.shown(last ? '.title-play' : '.play[data-state="question"]')
                  return problems
                },
                { outcome, chosen, last: index === perGame - 1 },
              )
              checked++
              if (problems.length > 0) failures.push(`${question.stopId} ${outcome}: ${problems.join(', ')}`)
            }
          }
        }
      }
      expect(checked).toBe(200 * checkedOutcomes.length)
      expect(failures).toEqual([])
    })
  }
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]) {
  test(`on a taller landscape screen ${size.width} × ${size.height} the result keeps all four choices and the whole sentence`, async ({ page }) => {
    await page.setViewportSize(size)
    const game = savedGame('easy', questionsOf('easy').slice(0, 10), 1)
    await page.goto('/')
    await continueSavedGame(page, game)
    const question = game.stops[0]
    await page.keyboard.press(String(question.choiceIds.findIndex((choiceId) => choiceId !== question.correctChoiceId) + 1))
    await expect(page.locator('.play')).toHaveAttribute('data-state', 'result')
    for (const choice of await page.locator('.choice').all()) await expect(choice).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.result-sentence')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(resultProblems)).toEqual([])
  })
}
