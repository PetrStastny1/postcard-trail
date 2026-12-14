import { expect, test, type Page } from '@playwright/test'
import { continueGame, correctChoice, expectState, installClock, levelGame, pauseClock, realFlightTimes, seedGame, seedStorage, seededStops, storageKey } from './game.ts'
import { continueToSummary, dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

const paris = { stops: seededStops }

// Brief §8, A13: with less motion asked for, by the system or by "Reduce motion", nothing moves for longer than 100 ms.

const maxMotionMs = 100

/** Running animations and transitions longer than 100 ms on any element or its ::before and ::after. */
async function expectNoLongMotion(page: Page, where: string) {
  const moving = await page.evaluate((limit) => {
    const found: string[] = []
    const name = (node: Element) => `${node.tagName.toLowerCase()}.${typeof node.className === 'string' ? node.className : node.getAttribute('class')}`
    for (const animation of document.getAnimations()) {
      if (animation.playState !== 'running') continue
      const timing = animation.effect?.getComputedTiming()
      const total = Number(timing?.endTime ?? 0)
      const target = (animation.effect as KeyframeEffect | null)?.target
      if (!Number.isFinite(total) || total > limit) found.push(`${animation.constructor.name} ${(animation as CSSAnimation).animationName ?? ''} on ${target ? name(target) : '?'} runs ${total} ms`)
    }
    const seconds = (value: string) => Math.max(...value.split(',').map((part) => parseFloat(part) * (part.trim().endsWith('ms') ? 1 : 1000)))
    for (const node of document.querySelectorAll('*')) {
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(node, pseudo)
        if (style.transitionProperty === 'none') continue
        const longest = seconds(style.transitionDuration) + seconds(style.transitionDelay)
        if (longest > limit) found.push(`${name(node)}${pseudo ?? ''} has a ${longest} ms transition of ${style.transitionProperty}`)
        const animated = style.animationName !== 'none' && style.animationPlayState === 'running'
        if (animated && seconds(style.animationDuration) > limit) found.push(`${name(node)}${pseudo ?? ''} has the animation ${style.animationName}`)
      }
    }
    return found
  }, maxMotionMs)
  expect(moving, where).toEqual([])
}

const settings = (reducedMotion: boolean) => ({ locale: 'en', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion, untimed: false, shownHintIds: [] })

for (const [mode, setting] of [
  ['the system asks for reduced motion', false],
  ['the Reduce motion setting is on', true],
] as const) {
  test.describe(`when ${mode}`, () => {
    if (!setting) test.use({ reducedMotion: 'reduce' })

    test('the loading screen, title, settings and the game with its hints and marker step stand still', async ({ page }) => {
      await seedStorage(page, { settings: settings(setting) })
      await page.route('**/src/main.ts*', () => undefined)
      await page.goto('/', { waitUntil: 'commit' })
      await expect(page.locator('#boot')).toHaveAttribute('data-state', 'loading')
      // The static loading screen runs before the setting is known; it has no motion at all.
      await expectNoLongMotion(page, 'loading')
      await page.unroute('**/src/main.ts*')

      await seedGame(page, levelGame())
      await installClock(page)
      await page.goto('/')
      await pauseClock(page)
      await expect(page.locator('.title-scene')).toBeVisible()
      await expectNoLongMotion(page, 'title')
      await page.locator('[data-focus-id="title-settings"]').click()
      await page.getByRole('switch', { name: 'Sound' }).click()
      await expectNoLongMotion(page, 'settings with a switch just pressed')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)

      await continueGame(page)
      await expectState(page, 'question')
      await expectNoLongMotion(page, 'first scene')
      await correctChoice(page, paris.stops[0]).click()
      await expectState(page, 'result')
      await expectNoLongMotion(page, 'result')
      await page.locator('.next').click()
      // No flight between the cities: the next question comes at once.
      await expect(page.locator('.flight')).toHaveCount(0)
      await expect(page.locator('.lifeline-hint')).toBeVisible()
      await expectNoLongMotion(page, 'next scene with the 50:50 hint')
      await correctChoice(page, paris.stops[1]).click()
      await page.locator('.next').click()
      await expect(page.locator('.trail[data-advance]')).toBeAttached()
      await expectNoLongMotion(page, 'marker step on stop 3')
      await correctChoice(page, paris.stops[2]).click()
      await page.locator('.next').click()
      await expect(page.locator('.pause-hint')).toBeVisible()
      await expectNoLongMotion(page, 'the hint by the pause button')
      await correctChoice(page, paris.stops[3]).click()
      await expectState(page, 'result')
      await page.locator('[data-focus-id="play-zoom"]').click()
      await expect(page.locator('dialog.zoom-window')).toBeVisible()
      await expectNoLongMotion(page, 'zoom')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)
      await page.locator('[data-focus-id="play-pause"]').click()
      await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible()
      await expectNoLongMotion(page, 'pause')
    })

    test('the wait for a video spot stands still', async ({ page }) => {
      await seedStorage(page, { settings: settings(setting) })
      await seedGame(page, levelGame())
      await installClock(page)
      await page.goto('/?ad=interrupted')
      await pauseClock(page)
      await continueGame(page)
      for (const stop of paris.stops.slice(0, 2)) {
        await correctChoice(page, stop).click()
        await page.locator('.next').click()
      }
      await expectState(page, 'question')
      await page.keyboard.press('Escape')
      await page.locator('[data-focus-id="pause-skip"]').click()
      await page.locator('dialog[open] [data-focus-id="help-video"]').click()
      await expect(page.locator('dialog[open] .help-wait-text')).toBeVisible()
      await expectNoLongMotion(page, 'wait for the spot')
    })

    for (const outcome of ['cancelled', 'unavailable'] as const) {
      test(`the skip offer and the ${outcome} spot window stand still`, async ({ page }) => {
        await seedStorage(page, { settings: settings(setting) })
        await seedGame(page, levelGame())
        await installClock(page)
        await page.goto(`/?ad=${outcome}`)
        await pauseClock(page)
        await continueGame(page)
        for (const stop of paris.stops.slice(0, 2)) {
          await correctChoice(page, stop).click()
          await page.locator('.next').click()
        }
        await expectState(page, 'question')
        await page.keyboard.press('Escape')
        await page.locator('[data-focus-id="pause-skip"]').click()
        await expect(page.locator('dialog[open] [data-focus-id="help-video"]')).toBeVisible()
        await expectNoLongMotion(page, 'skip offer')
        await page.locator('dialog[open] [data-focus-id="help-video"]').click()
        await page.clock.runFor(600)
        await expect(page.locator('dialog[open] [data-focus-id="help-back"]')).toBeVisible()
        await expectNoLongMotion(page, `spot ${outcome}`)
      })
    }

    test('a city detail, the discard confirmation, a card and the daily summary stand still', async ({ page }) => {
      await seedGame(page, levelGame('easy'), { settings: settings(setting), 'legacy-postcards': ['paris'], 'unlocked-levels': ['easy', 'hard'], 'played-questions': ['PAR02'] })
      await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
      await page.goto('/')
      await page.locator('[data-focus-id="title-map"]').click()
      await page.locator('[data-focus-id="map-city-paris"]').click()
      await expect(page.getByRole('dialog', { name: 'Paris' })).toBeVisible()
      await expectNoLongMotion(page, 'city detail')
      await page.keyboard.press('Escape')

      // A played question while its route loads: the skeleton has no shine.
      await page.route('**/src/content/routes/paris.json*', () => undefined)
      await page.locator('[data-focus-id="map-city-paris"]').click()
      const tile = page.locator('[data-focus-id="tile-PAR02"]')
      await tile.hover()
      await expect(tile).toHaveCSS('transform', 'none')
      await expectNoLongMotion(page, 'tile under the mouse')
      await tile.click()
      await expect(page.locator('.review-skeleton')).toBeVisible()
      await expect(page.locator('.review-skeleton')).toHaveCSS('background-image', 'none')
      await expectNoLongMotion(page, 'question loading')
      await page.unroute('**/src/content/routes/paris.json*')
      await page.locator('.window-bar, .sheet-head').getByRole('button', { name: 'Home' }).last().click()
      await expect(page.locator('dialog')).toHaveCount(0)

      await page.locator('[data-focus-id="title-levels"]').click()
      await expectNoLongMotion(page, 'levels')
      await page.locator('[data-focus-id="level-hard"]').click()
      await expect(page.getByRole('dialog', { name: 'Discard your Easy game in progress?' })).toBeVisible()
      await expectNoLongMotion(page, 'discard confirmation')
      await page.locator('.window-bar, .sheet-head').getByRole('button', { name: 'Home' }).last().click()
      await expect(page.locator('dialog')).toHaveCount(0)

      await page.locator('[data-focus-id="title-collection"]').click()
      await page.locator('.postcard-card').first().hover()
      await expect(page.locator('.postcard-card').first()).toHaveCSS('transform', 'none')
      await expectNoLongMotion(page, 'collection card under the mouse')
      await page.locator('.postcard-card').first().click()
      await expect(page.locator('dialog[open]')).toHaveCount(1)
      await expectNoLongMotion(page, 'card')
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)

      await page.evaluate(
        ([key, game]) => localStorage.setItem(key, JSON.stringify({ version: 1, data: { ownerTabId: 'closed-tab', game } })),
        [storageKey('active-game'), dailyGameBeforeLastNext('2026-12-05', 2)] as const,
      )
      await page.reload()
      await continueToSummary(page)
      await expect(page.getByRole('heading', { name: 'Daily challenge done' })).toBeVisible()
      await expectNoLongMotion(page, 'daily summary')
    })

    test('a new postcard, the map, the collection and the daily overview stand still', async ({ page }) => {
      await seedGame(page, levelGameBeforeLastNext(4), { settings: settings(setting), 'correct-questions': ['PAR03'] })
      await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
      await page.goto('/')
      await continueToSummary(page)
      await expect(page.locator('.summary-gain')).toBeVisible()
      await expectNoLongMotion(page, 'new postcard')
      await page.keyboard.press('Escape')
      for (const [tile, ready] of [
        ['title-map', '.map-point'],
        ['title-collection', '.postcard-card'],
        ['title-daily', '.daily-heading'],
      ] as const) {
        await page.locator(`[data-focus-id="${tile}"]`).click()
        await expect(page.locator(ready).first()).toBeVisible()
        await expectNoLongMotion(page, tile)
        if (tile === 'title-map') {
          await page.locator('.map-cluster').first().click()
          await expectNoLongMotion(page, 'zoomed map')
        }
        await page.keyboard.press('Escape')
      }
    })
  })
}

test('without reduced motion the check does find the motion', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.title-scene')).toBeVisible()
  await expect(expectNoLongMotion(page, 'title')).rejects.toThrow(/title-shot/)
})

// Petr, 14. 12. 2026: the flight is slow enough to see where it goes, and a tap skips it.
test('without reduced motion the plane flies for 1.3 s, holds 0.7 s on the destination, whose name stands out, and a tap skips the rest', async ({ page }) => {
  await realFlightTimes(page)
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await correctChoice(page, paris.stops[0]).click()
  await page.locator('.next').click()
  const flight = page.locator('.flight')
  await expect(flight).toBeVisible()
  await expect(flight.locator('.flight-name')).toHaveText(['Paris', 'London'])
  const timing = await page.evaluate(() => {
    const [travel] = document.querySelector('.flight-dot')?.getAnimations() ?? []
    const hold = document.querySelector('.flight')?.getAnimations()[0]
    return { travel: travel?.effect?.getComputedTiming().duration, easing: travel?.effect?.getTiming().easing, hold: hold?.effect?.getComputedTiming().duration }
  })
  expect(timing).toEqual({ travel: 1300, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', hold: 700 })
  await expect(flight).toHaveClass(/is-arrived/)
  await expect(flight.locator('.flight-name[data-to]')).toHaveText('London')
  await flight.click()
  await expect(flight).toHaveCount(0)
  await expectState(page, 'question')
  await expect(page.locator('.question')).toBeFocused()
})

test('Enter skips the flight at once', async ({ page }) => {
  await realFlightTimes(page)
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await correctChoice(page, paris.stops[0]).click()
  await page.locator('.next').click()
  await expect(page.locator('.flight')).toBeVisible()
  const started = Date.now()
  await page.keyboard.press('Enter')
  await expect(page.locator('.flight')).toHaveCount(0)
  await expectState(page, 'question')
  expect(Date.now() - started).toBeLessThan(1_000)
})

test('with reduced motion both cities show still for a moment, with no motion', async ({ page }) => {
  await realFlightTimes(page)
  await seedStorage(page, { settings: { locale: 'en', reducedMotion: true, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await correctChoice(page, paris.stops[0]).click()
  await page.locator('.next').click()
  const flight = page.locator('.flight')
  await expect(flight).toHaveClass(/is-still/)
  await expect(flight.locator('.flight-name')).toHaveText(['Paris', 'London'])
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll('.flight *')].flatMap((node) => node.getAnimations()).filter((animation) => (animation.effect?.getComputedTiming().duration as number) > 0 && !(animation instanceof CSSAnimation)).length,
  )
  expect(moving).toBe(0)
  await expect(flight).toHaveCount(0)
  await expectState(page, 'question')
})

// The flight names the cities in the language of the game, also after the language is switched in the middle of a game.
test('in Czech the flight names both cities in Czech, also after switching the language in the pause', async ({ page }) => {
  await realFlightTimes(page)
  await seedStorage(page, { settings: { locale: 'en', reducedMotion: false, shownHintIds: ['fifty-fifty', 'skip-video'] } })
  await seedGame(page, levelGame())
  await page.goto('/')
  await continueGame(page)
  await page.keyboard.press('Escape')
  await page.locator('[data-focus-id="pause-settings"]').click()
  await page.getByRole('button', { name: 'Čeština' }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'Pokračovat' }).click()
  await expectState(page, 'question')
  await correctChoice(page, paris.stops[0], 'cs').click()
  await page.locator('.next').click()
  await expect(page.locator('.flight .flight-name')).toHaveText(['Paříž', 'Londýn'])
})
