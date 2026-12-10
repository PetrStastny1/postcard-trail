import { expect, test, type Page } from '@playwright/test'
import { initialPlayState } from '../src/game/logic/run.ts'
import { readRoute, seedStorage, storageKey } from './game.ts'
import { expectUsableLayout, layoutSizes } from './layout.ts'


async function openTitle(page: Page) {
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
}

test.describe('title screen', () => {
  test.use({ locale: 'en-US' })

  test.describe('in a Czech browser', () => {
    test.use({ locale: 'cs-CZ' })

    test('a fresh start shows the Czech title', async ({ page }) => {
      await openTitle(page)
      await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
      await expect(page.locator('.title-play')).toHaveText('Hrát · Lehká')
    })

    test('a language the player chose wins over the browser', async ({ page }) => {
      await seedStorage(page, { settings: { locale: 'en' } })
      await openTitle(page)
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      await expect(page.locator('.title-play')).toHaveText('Play · Easy')
    })
  })

  test.describe('in a browser without a game language', () => {
    test.use({ locale: 'de-DE' })

    test('a fresh start shows the English title', async ({ page }) => {
      await openTitle(page)
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    })
  })

  test('a fresh start in an English browser shows the English title', async ({ page }) => {
    await openTitle(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    const logo = page.getByRole('heading', { level: 1, name: 'Postcard Trail' })
    await expect(logo.locator('.logo-line')).toHaveText(['Postcard', 'Trail'])
    await expect(logo).toHaveCSS('font-family', /^"Postcard Logo", "Postcard Serif"/)
    await expect(logo).toHaveCSS('text-transform', 'uppercase')
    const lineTops = await logo.locator('.logo-line').evaluateAll((lines) => lines.map((line) => line.getBoundingClientRect().top))
    expect(lineTops[1]).toBeGreaterThan(lineTops[0])

    // A computer (the 1280 × 720 of the test browser) gets the larger primary button.
    const play = page.locator('.title-play')
    expect((await play.boundingBox())?.height).toBe(64)
    const menu = page.locator('.title-menu button')
    await expect(play).toHaveText('Play · Easy')
    await expect(menu).toHaveText(['Levels', 'Daily challenge', 'Map', 'Collection', 'Settings', 'Shop · 0'])
    const playBox = await play.boundingBox()
    const menuBox = await page.locator('.title-menu').boundingBox()
    expect(menuBox!.y).toBeGreaterThan(playBox!.y)
    await expect(page.locator('.title .primary')).toHaveCount(1)
    await expect(page.locator('.title-progress li')).toHaveText(['postcards 0/20Postcards 0 of 20', 'collection 0/60Collection 0 of 60', '00 stars in total', 'streak 0 days'])
  })

  for (const [locale, streak] of [
    ['en', 'streak 0 days'],
    ['cs', 'série 0 dní'],
  ] as const) {
    test(`the six tiles with Shop last keep two columns (three on a low frame), and the progress two whole pairs per row down to 320 px in ${locale}`, async ({ page }) => {
      await seedStorage(page, { settings: { locale } })
      for (const size of [
        { width: 320, height: 568 },
        { width: 375, height: 812 },
        { width: 568, height: 320 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(size)
        await page.goto('/')
        await expect(page.locator('.title-play')).toBeVisible()
        const tiles = await page.locator('.title-menu button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON() as DOMRect))
        expect(tiles).toHaveLength(6)
        const [levels, daily, map, collection, settings, shop] = tiles
        expect(Math.abs(daily.top - levels.top)).toBeLessThan(1)
        if (size.height < 360) {
          // The smallest landscape frame sets three tiles in a row; Shop, the sixth, ends the second one.
          expect(Math.abs(map.top - levels.top)).toBeLessThan(1)
          expect(collection.top).toBeGreaterThan(levels.top)
          expect(Math.abs(settings.top - collection.top)).toBeLessThan(1)
        } else {
          expect(Math.abs(collection.top - map.top)).toBeLessThan(1)
          expect(map.top).toBeGreaterThan(levels.top)
          expect(Math.abs(settings.left - levels.left)).toBeLessThan(1)
          // Settings keeps one column's width: Shop, the sixth, stands beside it.
          expect(Math.abs(settings.width - levels.width)).toBeLessThan(1)
        }
        expect(Math.abs(shop.top - settings.top)).toBeLessThan(1)
        expect(shop.left).toBeGreaterThan(settings.left)
        const facts = await page.locator('.title-progress li').evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect))
        expect(Math.abs(facts[0].top - facts[1].top), `${size.width} × ${size.height}`).toBeLessThan(1)
        expect(Math.abs(facts[2].top - facts[3].top)).toBeLessThan(1)
        expect(facts[2].top).toBeGreaterThan(facts[0].top)
        // On a landscape screen the facts stand in the right column under the tiles, as in the mockup.
        if (size.width > size.height) expect(facts[0].left).toBeGreaterThanOrEqual(levels.left)
        // Each fact on one line, never broken inside, and none leaves the screen.
        for (const fact of await page.locator('.title-progress li').all()) {
          const lines = await fact.evaluate((item) => new Set([...item.getClientRects()].map((rect) => Math.round(rect.top))).size)
          expect(lines).toBe(1)
        }
        expect(Math.max(...facts.map((fact) => fact.right))).toBeLessThanOrEqual(size.width)
        await expect(page.locator('.title-progress li').nth(3)).toHaveText(streak)
        // Everything down to the progress is in view without scrolling, as in the mockup.
        await expect(page.locator('.title-progress')).toBeInViewport({ ratio: 1 })
      }
    })
  }

  test('the progress comes from the saved progress', async ({ page }) => {
    await seedStorage(page, {
      'legacy-postcards': ['london', 'paris', 'rome'],
      'legacy-stars': 4,
      'correct-questions': ['BER01', 'BER02', 'BER05', 'BER06'],
      games: { 'game-1': { level: 'easy', correct: 9 } },
      'daily-scores': { '2026-12-04': { correct: 3, questionCount: 5 }, '2026-12-05': { correct: 1, questionCount: 5 } },
      'route-migration': { formatNoticePending: false },
    })
    await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
    await openTitle(page)
    // Four postcards (three from the previous version, Berlin from two Easy answers), Berlin's silver stamp too.
    await expect(page.locator('.title-progress li .title-fact')).toHaveText(['postcards 4/20', 'collection 5/60', '7'])
    await expect(page.locator('.title-progress li').nth(3)).toHaveText('streak 2 days')
    await expect(page.locator('.title-progress')).toContainText('7 stars in total')
  })

  test('four daytime illustrations, a sunny harbour first, cross-fade in a loop of 6 s shots without naming a place', async ({ page }) => {
    await page.clock.install()
    await openTitle(page)
    const shots = page.locator('.title-scene .title-shot')
    const sources = () => shots.evaluateAll((images) => images.map((image) => new URL((image as HTMLImageElement).src).pathname))
    expect(await sources()).toEqual(['/title/CPH06.webp'])
    // Finished illustrations only: no drawing of the title's own.
    await expect(page.locator('.title-scene svg')).toHaveCount(0)
    await expect(shots.first()).toHaveClass(/is-shown/)
    await expect(shots.first()).toHaveCSS('animation-name', 'title-camera')
    await expect(shots.first()).toHaveCSS('animation-duration', '7.2s')
    await expect(shots.first()).toHaveCSS('transition-duration', '1.2s')
    // Each later illustration joins while the one before holds and takes over at the end of the hold, then the loop
    // returns to the harbour.
    for (const [index, stopId] of ['LIS08', 'LON10', 'ROM01', 'CPH06'].entries()) {
      await page.clock.runFor(3_000)
      if (index < 3) await expect.poll(sources).toEqual(['CPH06', 'LIS08', 'LON10', 'ROM01'].slice(0, index + 2).map((id) => `/title/${id}.webp`))
      await page.clock.runFor(3_000)
      await expect(page.locator('.title-shot.is-shown')).toHaveAttribute('src', new RegExp(`/title/${stopId}\\.webp$`))
      await expect(page.locator('.title-shot.is-shown')).toHaveCount(1)
    }
    for (const shot of await shots.all()) await expect(shot).toHaveAttribute('alt', '')
    await expect(page.getByRole('img', { name: /harbour with sailing ships/ })).toBeVisible()
    const named = await page.evaluate(() =>
      [document.body.innerText, ...[...document.querySelectorAll('[alt], [aria-label], title')].map((node) => node.getAttribute('alt') ?? node.getAttribute('aria-label') ?? node.textContent)].join(' '),
    )
    expect(named).not.toMatch(/nyhavn|bel[eé]m|tower bridge|colosseum/i)
  })

  test('on a desktop the picture fills the screen and the controls are centred on the plate at the right', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openTitle(page)
    const scene = (await page.locator('.title-scene').boundingBox())!
    const panel = (await page.locator('.title-panel').boundingBox())!
    const logo = (await page.locator('.title .logo').boundingBox())!
    expect(scene).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
    expect(panel.x).toBeGreaterThan(720)
    expect(Math.abs(logo.x + logo.width / 2 - (panel.x + panel.width / 2))).toBeLessThan(2)
  })

  test('in portrait the picture fills the screen and the plate with the logo and the controls sits at the bottom', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await openTitle(page)
    expect(await page.locator('.title-scene').boundingBox()).toEqual({ x: 0, y: 0, width: 375, height: 812 })
    const logo = (await page.locator('.title .logo').boundingBox())!
    const progress = (await page.locator('.title-progress').boundingBox())!
    // The upper part of the screen is picture only; the plate ends at the bottom edge with its padding.
    expect(logo.y).toBeGreaterThan(812 * 0.35)
    expect(812 - (progress.y + progress.height)).toBeLessThan(32)
  })

  test('Play keeps its amber on hover', async ({ page }) => {
    await openTitle(page)
    const play = page.locator('.title-play')
    const amber = await play.evaluate((node) => getComputedStyle(node).backgroundColor)
    await play.hover()
    await expect(play).toHaveCSS('background-color', amber)
  })

  test('in landscape the picture lies under the whole screen with the controls right of the logo, in portrait on its lower half', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await openTitle(page)
    let scene = (await page.locator('.title-scene').boundingBox())!
    let play = (await page.locator('.title-play').boundingBox())!
    const logo = (await page.locator('.title .logo').boundingBox())!
    expect(scene).toEqual({ x: 0, y: 0, width: 844, height: 390 })
    // The glass panel stands on the right; the logo is its first line, Play below it.
    expect(logo.x).toBeGreaterThan(844 / 2)
    expect(play.y).toBeGreaterThan(logo.y + logo.height)

    await page.setViewportSize({ width: 390, height: 844 })
    scene = (await page.locator('.title-scene').boundingBox())!
    play = (await page.locator('.title-play').boundingBox())!
    expect(scene).toEqual({ x: 0, y: 0, width: 390, height: 844 })
    expect(play.y).toBeGreaterThan(844 / 2)
  })
})

test('an illustration that has not loaded yet is not shown: the one on screen holds until it is ready', async ({ page }) => {
  await page.clock.install()
  let release = () => undefined as void
  await page.route('**/title/LIS08.webp', (route) => {
    release = () => void route.continue()
  })
  await openTitle(page)
  await page.clock.runFor(12_000)
  await expect(page.locator('.title-shot')).toHaveCount(1)
  await expect(page.locator('.title-shot.is-shown')).toHaveAttribute('src', /CPH06\.webp$/)
  release()
  await expect(page.locator('.title-shot')).toHaveCount(2)
  await page.clock.runFor(6_000)
  await expect(page.locator('.title-shot.is-shown')).toHaveAttribute('src', /LIS08\.webp$/)
})

/** The title as one still picture: only the harbour, without animation. */
async function expectStillTitle(page: Page) {
  const shots = page.locator('.title-scene .title-shot')
  await expect(shots).toHaveCount(1)
  await expect(shots).toHaveAttribute('src', /\/title\/CPH06\.webp$/)
  await expect(shots).toHaveCSS('animation-name', 'none')
  await expect(shots).toHaveCSS('opacity', '1')
  await expect(page.getByRole('img', { name: /^A sunny morning in a harbour/ })).toBeVisible()
}

test.describe('reduced motion from the system', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the title is one still picture', async ({ page }) => {
    await openTitle(page)
    await expectStillTitle(page)
  })
})

test('the "Reduce motion" setting makes the title one still picture and survives a reload', async ({ page }) => {
  await openTitle(page)
  await expect(page.locator('.title-shot').first()).toHaveCSS('animation-name', 'title-camera')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('switch', { name: 'Reduce motion' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expectStillTitle(page)
  await page.reload()
  await expectStillTitle(page)
})

test('the loading screen offers "Try again" when the entry script fails and reloads into the title', async ({ page }) => {
  await page.route('**/src/main.ts', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Postcard Trail' })).toBeVisible()
  await expect(page.getByText('The game could not load. Check your connection and try again.')).toBeVisible()
  const retry = page.getByRole('button', { name: 'Try again' })
  await expect(retry).toBeVisible()

  await page.unroute('**/src/main.ts')
  await retry.click()
  await expect(page.locator('.title-play')).toBeVisible()
  await expect(retry).toHaveCount(0)
})

test('a portal script blocked while the game starts does not show the load error', async ({ page }) => {
  // An ad blocker stops a portal SDK the adapter loads during init; the game runs on without it.
  await page.route('**/blocked-sdk.js', (route) => route.abort())
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState !== 'interactive') return
      const sdk = document.createElement('script')
      sdk.src = '/blocked-sdk.js'
      sdk.addEventListener('error', () => {
        Object.assign(window, { bootStateAfterBlockedSdk: document.getElementById('boot')?.dataset.state })
      })
      document.head.append(sdk)
    })
  })
  // The entry script waits until the SDK has failed, so the failure lands while the loading screen is up.
  await page.route('**/src/main.ts', async (route) => {
    await page.waitForFunction(() => 'bootStateAfterBlockedSdk' in window)
    await route.continue()
  })
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { bootStateAfterBlockedSdk: string }).bootStateAfterBlockedSdk)).toBe('loading')
})

test.describe('settings', () => {
  test('settings has ×, Home and every option, and × returns focus to Settings', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    const dialog = page.getByRole('dialog', { name: 'Settings' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Home' })).toBeVisible()
    await expect(dialog.getByRole('group', { name: 'Language' }).getByRole('button')).toHaveText(['English', 'Čeština'])
    await expect(dialog.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
    for (const name of ['Sound', 'Music', 'Vibration']) await expect(dialog.getByRole('switch', { name })).toBeChecked()
    for (const name of ['Reduce motion', 'Untimed']) await expect(dialog.getByRole('switch', { name })).not.toBeChecked()
    await expect(dialog.getByRole('switch', { name: 'Untimed' })).toHaveAccessibleDescription('Applies from your next new game.')

    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
  })

  test('Home closes settings onto the title', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Home' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
  })

  test('every change is saved and survives a reload', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    for (const name of ['Sound', 'Music', 'Vibration', 'Reduce motion', 'Untimed']) {
      const toggle = page.getByRole('switch', { name })
      const before = await toggle.getAttribute('aria-checked')
      await toggle.click()
      await expect(page.getByRole('switch', { name })).not.toHaveAttribute('aria-checked', before!)
      await expect(page.getByRole('switch', { name })).toBeFocused()
    }
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), storageKey('settings'))
    expect(saved.data).toMatchObject({ soundEnabled: false, musicEnabled: false, vibrationEnabled: false, reducedMotion: true, untimed: true })

    await page.reload()
    await page.getByRole('button', { name: 'Settings' }).click()
    for (const name of ['Sound', 'Music', 'Vibration']) await expect(page.getByRole('switch', { name })).not.toBeChecked()
    for (const name of ['Reduce motion', 'Untimed']) await expect(page.getByRole('switch', { name })).toBeChecked()
  })

  test('Čeština translates the title and settings at once and stays after a reload', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Čeština' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
    const dialog = page.getByRole('dialog', { name: 'Nastavení' })
    await expect(dialog.getByRole('button', { name: 'Čeština' })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.getByRole('button', { name: 'Čeština' })).toBeFocused()
    await expect(dialog.getByRole('button', { name: 'Zavřít' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Úvod' })).toBeVisible()
    for (const name of ['Zvuk', 'Vibrace', 'Bez animací', 'Bez časového limitu']) await expect(dialog.getByRole('switch', { name })).toBeVisible()
    await expect(dialog.getByRole('switch', { name: 'Bez časového limitu' })).toHaveAccessibleDescription('Platí od příští nové hry.')

    await dialog.getByRole('button', { name: 'Zavřít' }).click()
    await expect(page.getByRole('button', { name: 'Nastavení' })).toBeFocused()
    await expect(page.locator('.title-menu button')).toHaveText(['Úrovně', 'Denní výzva', 'Mapa', 'Sbírka', 'Nastavení', 'Obchod · 0'])
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.locator('.title-progress li')).toHaveText(['pohlednice 0/20Pohlednice 0 z 20', 'sbírka 0/60Sbírka 0 z 60', '00 hvězd celkem', 'série 0 dní'])

    await page.reload()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  })

  test('the settings dialog keeps focus inside with Tab and Shift+Tab and closes on Escape', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog')
    const close = dialog.getByRole('button', { name: 'Close' })
    const untimed = dialog.getByRole('switch', { name: 'Untimed' })
    const home = dialog.getByRole('button', { name: 'Home' })
    await expect(close).toBeFocused()

    // The head reads the name, Home, then ×: Shift+Tab from × goes to Home, and from Home round to the last switch.
    await page.keyboard.press('Shift+Tab')
    await expect(home).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(untimed).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(home).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(close).toBeFocused()
    for (let step = 0; step < 16; step += 1) {
      await page.keyboard.press('Tab')
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
  })
})

test.describe('sound', () => {
  test.beforeEach(async ({ page }) => {
    // Web Audio is the platform's external API; the fake records what the game asks of it.
    await page.addInitScript(() => {
      const log = { created: 0, resumes: 0, masterLevels: [] as number[], oscillators: 0 }
      Object.assign(window, { audioLog: log })
      class FakeAudioContext {
        state = 'suspended'
        currentTime = 0
        destination = {}
        constructor() {
          log.created += 1
        }
        createGain() {
          return {
            connect() {},
            gain: { setValueAtTime: (value: number) => log.masterLevels.push(value), cancelScheduledValues() {}, linearRampToValueAtTime() {} },
          }
        }
        createOscillator() {
          log.oscillators += 1
          return { type: 'sine', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} }
        }
        resume() {
          log.resumes += 1
          return Promise.resolve()
        }
      }
      Object.assign(window, { AudioContext: FakeAudioContext })
    })
  })

  type AudioLog = { created: number; resumes: number; masterLevels: number[]; oscillators: number }
  const audioLog = (page: Page) => page.evaluate(() => (window as unknown as { audioLog: AudioLog }).audioLog)

  test('audio unlocks on every click and keydown, not on pointerdown, and the title stays silent', async ({ page }) => {
    await openTitle(page)
    const collection = (await page.getByRole('button', { name: 'Collection' }).boundingBox())!
    await page.mouse.move(collection.x + collection.width / 2, collection.y + collection.height / 2)
    await page.mouse.down()
    expect(await audioLog(page)).toMatchObject({ created: 0, resumes: 0 })
    await page.mouse.up()
    expect(await audioLog(page)).toMatchObject({ created: 1, resumes: 1 })
    await page.keyboard.press('Shift')
    expect((await audioLog(page)).resumes).toBe(2)
    // The collection opened by that click; its × leads back to the silent title.
    await page.getByRole('button', { name: 'Close' }).click()
    expect((await audioLog(page)).resumes).toBe(3)
    await expect(page.locator('.title-play')).toBeVisible()
    expect((await audioLog(page)).oscillators).toBe(0)
  })

  test('turning the sound off reaches the feedback at once', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    expect((await audioLog(page)).masterLevels.at(-1)).toBeGreaterThan(0)
    await page.getByRole('switch', { name: 'Sound' }).click()
    expect((await audioLog(page)).masterLevels.at(-1)).toBe(0)
    await page.getByRole('switch', { name: 'Sound' }).click()
    expect((await audioLog(page)).masterLevels.at(-1)).toBeGreaterThan(0)
    expect((await audioLog(page)).oscillators).toBe(0)
  })
})

test('the development build exposes the recorded events for tests', async ({ page }) => {
  await openTitle(page)
  const events = await page.evaluate(() => (window as unknown as { __postcardTrail: { recordedEvents(): unknown[] } }).__postcardTrail.recordedEvents())
  expect(events).toEqual([])
})

test.describe('unavailable storage', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage is blocked.', 'SecurityError')
        },
      })
    })
  })

  test('the game runs and shows the notice once, above the controls', async ({ page }) => {
    await openTitle(page)
    const notice = page.getByRole('status').filter({ hasText: 'This browser is not saving the game.' })
    await expect(notice).toBeVisible()
    await expectUsableLayout(page)
    const noticeBox = (await notice.boundingBox())!
    const sceneBox = (await page.locator('.title').boundingBox())!
    expect(noticeBox.y + noticeBox.height).toBeLessThanOrEqual(sceneBox.y)

    await notice.getByRole('button', { name: 'Close the notice' }).click()
    await expect(notice).toHaveCount(0)

    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('switch', { name: 'Sound' }).click()
    await expect(page.getByRole('switch', { name: 'Sound' })).not.toBeChecked()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.getByText('This browser is not saving the game.')).toHaveCount(0)
  })

  test('the open notice follows a switch to Čeština', async ({ page }) => {
    await openTitle(page)
    await expect(page.getByText('This browser is not saving the game.')).toBeVisible()
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Čeština' }).click()
    await page.getByRole('button', { name: 'Zavřít', exact: true }).click()
    const notice = page.getByRole('status').filter({ hasText: 'Prohlížeč hru neukládá.' })
    await expect(notice).toBeVisible()
    await expect(page.getByText('This browser is not saving the game.')).toHaveCount(0)
    await notice.getByRole('button', { name: 'Zavřít upozornění' }).click()
    await expect(notice).toHaveCount(0)
  })
})

test('a focused button shows a white outline on a dark ink ring (STYLE § Paleta, fokus)', async ({ page }) => {
  await openTitle(page)
  await page.keyboard.press('Tab')
  const focused = page.locator(':focus')
  await expect(focused).toHaveCSS('outline-style', 'solid')
  await expect(focused).toHaveCSS('outline-color', 'rgb(255, 255, 255)')
  await expect(focused).toHaveCSS('outline-width', '4px')
  // The ring is the button's ledge and, around the outline, 9 px of --ink-deep.
  await expect(focused).toHaveCSS('box-shadow', /rgb\(5, 17, 28\) 0px 0px 0px 9px$/)
})

/** True when the whole box lies inside the viewport and inside every clipping ancestor, without scrolling. */
async function wholeInView(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect()
      let clip = { top: 0, left: 0, bottom: innerHeight, right: innerWidth }
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflowY === 'visible') continue
        const rect = parent.getBoundingClientRect()
        clip = { top: Math.max(clip.top, rect.top), left: Math.max(clip.left, rect.left), bottom: Math.min(clip.bottom, rect.bottom), right: Math.min(clip.right, rect.right) }
      }
      const inside = box.top >= clip.top - 0.5 && box.left >= clip.left - 0.5 && box.bottom <= clip.bottom + 0.5 && box.right <= clip.right + 0.5
      return inside ? 'whole' : `${node.className} "${node.textContent?.trim().slice(0, 30)}" is cut`
    }),
  )
}

const titleParts = '.title-play, .title-menu button, .title-progress'

/**
 * The sizes are px (STYLE § Typografie), so a root font size no longer scales them. A browser zoom of 200 % shows the
 * page in half the CSS pixels, which is what this does.
 */
async function zoomTo200(page: Page) {
  const size = page.viewportSize()!
  await page.setViewportSize({ width: Math.round(size.width / 2), height: Math.round(size.height / 2) })
}

/** Every matching part, scrolled to in turn, lies whole in view: nothing is out of reach where a panel scrolls. */
async function expectEachWholeWhenScrolledTo(page: Page, selector: string) {
  const parts = page.locator(selector)
  for (let index = 0; index < (await parts.count()); index += 1) {
    await parts.nth(index).scrollIntoViewIfNeeded()
    expect((await wholeInView(page, selector))[index]).toBe('whole')
  }
}

test.describe('short landscape screens show the whole title, and settings scroll to every switch', () => {
  for (const locale of ['en', 'cs'] as const) {
    for (const size of [
      { width: 568, height: 320 },
      { width: 640, height: 360 },
    ]) {
      test(`title at ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
        await seedStorage(page, { settings: { locale } })
        await page.setViewportSize(size)
        await page.goto('/')
        await expect(page.locator('.title-play')).toBeVisible()
        for (const state of await wholeInView(page, titleParts)) expect(state).toBe('whole')
      })
    }

    test(`settings at 568 × 320 in ${locale}`, async ({ page }) => {
      await seedStorage(page, { settings: { locale } })
      await page.setViewportSize({ width: 568, height: 320 })
      await page.goto('/')
      await page.locator('[data-focus-id="title-settings"]').click()
      await expect(page.getByRole('dialog')).toBeVisible()
      // The window body scrolls with the has-more signal (STYLE § Obrazovky mimo hru); every control can be scrolled to.
      await expect(page.locator('dialog .window-body')).toHaveClass(/has-more/)
      await expectEachWholeWhenScrolledTo(page, 'dialog .window-body button, dialog .setting-note')
    })
  }

  test.describe('with the storage notice', () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('Storage is blocked.', 'SecurityError')
          },
        })
      })
    })

    for (const locale of ['en', 'cs'] as const) {
      for (const size of [
        { width: 568, height: 320 },
        { width: 640, height: 360 },
      ]) {
        test(`title at ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
          await page.setViewportSize(size)
          await openTitle(page)
          // Nothing is saved, so the language is switched in the settings as a player would.
          if (locale === 'cs') {
            await page.getByRole('button', { name: 'Settings' }).click()
            await page.getByRole('button', { name: 'Čeština' }).click()
            await page.getByRole('button', { name: 'Zavřít', exact: true }).click()
            await expect(page.getByRole('dialog')).toHaveCount(0)
          }
          await expect(page.getByText(locale === 'en' ? 'This browser is not saving the game.' : 'Prohlížeč hru neukládá.')).toBeVisible()
          // The notice takes a part of a low frame, so the panel scrolls on its own (STYLE § Úvod): it says so with the
          // has-more signal, and every part is whole once it is scrolled to. Closing the settings gave the focus back to
          // their button, which scrolls the panel to its end; the signal is asked for at the start, where content is cut.
          await page.locator('.title-panel').evaluate((panel) => panel.scrollTo(0, 0))
          await expect(page.locator('.title-panel')).toHaveClass(/has-more/)
          await expectUsableLayout(page)
          await expectEachWholeWhenScrolledTo(page, titleParts)
        })
      }
    }
  })
})

test.describe('the has-more signal on the title panel with the storage notice', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage is blocked.', 'SecurityError')
        },
      })
    })
  })

  test('title at 568 × 320 fades the panel edge exactly while content is cut below it', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await openTitle(page)
    await expect(page.getByText('This browser is not saving the game.')).toBeVisible()
    const panel = page.locator('.title-panel')
    const contentCut = () =>
      panel.evaluate((node) => {
        const visibleBottom = node.getBoundingClientRect().top + node.clientTop + node.clientHeight
        return [...node.children].some((child) => child.getBoundingClientRect().bottom - visibleBottom > 1)
      })
    expect(await contentCut()).toBe(true)
    await expect(panel).toHaveClass(/has-more/)
    await expectUsableLayout(page)

    await panel.evaluate((node) => node.scrollTo({ top: node.scrollHeight }))
    await expect(panel).not.toHaveClass(/has-more/)
    for (const state of await wholeInView(page, '.title-progress')) expect(state).toBe('whole')
  })

  test('at 568 × 320 Tab brings every button of the panel above the fade', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await openTitle(page)
    const panel = page.locator('.title-panel')
    await expect(panel).toHaveClass(/has-more/)
    const buttons = panel.locator('button')
    await buttons.first().focus()
    const count = await buttons.count()
    for (let index = 0; index < count; index += 1) {
      if (index > 0) await page.keyboard.press('Tab')
      await expect(buttons.nth(index)).toBeFocused()
      // How far the button reaches into the faded strip; at the end of the scroll there is none.
      await expect
        .poll(
          () =>
            panel.evaluate((node) => {
              const fade = node.classList.contains('has-more') ? parseFloat(getComputedStyle(node).getPropertyValue('--more-fade')) : 0
              const button = document.activeElement as HTMLElement
              return button.getBoundingClientRect().bottom - (node.getBoundingClientRect().bottom - fade)
            }),
          { message: `button ${index + 1}` },
        )
        .toBeLessThanOrEqual(0)
    }
  })

  test('overflow made only of the panel padding does not fade the edge', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openTitle(page)
    const panel = page.locator('.title-panel')
    await expect(panel).not.toHaveClass(/has-more/)
    await page.addStyleTag({ content: '.title-panel { padding-bottom: 20rem; }' })
    await expect.poll(() => panel.evaluate((node) => node.scrollHeight > node.clientHeight + 1)).toBe(true)
    for (const state of await wholeInView(page, titleParts)) expect(state).toBe('whole')
    await expect(panel).not.toHaveClass(/has-more/)
    await expectUsableLayout(page)
  })

  test('the layout check still demands the signal when content is cut', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await openTitle(page)
    const panel = page.locator('.title-panel')
    await expect(panel).toHaveClass(/has-more/)
    await panel.evaluate((node) => node.classList.remove('has-more'))
    await expect(expectUsableLayout(page)).rejects.toThrow(/hides content below without the has-more signal/)
  })
})

test('settings float as a rounded window over the Poki 836 × 470 frame', async ({ page }) => {
  await page.setViewportSize({ width: 836, height: 470 })
  await openTitle(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveCSS('border-top-left-radius', '28px')
  const box = (await dialog.boundingBox())!
  expect(box.height).toBeLessThan(470)
  expect(box.y).toBeGreaterThan(0)
})

for (const size of [
  { width: 1031, height: 580 },
  { width: 1440, height: 900 },
]) {
  test(`settings content starts at the name in the sheet head at ${size.width} × ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toHaveCSS('border-top-left-radius', '28px')
    const titleLeft = (await dialog.locator('.sheet-title').boundingBox())!.x
    const contentLefts = await dialog.locator('.section-heading, .setting-choices, .setting-group').evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().left))
    for (const left of contentLefts) expect(Math.abs(left - titleLeft)).toBeLessThanOrEqual(2)
  })
}

test.describe('large text', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('at 200 % text the menu stacks so no label spills out of its tile, and the cut edge shows more below', async ({ page }) => {
    await openTitle(page)
    await zoomTo200(page)
    await expect
      .poll(() => page.locator('.title-menu button').evaluateAll((buttons) => buttons.filter((button) => button.scrollWidth > button.clientWidth + 1).length))
      .toBe(0)
    const columns = await page.locator('.title-menu').evaluate((menu) => getComputedStyle(menu).gridTemplateColumns.split(' ').length)
    expect(columns).toBe(1)
    await expect(page.locator('.screen')).toHaveClass(/has-more/)
    await expectUsableLayout(page)
  })
})

for (const locale of ['en', 'cs'] as const) {
  for (const size of layoutSizes) {
    test(`title and settings fit ${size.width} × ${size.height} in ${locale}`, async ({ page }) => {
      await seedStorage(page, { settings: { locale } })
      await page.setViewportSize(size)
      await page.goto('/')
      const settings = page.getByRole('button', { name: locale === 'en' ? 'Settings' : 'Nastavení' })
      await expect(settings).toBeVisible()
      await expectUsableLayout(page)
      await settings.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expectUsableLayout(page)
    })
  }
}

test.describe('touch phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test('settings open and close by tap', async ({ page }) => {
    await openTitle(page)
    await page.getByRole('button', { name: 'Settings' }).tap()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectUsableLayout(page)
    await page.getByRole('button', { name: 'Close' }).tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

for (const [locale, notice, play] of [
  ['en', 'The game has a new format. Your postcards and stars stay.', 'Play · Easy'],
  ['cs', 'Hra má nový formát. Pohlednice a hvězdy zůstávají.', 'Hrát · Lehká'],
] as const) {
  test(`a route save with a route in progress migrates once and the title tells the new format until it is closed in ${locale}`, async ({ page }) => {
    const route = readRoute('paris')
    await seedStorage(page, {
      settings: { locale },
      progress: { completedCityIds: ['paris'], bestStars: { paris: 2 }, postcardCityIds: ['paris'] },
      // A Paris run of the route era, saved at its first stop.
      'active-run': {
        ownerTabId: 'old-tab',
        run: {
          runId: 'old-run',
          mode: 'city',
          cityId: 'paris',
          daily: null,
          ...initialPlayState(
            route.stops.map((stop, index) => ({ stopId: stop.id, routeStopNumber: index + 1, timeLimitMs: 25_000, choiceIds: stop.choices.map((choice) => choice.id), correctChoiceId: stop.correctChoiceId })),
            false,
          ),
        },
      },
    })
    await page.goto('/')
    const bar = page.getByRole('status').filter({ hasText: notice })
    await expect(bar).toBeVisible()
    await expect(page.locator('.title-play')).toHaveText(play)
    await expect(page.locator('.title-progress li .title-fact')).toHaveText([locale === 'en' ? 'postcards 1/20' : 'pohlednice 1/20', locale === 'en' ? 'collection 1/60' : 'sbírka 1/60', '2'])
    await page.reload()
    await expect(bar).toBeVisible()
    await bar.getByRole('button').click()
    await expect(bar).toHaveCount(0)
    await expect(page.locator('.title-play')).toBeFocused()
    await page.reload()
    await expect(page.locator('.title-play')).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('postcard-trail:unlocked-levels') ?? 'null').data)).toEqual(['easy', 'hard', 'expert'])
  })
}
