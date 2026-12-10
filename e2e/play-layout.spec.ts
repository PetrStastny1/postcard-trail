import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  continueGame,
  correctChoice,
  expectState,
  gameStartingWith,
  inspectPlayLayout,
  installClock,
  levelGame,
  pauseClock,
  seedGame,
  seedStorage,
  seededStops,
  startParis,
  stopById,
  wrongChoice,
} from './game.ts'

// The states and sizes of docs/design/check-layout.mjs, checked on the real game screen at the first question (PAR01).

const paris = { stops: seededStops }

type SceneKind = 'final' | 'placeholder'

/**
 * A final scene has no description under it; a placeholder brings back the description band, the taller of the two
 * layouts. The list of placeholders is set for the seeded questions, so both are checked on the same questions.
 */
async function showParisAs(page: Page, scene: SceneKind) {
  const stopIds = scene === 'placeholder' ? paris.stops.map((stop) => stop.id) : []
  await page.route('**/scenes/placeholders.json', (route) => route.fulfill({ json: { stopIds } }))
}

type PlayLayoutState = 'question' | 'result' | 'result-correct' | 'result-timeout' | 'result-skipped' | 'loading' | 'error' | 'fifty' | 'untimed'
type Size = { width: number; height: number }

const sizes: Size[] = [
  { width: 375, height: 812 },
  { width: 320, height: 568 },
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 640, height: 360 },
  { width: 836, height: 470 },
  { width: 1031, height: 580 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
]

const allStates: PlayLayoutState[] = ['question', 'result', 'result-correct', 'result-timeout', 'result-skipped', 'loading', 'error', 'fifty', 'untimed']

// D1: every state in both languages on the minimum and Poki sizes; the other design sizes in English. Each with a final
// and with a placeholder scene.
const runs: { lang: 'en' | 'cs'; size: Size; scene: SceneKind; states: PlayLayoutState[] }[] = (['final', 'placeholder'] as const).flatMap((scene) => [
  ...sizes.map((size) => ({ lang: 'en' as const, size, scene, states: allStates })),
  ...sizes.filter((size) => [320, 568, 640, 836, 1031].includes(size.width)).map((size) => ({ lang: 'cs' as const, size, scene, states: allStates })),
])

async function openState(browser: Browser, baseURL: string, size: Size, lang: 'en' | 'cs', scene: SceneKind, state: PlayLayoutState): Promise<Page> {
  const context = await browser.newContext({ baseURL, viewport: size })
  const page = await context.newPage()
  await seedStorage(page, { settings: { locale: lang } })
  await seedGame(page, levelGame('easy', { untimed: state === 'untimed' }))
  await showParisAs(page, scene)
  if (state === 'loading') await page.route('**/scenes/PAR01.webp', () => undefined)
  if (state === 'error') await page.route('**/scenes/PAR01.webp', (route) => route.abort())
  const clocked = state === 'result-timeout' || state === 'result-skipped'
  if (clocked) await installClock(page)
  await page.goto(state === 'result-skipped' ? '/?ad=completed' : '/')
  if (clocked) await pauseClock(page)
  if (state === 'loading' || state === 'error') {
    await page.locator('.title-play').click()
    await expectState(page, state)
    return page
  }
  await continueGame(page)
  await expectState(page, 'question')
  await expect(page.locator('[data-focus-id="play-pause"]')).toBeFocused()
  const stop = paris.stops[0]
  if (state === 'result') await (await wrongChoice(page, stop, lang)).click()
  if (state === 'result-correct') await correctChoice(page, stop, lang).click()
  if (state === 'result-timeout') await page.clock.runFor(25_000)
  if (state === 'result-skipped') {
    // The skip is offered from the third stop on; the local spot completes after 500 ms.
    for (const answered of paris.stops.slice(0, 2)) {
      await correctChoice(page, answered, lang).click()
      await page.locator('.next').click()
      await expectState(page, 'question')
    }
    await page.keyboard.press('Escape')
    await page.locator('[data-focus-id="pause-skip"]').click()
    await page.locator('dialog[open] [data-focus-id="help-video"]').click()
    await page.clock.runFor(600)
    await expect(page.locator('.result-word')).toHaveText(lang === 'en' ? 'Skipped' : 'Přeskočeno')
  }
  if (state === 'fifty') {
    // A tap where the player sees the pinned button: a locator click would first scroll the panel to the button's place
    // in the flow, which a player never does when the pinned row is already in view.
    const fifty = page.locator('[data-lifeline="fifty"]')
    await expect(fifty).toBeInViewport({ ratio: 1 })
    const box = await fifty.boundingBox()
    if (!box) throw new Error('50:50 has no box')
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  }
  if (state.startsWith('result')) await expectState(page, 'result')
  return page
}

for (const { lang, size, scene, states } of runs) {
  test(`game screen layout at ${size.width} × ${size.height} in ${lang} with a ${scene} scene`, async ({ browser, baseURL }) => {
    // Nine states, each in a fresh page and waiting for the card's flip and fades, take longer than the default limit when the suite runs in parallel.
    test.slow()
    const sceneSizes = new Set<number>()
    for (const state of states) {
      const page = await openState(browser, baseURL ?? '', size, lang, scene, state)
      // A failed scene hides its description, so the error state does not show one either way. The skip is on stop 3.
      const shownStop = paris.stops[state === 'result-skipped' ? 2 : 0]
      if (scene === 'final') await expect(page.locator('.scene-caption')).toHaveCount(0)
      else if (state !== 'error') await expect(page.locator('.scene-caption')).toHaveText(shownStop.sceneAlt[lang])
      // The scene is rounded in all four corners; a placeholder's description is a rounded band of its own under it.
      const corners = await page.evaluate(() => {
        const radius = (selector: string) => {
          const node = document.querySelector(selector)
          if (!node || getComputedStyle(node).display === 'none') return null
          const style = getComputedStyle(node)
          return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
        }
        return { frame: radius('.scene-frame'), caption: radius('.scene-caption') }
      })
      const [frameTop] = corners.frame ?? []
      expect(frameTop, `${state} the frame is rounded`).not.toBe('0px')
      expect(corners.frame, `${state} corners`).toEqual([frameTop, frameTop, frameTop, frameTop])
      if (scene === 'placeholder' && state !== 'error') expect(corners.caption, `${state} the description is a rounded band of its own`).not.toContain('0px')
      const layout = await inspectPlayLayout(page)
      expect(layout.problems, `${state} ${lang} ${size.width}x${size.height} ${scene}`).toEqual([])
      // The error hides the description, and the skip shows stop 3 with a description of its own; every other state
      // shows the first stop with the same description, so the frame keeps one size there too.
      if (state !== 'error' && (scene === 'final' || state !== 'result-skipped')) sceneSizes.add(layout.scene)
      // A phone keeps 100dvh − 500px for the scene (STYLE § Mezery), at least 304 px at this size; a placeholder's
      // description gets its room on top of the frame. The older floor of 260 px for a placeholder stays as the bound
      // that a description may never push the frame under.
      if (size.width >= 375 && size.height >= 812) expect(layout.scene).toBeGreaterThanOrEqual(scene === 'final' ? 304 : 260)
      await page.context().close()
    }
    expect([...sceneSizes], 'the scene keeps its size in every state').toHaveLength(1)
  })
}

// A computer: the scene grows with the window height, and the card, choices and actions fill the height of the scene beside it.
const computerSizes: Size[] = [
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
]
for (const size of computerSizes) {
  test(`at ${size.width} × ${size.height} the game block fills the window height and the panel spans the scene`, async ({ browser, baseURL }) => {
    for (const state of ['question', 'result'] as const) {
      const page = await openState(browser, baseURL ?? '', size, 'en', 'final', state)
      const boxes = await page.evaluate(() => {
        const box = (selector: string) => {
          const node = document.querySelector(selector)
          if (!node) throw new Error(`${selector} is missing`)
          const { top, bottom } = node.getBoundingClientRect()
          return { top, bottom }
        }
        return { scene: box('.scene-frame'), card: box('.card'), actions: box('.action-row'), choices: box('.choices') }
      })
      expect(Math.abs(boxes.scene.top - boxes.card.top), `${state}: the card starts at the top of the scene`).toBeLessThanOrEqual(2)
      expect(Math.abs(boxes.scene.bottom - Math.max(boxes.actions.bottom, boxes.choices.bottom)), `${state}: the panel ends at the bottom of the scene`).toBeLessThanOrEqual(10)
      expect(boxes.scene.bottom - boxes.scene.top, `${state}: the scene takes most of the window height`).toBeGreaterThanOrEqual(size.height * 0.8)
      await page.context().close()
    }
  })
}

// Every question of the seeded game, so its longest scene caption, the longest result sentence and the 50:50 hint on stop 2 are all
// checked, with final and with placeholder scenes.
const everyStopRuns = (['final', 'placeholder'] as const).flatMap((scene) =>
  (['en', 'cs'] as const).flatMap((lang) => [{ width: 320, height: 568 }, { width: 568, height: 320 }].map((size) => ({ scene, lang, size }))),
)
for (const { scene, lang, size } of everyStopRuns) {
  test(`every seeded question keeps the layout at ${size.width} × ${size.height} in ${lang} with ${scene} scenes`, async ({ page }) => {
    await page.setViewportSize(size)
    await seedStorage(page, { settings: { locale: lang } })
    await showParisAs(page, scene)
    // The paused clock keeps the 50:50 hint on screen while it is checked.
    await startParis(page, { pausedClock: true })
    const sceneSizes = new Set<number>()
    for (const [index, stop] of paris.stops.entries()) {
      await expectState(page, 'question')
      if (scene === 'final') await expect(page.locator('.scene-caption')).toHaveCount(0)
      else await expect(page.locator('.scene-caption')).toHaveText(stop.sceneAlt[lang])
      if (index === 1) await expect(page.locator('.lifeline-hint')).toBeVisible()
      const question = await inspectPlayLayout(page)
      expect(question.problems, `${stop.id} question`).toEqual([])
      if (index === 1) {
        await page.clock.runFor(1_500)
        await expect(page.locator('.lifeline-hint')).toBeHidden()
        expect((await inspectPlayLayout(page)).actionRowHeight, 'the hint leaves the action row height alone').toBe(question.actionRowHeight)
      }
      sceneSizes.add(question.scene)
      await (index % 2 ? correctChoice(page, stop, lang) : await wrongChoice(page, stop, lang)).click()
      await expectState(page, 'result')
      const result = await inspectPlayLayout(page)
      expect(result.problems, `${stop.id} result`).toEqual([])
      sceneSizes.add(result.scene)
      await page.locator('.next').click()
    }
    if (scene === 'final') expect([...sceneSizes], 'the scene keeps its size on every stop').toHaveLength(1)
  })
}

// The tallest wrong-answer results of all 200 stops (long questions, stacked choices, long sentences): in portrait the
// result band holds the zoom, so it stays in view after the screen scrolls to the end of the result.
// B08 is checked as well because its content was replaced after the measurement and has one of the longest English results.
const tallResults = { en: ['AMS03', 'OSL09', 'STO10', 'BER10', 'B08'], cs: ['HEL10', 'AMS08', 'STO10', 'PAR10', 'B08'] } as const
// LIS03, LIS08, LIS10, P08, ROM02, ROM09, ROM10, STO03, STO05 and STO10 changed after the measurement, so their question is checked too and also in landscape.
const replacedStops = ['LIS03', 'LIS08', 'LIS10', 'P08', 'ROM02', 'ROM09', 'ROM10', 'STO03', 'STO05', 'STO10'] as const
// Every scene is final now, so the description band is checked at its tallest with STO09, the longest scene description
// in English and Czech, listed as a placeholder.
const longestDescriptions = ['STO09'] as const
// STO10 was a placeholder when the results were measured and has its final scene now, so its runs are checked with the
// final scene and again listed as a placeholder, which brings back the description band the measurement included.
const finalSinceMeasurement = ['STO10']
const layoutRuns = [
  ...[{ width: 320, height: 568 }, { width: 375, height: 812 }].flatMap((size) =>
    (['en', 'cs'] as const).flatMap((lang) => tallResults[lang].map((stopId) => ({ size, lang, stopId, question: false }))),
  ),
  ...[{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 375, height: 812 }].flatMap((size) =>
    (['en', 'cs'] as const).flatMap((lang) => [...replacedStops, ...longestDescriptions].map((stopId) => ({ size, lang, stopId, question: true }))),
  ),
].flatMap((run) =>
  (finalSinceMeasurement.includes(run.stopId) ? [false, true] : [longestDescriptions.some((id) => id === run.stopId)]).map((listedAsPlaceholder) => ({ ...run, listedAsPlaceholder })),
)
for (const { size, lang, stopId, question, listedAsPlaceholder } of layoutRuns) {
  const checked = question ? `question and wrong-answer result of ${stopId} keep` : `wrong-answer result of ${stopId} keeps`
  const scene = listedAsPlaceholder ? ' with its scene listed as a placeholder' : ''
  test(`the ${checked} the layout at ${size.width} × ${size.height} in ${lang}${scene}`, async ({ page }) => {
    await page.setViewportSize(size)
    if (listedAsPlaceholder) await page.route('**/scenes/placeholders.json', (placeholders) => placeholders.fulfill({ json: { stopIds: [stopId] } }))
    await seedStorage(page, { settings: { locale: lang } })
    const stop = stopById(stopId)
    await startParis(page, { pausedClock: true, game: gameStartingWith(stopId) })
    if (listedAsPlaceholder) await expect(page.locator('.scene-caption')).toHaveText(stop.sceneAlt[lang])
    if (question) expect((await inspectPlayLayout(page)).problems, `${stopId} question`).toEqual([])
    await (await wrongChoice(page, stop, lang)).click()
    await expectState(page, 'result')
    expect((await inspectPlayLayout(page)).problems, `${stopId} result`).toEqual([])
  })
}
