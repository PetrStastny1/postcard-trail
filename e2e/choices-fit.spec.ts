import { appendFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { Difficulty, Locale } from '../src/content/types.ts'
import { allStops, clockStart, expectState, gameStartingWith, levelGame, seedStorage, storageKey } from './game.ts'
import { drawPlainly, installInPagePlay } from './plainDrawing.ts'

declare global {
  interface Window {
    measureStage: typeof measureStage
  }
}

/**
 * STYLE § Mezery: every question shows whole with its four choices, and its wrong answer with the correct and the chosen
 * choice, with no scrolling, on the phones and in the landscape frames. All 200 questions in both languages, without sampling.
 * One page plays them all, ten to a game; answers are wrong, so there is never a streak and each question is drawn as
 * the first one of a game. FIT_OUT=<file> writes what was measured.
 */

interface Frame {
  width: number
  height: number
  /** The least scene the frame allows (STYLE § Mezery). */
  sceneFloor: number
  /** The questions whose choices reach under the helps; at least half of each choice still shows. */
  cut?: Record<Locale, string[]>
  /** Every question keeps the approved form: full tiles and the whole scene. */
  approved?: boolean
}

const betweenFrames: Frame[] = [
  { width: 1031, height: 580, sceneFloor: 320 },
  { width: 1077, height: 606, sceneFloor: 320 },
  { width: 1280, height: 800, sceneFloor: 320 },
  { width: 1920, height: 1080, sceneFloor: 956, approved: true },
  { width: 800, height: 600, sceneFloor: 320 },
  { width: 900, height: 500, sceneFloor: 320 },
  { width: 1024, height: 700, sceneFloor: 320 },
]

const frames: Frame[] = [
  { width: 390, height: 844, sceneFloor: 264 },
  { width: 360, height: 740, sceneFloor: 200 },
  {
    width: 568,
    height: 320,
    sceneFloor: 160,
    cut: {
      en: ['ATH08', 'ATH10', 'BRU10'],
      cs: ['AMS08', 'ATH08', 'ATH10', 'BRA06', 'BRU02', 'HEL10', 'REY07', 'REY08', 'STO07'],
    },
  },
  { width: 800, height: 450, sceneFloor: 320 },
  { width: 821, height: 462, sceneFloor: 320 },
  { width: 1024, height: 768, sceneFloor: 320 },
  { width: 1280, height: 720, sceneFloor: 320 },
  { width: 1366, height: 768, sceneFloor: 320 },
  { width: 1440, height: 900, sceneFloor: 776, approved: true },
  // Measured on request, FIT_ALL=1: frames between the ones above.
  ...(process.env.FIT_ALL ? betweenFrames : []),
]
const locales: Locale[] = ['en', 'cs']
const levels: Difficulty[] = ['easy', 'hard', 'expert']

/** Runs in the page. */
function measureStage() {
  const main = document.querySelector<HTMLElement>('.play-main') as HTMLElement
  const play = document.querySelector<HTMLElement>('.play') as HTMLElement
  const frame = (document.querySelector('.scene-frame') as HTMLElement).getBoundingClientRect()
  const bottom = (document.querySelector('.action-row') as HTMLElement).getBoundingClientRect().top
  const top = (document.querySelector('.play-bar') as HTMLElement).getBoundingClientRect().bottom
  const result = play.dataset.state === 'result'
  const problems: string[] = []
  const fontSize = (node: Element) => parseFloat(getComputedStyle(node).fontSize)
  let hidden = 0
  let shownShare = 1
  for (const choice of document.querySelectorAll<HTMLElement>(result ? '.choice:is(.is-correct, .is-wrong)' : '.choice')) {
    const tile = choice.getBoundingClientRect()
    const label = choice.querySelector('.choice-label') as HTMLElement
    const ledge = Number(getComputedStyle(choice).boxShadow.match(/\) 0px ([\d.]+)px 0px 0px/)?.[1] ?? 0)
    hidden = Math.max(hidden, tile.bottom + ledge - bottom, top - tile.top)
    shownShare = Math.min(shownShare, (Math.min(tile.bottom, bottom) - Math.max(tile.top, top)) / tile.height)
    if (tile.width < 43.5 || tile.height < 43.5) problems.push('a choice under 44 px')
    if (fontSize(label) < 16) problems.push('a choice under 16 px')
    if (label.scrollWidth > label.clientWidth + 1) problems.push(`"${label.textContent}" is cut or broken`)
    if (label.offsetHeight / parseFloat(getComputedStyle(label).lineHeight) > 3.5) problems.push(`"${label.textContent}" takes over three lines`)
    const words = document.createRange()
    words.selectNodeContents(label)
    for (const line of words.getClientRects()) {
      if (line.left < tile.left || line.right > tile.right || line.top < tile.top - 0.5 || line.bottom > tile.bottom + 0.5) problems.push(`"${label.textContent}" leaves its tile`)
    }
    if (result) {
      const mark = choice.querySelector('.choice-mark') as HTMLElement
      const numbered = getComputedStyle(choice.querySelector('.choice-key') as HTMLElement).display !== 'none'
      const marked = getComputedStyle(mark).display !== 'none'
      if (!numbered && !marked) problems.push('a choice with neither its number nor its mark')
    }
  }
  const stake = (document.querySelector('.stake') as HTMLElement).getBoundingClientRect()
  if (stake.width > 0 && stake.right > (document.querySelector('.zoom-button') as HTMLElement).getBoundingClientRect().left) problems.push('the stake runs under the zoom button')
  const text = document.querySelector(result ? '.result-sentence' : '.question') as HTMLElement
  const textBox = text.getBoundingClientRect()
  if (textBox.top < top - 1 || textBox.bottom > bottom + 1) problems.push('the text of the card is not whole')
  if (result && fontSize(text) < 16) problems.push('the sentence under 16 px')
  if (main.scrollTop > 0) problems.push('the stage is scrolled')
  for (const button of document.querySelectorAll('.lifeline, .next, .play-bar button, .zoom-button')) {
    const box = button.getBoundingClientRect()
    if (box.width > 0 && (box.width < 43.5 || box.height < 43.5)) problems.push(`${button.className} under 44 px`)
  }
  return {
    fit: play.dataset.tiles ?? '',
    stacked: document.querySelector('.choices.is-stacked') !== null,
    bareResult: play.hasAttribute('data-bare-result'),
    scene: [frame.left, frame.top, frame.width, frame.height].map(Math.round),
    boxes: [...document.querySelectorAll('.card, .choice')].map((node) => node.getBoundingClientRect()).map(({ top, height }) => [top, height].map(Math.round)),
    hidden: Math.round(hidden * 10) / 10,
    shownShare,
    problems,
  }
}

for (const frame of frames) {
  for (const locale of locales) {
    test(`every question and its wrong answer show whole at ${frame.width} × ${frame.height} in ${locale}`, async ({ page }) => {
      test.setTimeout(6 * 60_000)
      await page.setViewportSize(frame)
      await drawPlainly(page)
      await installInPagePlay(page)
      await page.addInitScript({ content: `window.measureStage = ${measureStage}` })
      await seedStorage(page, {
        settings: { locale, soundEnabled: false, musicEnabled: false, volume: 0.6, vibrationEnabled: false, reducedMotion: true, untimed: false, shownHintIds: ['fifty-fifty', 'skip-video'] },
      })
      await page.clock.install({ time: clockStart })
      await page.goto('/')
      await expect(page.locator('.title-play')).toBeVisible()
      await page.clock.pauseAt(clockStart + 60_000)

      const failures: string[] = []
      let checked = 0
      for (const level of levels) {
        const ids = [...allStops.values()].filter((stop) => stop.difficulty === level).map((stop) => stop.id)
        for (let start = 0; start < ids.length; start += 10) {
          const batch = ids.slice(start, start + 10)
          // A game is always ten questions; the last one is filled up from the start of the level and left early.
          const game = levelGame(level, { questionIds: [...batch, ...ids.slice(0, 10 - batch.length)], gameId: `fit-${level}-${start}` })
          await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })), [storageKey('active-game'), { ownerTabId: 'fit', game }] as const)
          await page.locator('.title-play').click({ force: true })
          await expect(page.locator('[data-focus-id="pause-continue"]')).toBeVisible({ timeout: 15_000 })
          await page.locator('[data-focus-id="pause-continue"]').click({ force: true })
          // Off the choices, so none of them is raised under the pointer.
          await page.mouse.move(0, 0)
          for (const [index, question] of game.stops.slice(0, batch.length).entries()) {
            const id = question.stopId
            const length = (choiceId: string) => allStops.get(id)?.choices.find((choice) => choice.id === choiceId)?.label[locale].length ?? 0
            const longestWrong = question.choiceIds.filter((choiceId) => choiceId !== question.correctChoiceId).sort((a, b) => length(b) - length(a))[0]
            const { asked, answered } = await page.evaluate(
              async ({ chosen, last }) => {
                await window.shown('.play[data-state="question"]')
                await window.drawn()
                const asked = window.measureStage()
                document.querySelectorAll<HTMLElement>('.choice')[chosen].click()
                await window.shown('.play[data-state="result"]')
                await window.drawn()
                const answered = window.measureStage()
                // × saves the game and goes to the title, where the next one is continued.
                document.querySelector<HTMLElement>(last ? '[data-focus-id="play-leave"]' : '.next')?.click()
                return { asked, answered }
              },
              { chosen: question.choiceIds.indexOf(longestWrong), last: index === batch.length - 1 },
            )
            checked++
            if (process.env.FIT_OUT) appendFileSync(process.env.FIT_OUT, JSON.stringify({ locale, size: `${frame.width}x${frame.height}`, id, asked, answered }) + '\n')
            if (asked.hidden > 1) {
              if (!frame.cut?.[locale].includes(id)) failures.push(`${id}: a choice reaches ${asked.hidden} px out of view`)
              if (asked.shownShare < 0.5) failures.push(`${id}: less than half of a choice shows`)
            }
            if (answered.hidden > 1) failures.push(`${id}: an answered choice reaches ${answered.hidden} px out of view`)
            if (frame.approved && asked.fit !== 'full') failures.push(`${id}: ${asked.fit} tiles`)
            if (asked.stacked) failures.push(`${id}: one column`)
            if (asked.scene[2] < frame.sceneFloor - 1) failures.push(`${id}: the scene has ${asked.scene[2]} px`)
            if (String(asked.scene) !== String(answered.scene)) failures.push(`${id}: the scene moved from ${asked.scene} to ${answered.scene}`)
            failures.push(...[...asked.problems, ...answered.problems].map((problem) => `${id}: ${problem}`))
          }
          await expect(page.locator('.title-play')).toBeVisible()
        }
      }
      expect(checked).toBe(200)
      expect(failures).toEqual([])
    })
  }
}

/** The card and the scene of the question on screen. */
const boxes = (page: Page) =>
  page.evaluate(() =>
    ['.card', '.scene-frame'].map((selector) => {
      const { top, width, height } = (document.querySelector(selector) as HTMLElement).getBoundingClientRect()
      return [top, width, height].map(Math.round)
    }),
  )

// The card of one question never keeps the room of another one, of another size of the window or of another language.
test('a short question after a long one gets the same card as on its own', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const easy = [...allStops.values()].filter((stop) => stop.difficulty === 'easy')
  const byLength = easy.toSorted((a, b) => a.question.cs.length + a.feedback.cs.length - b.question.cs.length - b.feedback.cs.length).map((stop) => stop.id)
  const [shortest, longest] = [byLength[0], byLength[byLength.length - 1]]
  const others = byLength.slice(1, 9)
  await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await page.goto('/')
  const open = async (questionIds: string[]) => {
    await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })), [
      storageKey('active-game'),
      { ownerTabId: 'fit', game: levelGame('easy', { questionIds, gameId: questionIds[0] }) },
    ] as const)
    await page.goto('/')
    await page.locator('.title-play').click()
    await page.locator('[data-focus-id="pause-continue"]').click()
    await expectState(page, 'question')
  }
  await open([shortest, longest, ...others])
  const alone = await boxes(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => boxes(page), 'turned and turned back').toEqual(alone)
  await page.goto('/')
  await open([longest, shortest, ...others])
  expect((await boxes(page))[0][2], 'the long question has a taller card').toBeGreaterThan(alone[0][2])
  await page.keyboard.press('1')
  await expectState(page, 'result')
  await page.locator('.next').click()
  await expectState(page, 'question')
  await expect.poll(() => boxes(page)).toEqual(alone)
})

// The least scene and tiles of a low frame do not follow the window to a larger one, whose question fits as it is.
test('a question fitted to a low frame takes the form of a larger window when the window grows', async ({ page }) => {
  const form = async () => ({ tiles: await page.locator('.play').getAttribute('data-tiles'), boxes: await boxes(page), choices: await page.locator('.choice').evaluateAll((all) => all.map((choice) => Math.round(choice.getBoundingClientRect().bottom))) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await seedStorage(page, {
    settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] },
    'active-game': { ownerTabId: 'fit', game: gameStartingWith('ATH08') },
  })
  await page.goto('/')
  await page.locator('.title-play').click()
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  const wide = await form()
  expect(wide.tiles).toBe('full')
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(page.locator('.play')).toHaveAttribute('data-tiles', 'tight')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect.poll(form).toEqual(wide)
})

test('the form of a question holds through 50:50, more time and a pause', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await seedStorage(page, { settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  // BRA06 needs a fitted form of the premium screen at this size (VIE05 did on the screen before it).
  const ids = ['BRA06', ...[...allStops.values()].filter((stop) => stop.difficulty === 'hard' && stop.id !== 'BRA06').map((stop) => stop.id)].slice(0, 10)
  await seedStorage(page, { 'active-game': { ownerTabId: 'fit', game: levelGame('hard', { questionIds: ids }) } })
  await page.goto('/')
  await page.locator('.title-play').click()
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  const form = async () => ({ tiles: await page.locator('.play').getAttribute('data-tiles'), boxes: await boxes(page), choices: await page.locator('.choices li').evaluateAll((places) => places.map((place) => Math.round(place.getBoundingClientRect().top))) })
  const asked = await form()
  expect(asked.tiles).toBe('bare')
  await page.locator('[data-lifeline="fifty"]').click()
  await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  await page.locator('[data-lifeline="time"]').click()
  await page.keyboard.press('Escape')
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  expect(await form()).toEqual(asked)
  // The number is gone from the tiles, not from the keyboard.
  await expect(page.locator('.choice:not(.is-removed)').first()).toHaveAttribute('aria-keyshortcuts', /^[1-4]$/)
  for (const mark of await page.locator('.choice-key').all()) await expect(mark).toBeHidden()
})

test('a choice cut by the pinned row comes into view whole, with its ledge, on Tab', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await seedStorage(page, {
    settings: { locale: 'cs', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] },
    'active-game': { ownerTabId: 'fit', game: gameStartingWith('BRA06') },
  })
  await page.goto('/')
  await page.locator('.title-play').click()
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  const last = page.locator('.choice').nth(3)
  const reach = () =>
    last.evaluate((choice) => {
      const ring = parseFloat(getComputedStyle(choice).outlineWidth) + parseFloat(getComputedStyle(choice).outlineOffset)
      return (document.querySelector('.action-row') as HTMLElement).getBoundingClientRect().top - choice.getBoundingClientRect().bottom - ring
    })
  expect(await reach(), 'cut before it has the focus').toBeLessThan(0)
  await page.locator('.choice').nth(2).focus()
  await page.keyboard.press('Tab')
  await expect(last).toBeFocused()
  expect(await reach()).toBeGreaterThanOrEqual(-0.5)
})
