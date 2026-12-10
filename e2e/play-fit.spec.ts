import { expect, test, type Page } from '@playwright/test'
import type { Locale } from '../src/content/types.ts'
import { allStops, continueGame, expectState, gameStartingWith, inspectPlayLayout, installClock, levelGame, pauseClock, seedCoins, seedGame, seedStorage } from './game.ts'

// Brief §9: the names of the choices and the helps' prices fit whole in their tiles and chips, in type of 16 px and more
// for the choices, on the smallest frames the game supports.

const locales: Locale[] = ['en', 'cs']

/** The stops with the longest choice names of the whole set in the given language, longest first. */
function longestChoices(locale: Locale, count: number): string[] {
  return [...allStops.values()]
    .map((stop) => ({ stopId: stop.id, longest: Math.max(...stop.choices.map((choice) => choice.label[locale].length)) }))
    .sort((a, b) => b.longest - a.longest)
    .slice(0, count)
    .map(({ stopId }) => stopId)
}

/** Every tile whose name is cut, leaves its tile, is set under 16 px or whose tile is under 44 px. */
function cutChoices(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.choice')].flatMap((choice) => {
      const label = choice.querySelector<HTMLElement>('.choice-label')
      if (!label) return ['a choice without its name']
      const name = label.textContent ?? ''
      const problems: string[] = []
      const tile = choice.getBoundingClientRect()
      if (tile.height < 44 || tile.width < 44) problems.push(`${name}: tile under 44 px`)
      if (parseFloat(getComputedStyle(label).fontSize) < 16) problems.push(`${name}: under 16 px`)
      if (label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1) problems.push(`${name}: cut`)
      const range = document.createRange()
      range.selectNodeContents(label)
      for (const line of range.getClientRects()) {
        if (line.top < tile.top - 0.5 || line.bottom > tile.bottom + 0.5 || line.left < tile.left - 0.5 || line.right > tile.right + 0.5) {
          problems.push(`${name}: a line outside the tile`)
          break
        }
      }
      return problems
    }),
  )
}

const choiceSizes = [
  { width: 568, height: 320 },
  { width: 821, height: 462 },
  { width: 844, height: 390 },
]
for (const locale of locales) {
  for (const size of choiceSizes) {
    test(`the longest choice names fit whole at 16 px at ${size.width} × ${size.height} in ${locale}`, async ({ browser, baseURL }) => {
      test.slow()
      for (const stopId of longestChoices(locale, 6)) {
        const context = await browser.newContext({ baseURL, viewport: size })
        const page = await context.newPage()
        await seedStorage(page, { settings: { locale } })
        await seedGame(page, gameStartingWith(stopId))
        await installClock(page)
        await page.goto('/')
        await pauseClock(page)
        await continueGame(page)
        await expectState(page, 'question')
        expect(await cutChoices(page), stopId).toEqual([])
        expect((await inspectPlayLayout(page)).problems, stopId).toEqual([])
        await context.close()
      }
    })
  }
}

// Brief §10: the later helps carry their price; both prices and the time share one row on a phone from 320 px up.
const paidGame = () => ({ ...levelGame(), usedLifelines: ['fiftyFifty' as const, 'extraTime' as const] })
for (const locale of locales) {
  for (const size of [
    { width: 320, height: 568 },
    { width: 384, height: 832 },
    { width: 390, height: 844 },
  ]) {
    test(`both price chips and the time fit the action row at ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
      await page.setViewportSize(size)
      await seedStorage(page, { settings: { locale } })
      await seedCoins(page, 100)
      await seedGame(page, paidGame())
      await installClock(page)
      await page.goto('/')
      await pauseClock(page)
      await continueGame(page)
      await expectState(page, 'question')
      await expect(page.locator('[data-lifeline="fifty"] .lifeline-price')).toHaveText('30')
      await expect(page.locator('[data-lifeline="time"] .lifeline-price')).toHaveText('20')
      const problems = await page.evaluate(() => {
        const found: string[] = []
        const row = document.querySelector<HTMLElement>('.action-row')
        if (!row) return ['no action row']
        const box = row.getBoundingClientRect()
        if (row.scrollWidth > row.clientWidth + 1) found.push('the row overflows')
        if (box.left < -0.5 || box.right > innerWidth + 0.5) found.push('the row leaves the screen')
        for (const control of row.querySelectorAll<HTMLElement>('.lifeline, .timer')) {
          const rect = control.getBoundingClientRect()
          const name = control.dataset.lifeline ?? 'timer'
          if (rect.width < 44 || rect.height < 44) found.push(`${name} under 44 px`)
          if (rect.left < box.left - 0.5 || rect.right > box.right + 0.5) found.push(`${name} leaves the row`)
          for (const part of control.querySelectorAll<HTMLElement>('.lifeline-name, .lifeline-price, .timer-value')) {
            const inner = part.getBoundingClientRect()
            if (part.scrollWidth > part.clientWidth + 1 || inner.left < rect.left - 0.5 || inner.right > rect.right + 0.5) found.push(`${name} ${part.className} cut`)
          }
        }
        const controls = [...row.querySelectorAll('.lifeline, .timer')].map((control) => control.getBoundingClientRect())
        controls.forEach((a, index) =>
          controls.slice(index + 1).forEach((b) => {
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) found.push('two controls overlap')
          }),
        )
        return found
      })
      expect(problems).toEqual([])
      expect((await inspectPlayLayout(page)).problems).toEqual([])
    })
  }
}

// STYLE § Rozvržení: on a phone held upright the scene and the choices do not move when the card turns to the result,
// the scene keeps the size of the viewport, and the card keeps its padding of the approved screen (16 px above, 20 px below, at least 136 px high).
for (const locale of locales) {
  test(`at 390 × 844 the scene and the choices keep their place after the answer in ${locale}`, async ({ browser, baseURL }) => {
    for (const stopId of ['PAR01', 'STO10', ...longestChoices(locale, 2)]) {
      const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })
      const page = await context.newPage()
      await seedStorage(page, { settings: { locale } })
      await seedGame(page, gameStartingWith(stopId))
      await installClock(page)
      await page.goto('/')
      await pauseClock(page)
      await continueGame(page)
      await expectState(page, 'question')
      const geometry = () =>
        page.evaluate(async () => {
          await Promise.allSettled(document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity).map((animation) => animation.finished))
          const box = (node: Element) => {
            const { left, top, width, height } = node.getBoundingClientRect()
            return [left, top, width, height].map(Math.round)
          }
          const card = document.querySelector('.card') as HTMLElement
          const style = getComputedStyle(card)
          return {
            scene: box(document.querySelector('.scene-frame') as Element),
            choices: [...document.querySelectorAll('.choices li')].map(box),
            card: { top: style.paddingTop, bottom: style.paddingBottom, height: card.getBoundingClientRect().height },
          }
        })
      const asked = await geometry()
      expect(asked.card.top, stopId).toBe('16px')
      expect(asked.card.bottom, stopId).toBe('20px')
      expect(asked.card.height, stopId).toBeGreaterThanOrEqual(136)
      // STYLE § Mezery: the scene's size comes from the viewport alone, 344 px here and never under 304 px.
      expect(asked.scene[2], `${stopId} scene size`).toBeGreaterThanOrEqual(304)
      await page.keyboard.press('1')
      await expectState(page, 'result')
      const answered = await geometry()
      expect(answered.scene, `${stopId} scene`).toEqual(asked.scene)
      expect(answered.choices, `${stopId} choices`).toEqual(asked.choices)
      await context.close()
    }
  })
}

// approved/game.cs.1440x900.png and the landscape screens: the bar reads city, trail, then "Question n of 10".
for (const size of [
  { width: 1440, height: 900 },
  { width: 844, height: 390 },
  { width: 568, height: 320 },
]) {
  test(`the bar reads city, trail and the question count in this order at ${size.width} × ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await seedStorage(page, { settings: { locale: 'cs' } })
    await seedGame(page, levelGame())
    await page.goto('/')
    await continueGame(page)
    await expectState(page, 'question')
    const lefts = await page.evaluate(() => ['.play-city', '.trail', '.play-count'].map((selector) => document.querySelector(selector)?.getBoundingClientRect().left ?? -1))
    expect(lefts[0]).toBeLessThan(lefts[1])
    expect(lefts[1]).toBeLessThan(lefts[2])
  })
}
