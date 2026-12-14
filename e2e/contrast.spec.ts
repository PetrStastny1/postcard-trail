import { expect, test, type Page } from '@playwright/test'
import { contrast, expectEdgesStandOut, expectIconsStandOut, expectReadableScreen, type ContrastReport } from './contrast.ts'
import { catalog, clockStart, continueGame, correctChoice, expectState, installClock, levelGame, pauseClock, seedCoins, seedGame, seedRewards, seedStorage, seededStops, storageKey, wrongChoice } from './game.ts'
import { levels } from '../src/game/logic/levelRounds.ts'
import { continueToSummary, dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

const paris = { stops: seededStops }

// D2: every screen of the game, measured as drawn. Each screen's lowest ratios land in the test's annotations.

async function measure(page: Page, where: string, options?: { rings?: boolean }) {
  const report: ContrastReport = await expectReadableScreen(page, where, options)
  test.info().annotations.push({
    type: 'contrast',
    description: `${where}: ${report.texts} texts (lowest ${report.lowestText.toFixed(2)}:1, ${report.inactive} of them on inactive controls), ${report.rings} focus rings (lowest ${report.lowestRing.toFixed(2)}:1)`,
  })
}

/** Enabled controls and earned collection pieces: their edges on the light ground (WCAG 1.4.11). */
const edgeSelector = [
  '.primary:not(:disabled)',
  '.game-window .play-button:not(:disabled)',
  '.secondary:not(:disabled)',
  '.lifeline:not(:disabled)',
  '.choice:not(:disabled, .is-removed)',
  '.zoom-button',
  '.city-row',
  '.tile:not([data-tile="unplayed"])',
  '.setting-choices',
  '.switch-track',
  '.stamp[data-earned="true"]',
  'dialog:not(.game-window) > .sheet-head button',
  '.storage-notice .icon-button',
  '.summary-coins button:not(:disabled)',
].join(', ')

/** The icons of the game screen's controls and chips, each drawn in its control's text colour. */
const gameIcons = ['.play-bar .play-icon-button svg', '.zoom-button svg', '.timer-icon svg', '.trail-stop svg'].join(', ')

async function measureEdges(page: Page, where: string) {
  const lowest = await expectEdgesStandOut(page, where, edgeSelector)
  test.info().annotations.push({ type: 'contrast', description: `${where}: control and piece edges (lowest ${lowest.toFixed(2)}:1)` })
}

/**
 * The title over each of its four illustrations in turn, as the loop brings them (the page's clock is installed), so
 * the plate and the logo are measured over every picture the player can see behind them. A shot is measured once it
 * has decoded and its fade has ended.
 */
async function measureTitleOverEachShot(page: Page, where: string) {
  const shown = page.locator('.title-shot.is-shown')
  for (let index = 0; index < 4; index++) {
    if (index > 0) {
      await page.clock.runFor(3_000)
      await expect(page.locator('.title-shot')).toHaveCount(index + 1)
      await page.clock.runFor(3_000)
      await expect(shown).toHaveAttribute('src', new RegExp(['CPH06', 'LIS08', 'LON10', 'ROM01'][index]))
    }
    await shown.evaluate((image) => (image as HTMLImageElement).decode())
    await page.locator('.title-shot').evaluateAll((shots) => Promise.all(shots.flatMap((shot) => shot.getAnimations()).filter((animation) => animation instanceof CSSTransition).map((animation) => animation.finished)))
    await measure(page, `${where} over illustration ${index + 1}`, { rings: index === 0 })
  }
}

test('the measure itself: navy on cream passes, the separator colour on cream would not', () => {
  expect(contrast([21, 31, 68], [255, 244, 224])).toBeGreaterThan(14)
  expect(contrast([196, 196, 207], [255, 244, 224])).toBeLessThan(3)
})

/**
 * Starts the seeded Paris game with its scene held back and plays its first three questions: right, wrong after 50:50,
 * and out of time. `at` is called at each screen on the way and leaves the fourth question on screen.
 */
async function playThreeResults(page: Page, locale: 'en' | 'cs', at: (page: Page, where: string, options?: { rings?: boolean }) => Promise<void>) {
  let releaseScene = () => undefined as void
  await page.route('**/scenes/PAR01.webp', (route) => {
    releaseScene = () => void route.continue()
  })
  await installClock(page)
  await page.goto('/?ad=cancelled')
  await pauseClock(page)
  await expect(page.locator('[data-focus-id="title-play"]')).toBeVisible()
  await page.locator('[data-focus-id="title-play"]').click()
  await expectState(page, 'loading')
  await at(page, 'scene loading')
  releaseScene()
  await page.locator('[data-focus-id="pause-continue"]').click()
  await expectState(page, 'question')
  await at(page, 'question')
  await correctChoice(page, paris.stops[0], locale).click()
  await at(page, 'result correct')
  await page.locator('.next').click()
  await expectState(page, 'question')
  await expect(page.locator('.lifeline-hint')).toBeVisible()
  await at(page, '50:50 hint', { rings: false })
  await page.locator('[data-lifeline="fifty"]').click()
  await at(page, 'after 50:50')
  await (await wrongChoice(page, paris.stops[1], locale)).click()
  await at(page, 'result wrong')
  await page.locator('.next').click()
  await expectState(page, 'question')
  await page.clock.runFor(25_000)
  await expectState(page, 'result')
  await at(page, 'result time is up')
  await page.locator('.next').click()
  await expectState(page, 'question')
}

for (const locale of ['en', 'cs'] as const) {
  test.describe(`in ${locale}`, () => {
    const settings = { locale, soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] }

    test('the static loading and load error screens', async ({ page }) => {
      await page.route('**/src/main.ts*', () => undefined)
      await page.goto('/', { waitUntil: 'commit' })
      await expect(page.locator('#boot')).toHaveAttribute('data-state', 'loading')
      await measure(page, 'static loading', { rings: false })
      await page.unroute('**/src/main.ts*')
      await page.route('**/src/main.ts*', (route) => route.abort())
      await page.reload()
      await expect(page.locator('#boot-retry')).toBeVisible()
      await measure(page, 'static load error')
    })

    test('title and settings', async ({ page }) => {
      await seedStorage(page, { settings })
      await seedGame(page, levelGame())
      await installClock(page)
      await page.goto('/?ad=cancelled')
      await pauseClock(page)
      await expect(page.locator('[data-focus-id="title-play"]')).toBeVisible()
      // The title stands over pictures, so its controls are told by their content, not by an edge against the picture
      // (STYLE § Paleta, decision 13): `measure` reads their text. The settings are a white card, so there the edges count.
      await measureTitleOverEachShot(page, 'title')
      await page.locator('[data-focus-id="title-settings"]').click()
      await measure(page, 'settings')
      await measureEdges(page, 'settings')
    })

    // The short landscape title puts the logo on its own plate over the picture, so it is measured there as well.
    for (const size of [
      { width: 568, height: 320 },
      { width: 375, height: 812 },
    ]) {
      test(`the title over its illustrations at ${size.width} × ${size.height}`, async ({ page }) => {
        await seedStorage(page, { settings })
        await page.setViewportSize(size)
        // Paused from the start, the loop moves only by `runFor`: on a slow machine a running clock would bring the next
        // shot while one is still measured, cancelling the fade the measure waits for.
        await page.clock.install({ time: clockStart })
        await page.clock.pauseAt(clockStart)
        await page.goto('/')
        await expect(page.locator('[data-focus-id="title-play"]')).toBeVisible()
        await measureTitleOverEachShot(page, `title ${size.width} × ${size.height}`)
      })
    }

    // The scene is a different picture behind every question, so the game's controls are not told apart by an edge
    // against it (STYLE § Paleta, decision 13): their text and icons are measured on their own surface over every scene
    // in 'the game's controls over every scene' below. Here: the filled tiles wear their light rim, and the enlarged scene.
    test('the filled tiles wear their rim, the icons stand out on their surface, and the enlarged scene', async ({ page }) => {
      await seedStorage(page, { settings })
      await seedGame(page, levelGame())
      await page.goto('/?ad=cancelled')
      await continueGame(page)
      await expectState(page, 'question')
      await page.locator('.scene-art').evaluate((image) => (image as HTMLImageElement).decode())
      const rims = await page.locator('.choice').evaluateAll((tiles) => tiles.map((tile) => `${getComputedStyle(tile).borderTopWidth} ${getComputedStyle(tile).borderTopColor}`))
      // The enamel tiles of the premium screen wear a gold rim.
      expect(rims).toEqual(Array(4).fill('3px rgb(216, 167, 67)'))
      await expectIconsStandOut(page, 'question', gameIcons)
      await page.locator('.scene-frame .zoom-button').click()
      await expect(page.locator('dialog[open] .zoom-art')).toBeVisible()
      await measure(page, 'enlarged scene')
    })

    test('the secondary buttons of the windows over the game show their edge on the white sheet', async ({ page }) => {
      await seedStorage(page, { settings })
      await seedGame(page, { ...levelGame(), usedLifelines: ['fiftyFifty', 'extraTime'] })
      await seedCoins(page, 100)
      await page.goto('/?ad=cancelled')
      await continueGame(page)
      await expectState(page, 'question')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog[open] [data-focus-id="pause-continue"]')).toBeVisible()
      await measureEdges(page, 'pause')
      await page.locator('dialog[open] [data-focus-id="pause-continue"]').click()
      await page.locator('[data-lifeline="fifty"]').click()
      await expect(page.locator('dialog[open].help-window')).toBeVisible()
      await measureEdges(page, 'help window')
    })

    test('the game with every result and 50:50', async ({ page }) => {
      await seedStorage(page, { settings })
      await seedGame(page, levelGame())
      await playThreeResults(page, locale, measure)
    })

    test('pause and the skip windows', async ({ page }) => {
      await seedStorage(page, { settings })
      await seedGame(page, levelGame())
      await playThreeResults(page, locale, async () => undefined)
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog[open]')).toHaveCount(1)
      await measure(page, 'pause')
      await page.locator('[data-focus-id="pause-skip"]').click()
      await measure(page, 'skip confirmation')
      await page.locator('dialog[open] [data-focus-id="help-video"]').click()
      await expect(page.locator('dialog[open] .help-wait-text')).toBeVisible()
      await measure(page, 'wait for the spot', { rings: false })
      await page.clock.runFor(600)
      await expect(page.locator('dialog[open] [data-focus-id="help-back"]')).toBeVisible()
      await measure(page, 'spot cancelled')
    })

    test('a skipped question, the scene error and the route error', async ({ page }) => {
      await seedStorage(page, { settings })
      await seedGame(page, levelGame())
      await installClock(page)
      await page.goto('/?ad=completed')
      await pauseClock(page)
      await continueGame(page)
      for (const stop of paris.stops.slice(0, 2)) {
        await correctChoice(page, stop, locale).click()
        await page.locator('.next').click()
      }
      await expectState(page, 'question')
      await page.keyboard.press('Escape')
      await page.locator('[data-focus-id="pause-skip"]').click()
      await page.locator('dialog[open] [data-focus-id="help-video"]').click()
      await page.clock.runFor(600)
      await expect(page.locator('.play')).toHaveAttribute('data-verdict', 'skipped')
      await measure(page, 'result skipped')

      await page.route(`**/scenes/${paris.stops[3].id}.webp`, (route) => route.abort())
      await page.locator('.next').click()
      await expectState(page, 'error')
      await measure(page, 'scene error')

      await page.route('**/src/content/routes/*.json*', (route) => route.abort())
      await page.reload()
      await page.locator('[data-focus-id="title-play"]').click()
      await expect(page.locator('.route-error')).toBeVisible()
      await measure(page, 'route error')
    })

    /** The saved state the screens outside the game are measured with: a game one Next from its summary and some progress. */
    async function openTitleWithProgress(page: Page) {
      await seedStorage(page, { settings })
      await seedGame(page, levelGameBeforeLastNext(6), { 'legacy-postcards': ['london', 'paris'], 'correct-questions': ['PAR03', 'ROM05', 'P05', 'P06'], 'played-questions': ['PAR02', 'PAR03'], 'unlocked-levels': ['easy', 'hard'] })
      await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
      await page.goto('/')
    }

    test('levels and the discard confirmation', async ({ page }) => {
      await openTitleWithProgress(page)
      await page.locator('[data-focus-id="title-levels"]').click()
      await measure(page, 'levels')
      await measureEdges(page, 'levels')
      await page.locator('[data-focus-id="level-hard"]').click()
      await expect(page.locator('dialog[open]')).toHaveCount(1)
      await measure(page, 'discard confirmation')
      await measureEdges(page, 'discard confirmation')
    })

    test('map, its names, the city detail and played questions', async ({ page }) => {
      await openTitleWithProgress(page)
      await page.locator('[data-focus-id="title-map"]').click()
      await expect(page.locator('.map-point').first()).toBeVisible()
      await measure(page, 'map')
      // Measuring the focus rings scrolled the list to its end; the stamps of the first rows come back into view.
      await page.locator('.city-list').evaluate((list) => list.scrollTo(0, 0))
      await measureEdges(page, 'map')
      // A row has no edge of its own: its chevron says it opens. The list clips the rows below, so each one is scrolled into view.
      for (let row = 1; row <= catalog.cities.length; row++) {
        await page.locator('.city-list > li').nth(row - 1).evaluate((item) => item.scrollIntoView({ block: 'center' }))
        await expectIconsStandOut(page, `map, city row ${row}`, `.city-list > li:nth-child(${row}) .city-chevron svg`)
      }
      await page.locator('.map-cluster').first().click()
      await expect(page.locator('.map-label').first()).toBeVisible()
      await measure(page, 'zoomed map with names')
      await page.locator('[data-focus-id="map-zoom-out"]').click()
      await page.locator('.city-row').nth(0).click()
      await expect(page.locator('dialog[open]')).toHaveCount(1)
      await measure(page, 'city detail')
      await page.locator('[data-focus-id="tile-PAR03"]').click()
      await expect(page.locator('dialog[open] .review-sentence')).toBeVisible()
      await measure(page, 'played question')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(1)
      await page.locator('[data-focus-id="tile-PAR02"]').click()
      await expect(page.locator('dialog[open] .review-sentence')).toBeVisible()
      await measure(page, 'played question not right yet')
    })

    test('collection, a postcard and the daily challenge available', async ({ page }) => {
      await openTitleWithProgress(page)
      await page.locator('[data-focus-id="title-collection"]').click()
      await measure(page, 'collection')
      await measureEdges(page, 'collection')
      await page.locator('.postcard-card').first().click()
      await measure(page, 'postcard')
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)
      await page.keyboard.press('Escape')

      await page.locator('[data-focus-id="title-daily"]').click()
      await measure(page, 'daily available')
    })

    test('the game summary', async ({ page }) => {
      await openTitleWithProgress(page)
      await continueToSummary(page)
      await expect(page.locator('.summary-gain').first()).toBeVisible()
      // The texts are located on the page but read from a screenshot that jumps animations to their end, so the stars
      // must have finished jumping; on a busy machine they may still be moving when the summary shows.
      await page.locator('.summary-screen').evaluate((screen) => Promise.all(screen.getAnimations({ subtree: true }).map((animation) => animation.finished)))
      await measure(page, 'game summary')
      // Only the controls on the white coin card need an edge; those over the mosaic are told by their text and icons
      // on their own surface (STYLE § Paleta).
      await expect(page.locator('[data-focus-id="summary-double"]')).toBeVisible()
      // The row toward the next reward leads to the shop, so it is a button whose edge is measured with the others.
      await expect(page.locator('button.reward-row')).toBeVisible()
      const edges = await page.locator('.summary-coins button:not(:disabled)').evaluateAll((buttons) => buttons.map((button) => parseFloat(getComputedStyle(button).borderTopWidth)))
      for (const edge of edges) expect(edge).toBeGreaterThan(0)
      await measureEdges(page, 'game summary')
      await expectIconsStandOut(page, 'game summary', '.summary-bar button svg, .coins-double svg, .reward-go svg')
    })

    test('the daily challenge in progress, its summary and done', async ({ page }) => {
      await openTitleWithProgress(page)
      await page.evaluate(
        ([key, game]) => localStorage.setItem(key, JSON.stringify({ version: 1, data: { ownerTabId: 'closed-tab', game } })),
        [storageKey('active-game'), dailyGameBeforeLastNext('2026-12-05', 2)] as const,
      )
      await page.reload()
      await page.locator('[data-focus-id="title-daily"]').click()
      await measure(page, 'daily in progress')
      await page.keyboard.press('Escape')
      await continueToSummary(page)
      await expect(page.locator('.summary-note')).toBeVisible()
      await page.locator('.summary-screen').evaluate((screen) => Promise.all(screen.getAnimations({ subtree: true }).map((animation) => animation.finished)))
      await measure(page, 'daily summary')
      await page.keyboard.press('Escape')
      await page.locator('[data-focus-id="title-daily"]').click()
      await measure(page, 'daily done')
    })

    for (const size of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
      // The catalog scrolls here, so the ring must also stand clear of its fade.
      { width: 844, height: 390 },
    ]) {
      const frame = `${size.width} × ${size.height}`

      test(`the shop at ${frame}`, async ({ page }) => {
        await page.setViewportSize(size)
        await seedStorage(page, { settings })
        await seedRewards(page, { coins: 300, purchases: { train: 50, 'brass-rail': 100 }, appearance: { marker: 'train', frame: 'white-border', cardTheme: 'plain-card' } })
        await page.goto('/')
        await page.locator('[data-focus-id="title-shop"]').click()
        // 150 coins: each state of a tile is on screen, and each is chosen once for its button in the footer.
        for (const [state, itemId] of [
          ['using', 'train'],
          ['owned', 'brass-rail'],
          ['affordable', 'ticket'],
          ['locked', 'airmail'],
        ]) {
          const tile = page.locator(`.shop-tile[data-item="${itemId}"]`)
          await expect(tile).toHaveAttribute('data-state', state)
          await tile.click()
          const where = `shop ${frame}, ${state} chosen`
          await measure(page, where)
          await measureEdges(page, where)
        }
        // Where the catalog scrolls, its fade stands over the icons of the last row in view.
        if (size.height > 400) await expectIconsStandOut(page, `shop ${frame}`, '.shop-tile[data-state="using"] .shop-status svg, .shop-tile[data-state="locked"] .shop-status svg, .shop-tile .reward-thumb[data-slot="marker"] svg, .shop-bar button svg, .shop-trail svg')
      })

      test(`the daily reward at ${frame}`, async ({ page }) => {
        await page.setViewportSize(size)
        await seedStorage(page, { settings })
        await seedRewards(page, { coins: 120, firstPlayed: '2026-12-01', dailyClaims: { '2026-12-03': { day: 1, coins: 10, video: false }, '2026-12-04': { day: 2, coins: 15, video: false } } })
        await installClock(page)
        await page.goto('/')
        await pauseClock(page)
        await expect(page.locator('.daily-reward-window')).toBeVisible()
        await measure(page, `daily reward ${frame}`)
        // The edges of the two buttons and × against the white sheet.
        await measureEdges(page, `daily reward ${frame}`)
        await expectEdgesStandOut(page, `daily reward ${frame}, ×`, '.sheet-close')
        await expectIconsStandOut(page, `daily reward ${frame}`, '.daily-tick svg, .daily-gift svg, .daily-video svg, .daily-reward-window .sheet-close svg')
        // The paused clock keeps the claimed day on screen.
        await page.locator('[data-focus-id="daily-claim"]').click()
        await expect(page.locator('.daily-day[data-state="claimed"]')).toHaveCount(3)
        await measure(page, `daily reward ${frame}, claimed`, { rings: false })
      })
    }

    test('the daily overview before the first catalog and the format notice on the title', async ({ page }) => {
      await seedStorage(page, { settings, 'route-migration': { formatNoticePending: true } })
      await page.clock.install({ time: new Date('2026-11-30T08:00:00Z') })
      await page.goto('/')
      await expect(page.locator('.storage-notice')).toBeVisible()
      await measure(page, 'title with the format notice')
      await page.locator('[data-focus-id="title-daily"]').click()
      await expect(page.locator('.daily-heading')).toBeVisible()
      await measure(page, 'daily not offered')
    })
  })
}

/*
 * STYLE § Paleta: on the game screen every control is told by its content, over whatever scene lies behind it: text 4.5:1
 * (large 3:1) and icons 3:1 against their own surface, as drawn over the blurred backdrop and the scene. Every question
 * of every level, so every scene of the set is behind the bar, the chips and the tiles once, on a phone and on a
 * landscape screen, with the paid helps' prices showing.
 */
for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
])
  for (const level of levels)
    test(`the game's controls over every ${level} scene at ${size.width} × ${size.height}`, async ({ page }) => {
      test.setTimeout(10 * 60_000)
      await page.setViewportSize(size)
      await page.clock.install({ time: clockStart })
      await seedStorage(page, {
        settings: { locale: 'en', soundEnabled: false, musicEnabled: false, volume: 0.6, vibrationEnabled: false, reducedMotion: true, untimed: false, shownHintIds: ['fifty-fifty', 'skip-video'] },
      })
      await seedCoins(page, 100)
      await page.goto('/')
      await expect(page.locator('.title-play')).toBeVisible()
      await page.clock.pauseAt(clockStart + 60_000)
      const questionIds = catalog.cities.flatMap((city) => city.questionIds[level])
      const problems: string[] = []
      for (let start = 0; start < questionIds.length; start += 10) {
        const game = { ...levelGame(level, { questionIds: questionIds.slice(start, start + 10), gameId: `contrast-${start}` }), usedLifelines: ['fiftyFifty', 'extraTime'] }
        await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify({ version: 1, data })), [storageKey('active-game'), { ownerTabId: 'contrast', game }] as const)
        await page.locator('.title-play').click()
        await page.locator('[data-focus-id="pause-continue"]').click()
        for (const [index, stop] of game.stops.entries()) {
          if (index > 0) await page.locator('.next').click()
          await expectState(page, 'question')
          const where = `${stop.stopId} at ${size.width} × ${size.height}`
          // Collected rather than thrown, so one run lists every scene that fails.
          await expectReadableScreen(page, where, { rings: false }).catch((error: Error) => problems.push(error.message.split('\n').slice(0, 12).join(' ')))
          await expectIconsStandOut(page, where, gameIcons).catch((error: Error) => problems.push(error.message.split('\n').slice(0, 12).join(' ')))
          await page.keyboard.press('1')
          await expectState(page, 'result')
        }
        await page.locator('[data-focus-id="play-leave"]').click()
        await expect(page.locator('.title-play')).toBeVisible()
      }
      expect(problems).toEqual([])
    })
