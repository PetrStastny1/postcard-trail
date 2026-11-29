import { expect, test, type Browser, type Page } from '@playwright/test'
import { catalog, correctChoice, expectState, inspectPlayLayout, installClock, paris, pauseClock, readRoute, seedStorage, startParis, wrongChoice } from './game.ts'
import { progressWith } from './screens.ts'

// The states and sizes of docs/design/check-layout.mjs, checked on the real game screen at the first Paris stop.

type SceneKind = 'final' | 'placeholder'

/**
 * Paris has its final scenes, which have no description under them. Listing its stops as placeholders brings back the
 * description band, the taller of the two layouts, so both are checked on the same stops.
 */
async function showParisAs(page: Page, scene: SceneKind) {
  if (scene === 'placeholder') await page.route('**/scenes/placeholders.json', (route) => route.fulfill({ json: { stopIds: paris.stops.map((stop) => stop.id) } }))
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
  { width: 1440, height: 900 },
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
  await seedStorage(page, { settings: { locale: lang, untimed: state === 'untimed' } })
  await showParisAs(page, scene)
  if (state === 'loading') await page.route('**/scenes/PAR01.webp', () => undefined)
  if (state === 'error') await page.route('**/scenes/PAR01.webp', (route) => route.abort())
  const clocked = state === 'result-timeout' || state === 'result-skipped'
  if (clocked) await installClock(page)
  await page.goto(state === 'result-skipped' ? '/?ad=completed' : '/')
  if (clocked) await pauseClock(page)
  await page.getByRole('button', { name: lang === 'en' ? 'Play' : 'Hrát', exact: true }).click()
  if (state === 'loading' || state === 'error') {
    await expectState(page, state)
    return page
  }
  await expectState(page, 'question')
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
    await page.locator('dialog[open] .skip-play').click()
    await page.clock.runFor(600)
    await expect(page.locator('.result-word')).toHaveText(lang === 'en' ? 'Skipped' : 'Přeskočeno')
  }
  if (state === 'fifty') {
    await page.locator('[data-lifeline="fifty"]').click()
    await expect(page.locator('.choice.is-removed')).toHaveCount(2)
  }
  if (state.startsWith('result')) await expectState(page, 'result')
  return page
}

for (const { lang, size, scene, states } of runs) {
  test(`game screen layout at ${size.width} × ${size.height} in ${lang} with a ${scene} scene`, async ({ browser, baseURL }) => {
    const sceneSizes = new Set<number>()
    for (const state of states) {
      const page = await openState(browser, baseURL ?? '', size, lang, scene, state)
      // A failed scene hides its description, so the error state does not show one either way. The skip is on stop 3.
      const shownStop = paris.stops[state === 'result-skipped' ? 2 : 0]
      if (scene === 'final') await expect(page.locator('.scene-caption')).toHaveCount(0)
      else if (state !== 'error') await expect(page.locator('.scene-caption')).toHaveText(shownStop.sceneAlt[lang])
      // The scene is rounded in all four corners: by the frame itself, or below by the description band under it.
      const corners = await page.evaluate(() => {
        const radius = (selector: string) => {
          const node = document.querySelector(selector)
          if (!node || getComputedStyle(node).display === 'none') return null
          const style = getComputedStyle(node)
          return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
        }
        return { frame: radius('.scene-frame'), caption: radius('.scene-caption') }
      })
      const round = ['12px', '12px', '12px', '12px']
      if (scene === 'placeholder' && state !== 'error') expect(corners, `${state} corners`).toEqual({ frame: ['12px', '12px', '0px', '0px'], caption: ['0px', '0px', '12px', '12px'] })
      else expect(corners.frame, `${state} corners`).toEqual(round)
      const layout = await inspectPlayLayout(page)
      expect(layout.problems, `${state} ${lang} ${size.width}x${size.height} ${scene}`).toEqual([])
      if (state !== 'error') sceneSizes.add(layout.scene)
      if (size.width >= 375 && size.height >= 812) expect(layout.scene).toBeGreaterThanOrEqual(304)
      await page.context().close()
    }
    expect([...sceneSizes], 'the scene keeps its size in every state').toHaveLength(1)
  })
}

// Every Paris stop, so its longest scene caption, the longest result sentence and the 50:50 hint on stop 2 are all
// checked, with final and with placeholder scenes.
const everyStopRuns = (['final', 'placeholder'] as const).flatMap((scene) =>
  (['en', 'cs'] as const).flatMap((lang) => [{ width: 320, height: 568 }, { width: 568, height: 320 }].map((size) => ({ scene, lang, size }))),
)
for (const { scene, lang, size } of everyStopRuns) {
  test(`every Paris stop keeps the layout at ${size.width} × ${size.height} in ${lang} with ${scene} scenes`, async ({ page }) => {
    await page.setViewportSize(size)
    await seedStorage(page, { settings: { locale: lang } })
    await showParisAs(page, scene)
    // The paused clock keeps the 50:50 hint on screen while it is checked.
    await startParis(page, { playName: lang === 'en' ? 'Play' : 'Hrát', pausedClock: true })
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
    expect([...sceneSizes], 'the scene keeps its size on every stop').toHaveLength(1)
  })
}

// The tallest wrong-answer results of all 200 stops (long questions, stacked choices, long sentences): in portrait the
// result band holds the zoom, so it stays in view after the screen scrolls to the end of the result.
// B08 is checked as well because its content was replaced after the measurement and has one of the longest English results.
const tallResults = { en: ['AMS03', 'OSL09', 'STO10', 'BER10', 'B08'], cs: ['HEL10', 'AMS08', 'STO10', 'PAR10', 'B08'] } as const
// LIS03, LIS08, LIS10, P08, ROM02, ROM09, ROM10, STO03, STO05 and STO10 changed after the measurement, so their question is checked too and also in landscape.
const replacedStops = ['LIS03', 'LIS08', 'LIS10', 'P08', 'ROM02', 'ROM09', 'ROM10', 'STO03', 'STO05', 'STO10'] as const
// WAW02 and STO01 are placeholders with the longest scene descriptions of all stops, so the description band is checked
// at its tallest the same way.
const longestDescriptions = ['WAW02', 'STO01'] as const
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
].flatMap((run) => (finalSinceMeasurement.includes(run.stopId) ? [false, true] : [false]).map((listedAsPlaceholder) => ({ ...run, listedAsPlaceholder })))
for (const { size, lang, stopId, question, listedAsPlaceholder } of layoutRuns) {
  const cityIndex = catalog.cities.findIndex((city) => readRoute(city.id).stops.some((stop) => stop.id === stopId))
  const route = readRoute(catalog.cities[cityIndex].id)
  const checked = question ? `question and wrong-answer result of ${stopId} keep` : `wrong-answer result of ${stopId} keeps`
  const scene = listedAsPlaceholder ? ' with its scene listed as a placeholder' : ''
  test(`the ${checked} the layout at ${size.width} × ${size.height} in ${lang}${scene}`, async ({ page }) => {
    await page.setViewportSize(size)
    if (listedAsPlaceholder) await page.route('**/scenes/placeholders.json', (placeholders) => placeholders.fulfill({ json: { stopIds: [stopId] } }))
    // The cities before it are completed, so Play opens its city.
    await seedStorage(page, { settings: { locale: lang }, progress: progressWith(cityIndex, 0) })
    await installClock(page)
    await page.goto('/')
    await pauseClock(page)
    await page.getByRole('button', { name: lang === 'en' ? 'Play' : 'Hrát', exact: true }).click()
    await expect(page.locator('.play-title')).toContainText(route.name[lang])
    const stopIndex = route.stops.findIndex((stop) => stop.id === stopId)
    for (const stop of route.stops.slice(0, stopIndex)) {
      await expectState(page, 'question')
      await correctChoice(page, stop, lang).click()
      await page.locator('.next').click()
    }
    await expectState(page, 'question')
    if (listedAsPlaceholder || longestDescriptions.some((id) => id === stopId)) await expect(page.locator('.scene-caption')).toHaveText(route.stops[stopIndex].sceneAlt[lang])
    if (question) expect((await inspectPlayLayout(page)).problems, `${stopId} question`).toEqual([])
    await (await wrongChoice(page, route.stops[stopIndex], lang)).click()
    await expectState(page, 'result')
    expect((await inspectPlayLayout(page)).problems, `${stopId} result`).toEqual([])
  })
}
