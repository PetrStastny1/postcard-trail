import { expect, test, type Page } from '@playwright/test'
import { catalog, continueGame, correctChoice, expectState, levelGame, seedGame, seedStorage, seededStops } from './game.ts'
import { layoutSizes } from './layout.ts'
import { continueToSummary, levelGameBeforeLastNext } from './screens.ts'

// The daytime harbour (docs/design/README.md): variant B of the style variants in a light morning palette.

const settingsIn = (locale: 'en' | 'cs') => ({ locale, soundEnabled: false, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] })
/** A player with postcards, a silver stamp and a complete card in Rome. */
const progress = {
  'legacy-postcards': ['london', 'paris', 'rome'],
  'correct-questions': ['ROM02', 'ROM03', 'ROM05', 'ROM06', 'ROM09', 'ROM10', 'P05', 'P06'],
  'played-questions': ['PAR03', 'ROM02', 'ROM03', 'ROM05', 'ROM06', 'ROM09', 'ROM10', 'P05', 'P06'],
  'unlocked-levels': ['easy', 'hard', 'expert'],
  'route-migration': { formatNoticePending: false },
}

/** Relative luminance of a computed `rgb()` colour. */
async function luminanceOf(page: Page, selector: string, property: 'backgroundColor' | 'borderTopColor' = 'backgroundColor') {
  return page.locator(selector).first().evaluate((node, property) => {
    const [r, g, b] = (getComputedStyle(node)[property].match(/[\d.]+/g) ?? []).map(Number)
    const channel = (value: number) => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
  }, property)
}

/** The game's scene frame (variant B): rounded corners and a white ring of 3 px, over a shadow that lifts it off the backdrop. */
async function expectSceneRing(page: Page, selector: string) {
  const look = await page.locator(selector).first().evaluate((node) => {
    const style = getComputedStyle(node)
    return { radius: parseFloat(style.borderTopLeftRadius), shadow: style.boxShadow }
  })
  expect(look.radius, selector).toBeGreaterThanOrEqual(20)
  expect(look.shadow, selector).toContain('rgba(255, 255, 255, 0.9) 0px 0px 0px 3px')
}

/** The scene of the premium game screen (docs/design/approved-premium/): a postcard with a cream paper mat round it. */
async function expectPostcard(page: Page, selector: string) {
  const look = await page.locator(selector).first().evaluate((node) => {
    const style = getComputedStyle(node)
    return { radius: parseFloat(style.borderTopLeftRadius), shadow: style.boxShadow }
  })
  expect(look.radius, selector).toBeGreaterThanOrEqual(2)
  expect(look.shadow, selector).toMatch(/rgb\(251, 243, 226\) 0px 0px 0px (7|10)px/)
}

/** A postcard or scene in a window (STYLE § Mapa a detail města): a white ring of 3 px, a hairline and a soft shadow, no gold line or mat. */
async function expectWhiteRing(page: Page, selector: string) {
  const frames = page.locator(selector)
  await expect(frames.first()).toBeVisible()
  for (const frame of await frames.all()) {
    const look = await frame.evaluate((node) => {
      const style = getComputedStyle(node)
      return { line: parseFloat(style.borderTopWidth), mat: parseFloat(style.paddingTop), radius: parseFloat(style.borderTopLeftRadius), shadow: style.boxShadow }
    })
    expect(look, selector).toMatchObject({ line: 0, mat: 0 })
    expect(look.radius, selector).toBeGreaterThanOrEqual(18)
    // The ring takes the paper of the premium look (--sheet).
    expect(look.shadow, selector).toContain('rgb(251, 243, 225) 0px 0px 0px 3px')
  }
}

test('the headings font, Source Serif 4, is served with the game in SemiBold to Bold, carries Czech letters and nothing is fetched from a font service', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1')) outside.push(request.url())
  })
  await seedStorage(page, { settings: settingsIn('cs') })
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const font = await page.evaluate(async () => {
    const faces = [...document.fonts].filter((face) => face.family === 'Postcard Serif')
    await Promise.all(faces.map((face) => face.load()))
    // A letter the font lacks falls back to monospace and keeps its monospace width; one it draws has its own width.
    const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D
    const width = (letter: string, family: string) => {
      context.font = `600 48px ${family}`
      return context.measureText(letter).width
    }
    const czech = [...'ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýž']
    return {
      faces: faces.map((face) => ({ status: face.status, weight: face.weight })),
      missing: czech.filter((letter) => width(letter, '"Postcard Serif", monospace') === width(letter, 'monospace')),
      // The check itself: a letter outside the font's subset (Cyrillic) does fall back.
      fallback: width('Ж', '"Postcard Serif", monospace') === width('Ж', 'monospace'),
    }
  })
  expect(font).toEqual({ faces: [{ status: 'loaded', weight: '600 700' }], missing: [], fallback: true })
  // The logo has the same file under a name with a block period, so it is never shown in a fallback face (STYLE § Úvod).
  await expect(page.locator('.title .logo')).toHaveCSS('font-family', /^"Postcard Logo", "Postcard Serif"/)
  // Desktop Linux has a set of its own (tokens.css); the browser runs on the same system as the test.
  const systemSans =
    process.platform === 'linux'
      ? '"Liberation Sans", Arial, "Noto Sans", Ubuntu, Cantarell, system-ui, sans-serif'
      : 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Ubuntu, sans-serif'
  await page.locator('[data-focus-id="title-levels"]').click()
  // The name of a screen and of a level stand in the engraved serif of the premium look (premium-pages.css).
  await expect(page.locator('.window-title')).toHaveCSS('font-family', /^"Premium Display"/)
  await expect(page.locator('.level-name').first()).toHaveCSS('font-family', /^"Premium Display"/)
  // Text that is read and pressed stays in the system sans.
  await expect(page.locator('.level-play').first()).toHaveCSS('font-family', systemSans)
  expect(outside).toEqual([])
})

test('every text in the serif, on every screen that has one, is SemiBold or heavier', async ({ page }) => {
  await seedStorage(page, { settings: settingsIn('cs'), ...progress })
  await seedGame(page, levelGameBeforeLastNext(4))
  await page.clock.install({ time: new Date('2026-12-05T08:00:00Z') })
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  const found = new Map<string, number>()
  const collect = async () => {
    const texts = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((node) => /^"(Postcard (Serif|Logo)|Premium Display)"/.test(getComputedStyle(node).fontFamily) && node.checkVisibility())
        .filter((node) => [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim()))
        .map((node) => ({ name: node.classList[0] ?? `${node.parentElement?.classList[0]} ${node.localName}`, weight: Number(getComputedStyle(node).fontWeight) })),
    )
    for (const { name, weight } of texts) found.set(name, Math.min(weight, found.get(name) ?? weight))
  }
  const open = async (focusId: string) => {
    await page.locator(`[data-focus-id="${focusId}"]`).click()
    await expect(page.locator('.window-home').last()).toBeVisible()
    await collect()
  }
  await collect()
  await open('title-levels')
  await page.locator('[data-focus-id="level-hard"]').click()
  await expect(page.locator('dialog[open] .game-change')).toBeVisible()
  await collect()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await open('title-settings')
  await page.keyboard.press('Escape')
  await open('title-map')
  await page.locator('.city-row').first().click()
  await expect(page.locator('dialog[open] .city-score')).toBeVisible()
  await collect()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await open('title-collection')
  await page.keyboard.press('Escape')
  await open('title-daily')
  await page.keyboard.press('Escape')
  await page.locator('.title-play').click()
  await page.getByRole('dialog').locator('.sheet-body .primary').click()
  await expectState(page, 'result')
  await collect()
  // The city in the bar left the serif for the system font (STYLE § Typografie), but keeps the heavy weight that held
  // its strokes in the serif.
  const city = await page.locator('.play-city').evaluate((node) => ({ family: getComputedStyle(node).fontFamily, weight: Number(getComputedStyle(node).fontWeight) }))
  expect(city.weight, 'play-city').toBeGreaterThanOrEqual(600)
  expect(city.family).not.toContain('Postcard Serif')
  await page.locator('.next').click()
  await expect(page.locator('.summary-score-value')).toBeVisible()
  await collect()

  expect([...found.keys()].sort()).toEqual(
    expect.arrayContaining([
      'logo-line',
      'level-name',
      'sheet-title',
      'map-dot-number',
      'city-score strong',
      'collection-count',
      'postcard-name',
      'daily-calendar-day',
      'daily-heading',
      'choice-key',
      'summary-score-value',
    ]),
  )
  for (const [name, weight] of found) expect(weight, name).toBeGreaterThanOrEqual(600)
})

test('every surface is light: the ground, the bars, the plate of the title, the flight and the enlarged scene', async ({ page }) => {
  await seedStorage(page, { settings: settingsIn('en') })
  await seedGame(page, levelGame())
  await page.goto('/?ad=cancelled')
  await expect(page.locator('.title-play')).toBeVisible()
  expect(await luminanceOf(page, 'body')).toBeGreaterThan(0.8)
  await continueGame(page)
  await expectState(page, 'question')
  // The route lies on the parchment strip of the premium screen; its pill is light paper.
  expect(await luminanceOf(page, '.play-pill')).toBeGreaterThan(0.7)
  await page.locator('.scene-frame .zoom-button').click()
  // The enlarged scene sits on a dark scrim over the blurred game; its bar is made of light glass chips.
  expect(await luminanceOf(page, 'dialog[open] .window-bar-glass .window-title')).toBeGreaterThan(0.8)
  await page.keyboard.press('Escape')
  await correctChoice(page, seededStops[0]).click()
  await page.locator('.next').click()
  await expect(page.locator('.flight')).toBeVisible()
  expect(await page.locator('.flight').evaluate((flight) => getComputedStyle(flight).backgroundColor)).toBe('rgb(207, 226, 240)')
})

test('every illustration hangs in its frame: game, result, enlarged scene, city detail and question from the map in a white ring, the collection card without one', async ({ page }) => {
  await seedStorage(page, { settings: settingsIn('en'), ...progress })
  await seedGame(page, levelGame())
  await page.goto('/?ad=cancelled')
  await continueGame(page)
  await expectState(page, 'question')
  await expectPostcard(page, '.scene-frame')
  await correctChoice(page, seededStops[0]).click()
  await expectState(page, 'result')
  await expectPostcard(page, '.scene-frame')
  await page.locator('.scene-frame .zoom-button').click()
  await expectSceneRing(page, 'dialog[open] .zoom-art')
  await page.keyboard.press('Escape')
  await page.locator('[data-focus-id="play-leave"]').click()

  await page.locator('[data-focus-id="title-map"]').click()
  await page.locator('.city-row').first().click()
  await expectWhiteRing(page, 'dialog[open] .city-detail-art .postcard-art')
  await page.locator('[data-focus-id="tile-PAR03"]').click()
  await expectWhiteRing(page, 'dialog[open] .review-scene .postcard-art')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  await page.locator('[data-focus-id="title-collection"]').click()
  // STYLE § Sbírka: the picture fills a 3 : 2 place with corners of 14 px at the top of its card, without a line or a mat.
  await expect(page.locator('.postcard-card .postcard-art').first()).toBeVisible()
  for (const card of await page.locator('.postcard-card:has(.postcard-art)').all()) {
    const look = await card.evaluate((node) => {
      const frame = node.querySelector('.postcard-frame') as HTMLElement
      const art = node.querySelector('.postcard-art') as HTMLElement
      const [cardBox, frameBox, artBox, nameBox] = [node, frame, art, node.querySelector('.postcard-name') as HTMLElement].map((part) => part.getBoundingClientRect())
      const style = getComputedStyle(art)
      return {
        line: parseFloat(style.borderTopWidth),
        mat: parseFloat(style.paddingTop),
        corners: getComputedStyle(frame).borderTopLeftRadius,
        clipped: getComputedStyle(frame).overflow,
        edges: [frameBox.left - cardBox.left, cardBox.right - frameBox.right, frameBox.top - cardBox.top].map(Math.round),
        filled: Math.abs(artBox.width - frameBox.width) < 1 && Math.abs(artBox.height - frameBox.height) < 1,
        aboveName: frameBox.bottom <= nameBox.top,
      }
    })
    expect(look).toEqual({ line: 0, mat: 0, corners: '14px', clipped: 'hidden', edges: [10, 10, 10], filled: true, aboveName: true })
  }
})

test('the summary shows its new pieces as stickers with a perforated stamp (STYLE § Materiály)', async ({ page }) => {
  await seedStorage(page, { settings: settingsIn('en') })
  // Paris's second right Easy answer comes in this game, so its postcard is new in the summary.
  await seedGame(page, levelGameBeforeLastNext(6), { 'correct-questions': ['PAR03'] })
  await page.goto('/')
  await continueToSummary(page)
  const sticker = page.locator('.summary-gain').first()
  await expect(sticker).toBeVisible()
  const look = await sticker.evaluate((node) => {
    const style = getComputedStyle(node)
    const stamp = getComputedStyle(node.querySelector('.summary-stamp') as Element)
    return { face: style.backgroundColor, ring: style.boxShadow, mask: stamp.maskImage || stamp.webkitMaskImage }
  })
  expect(look.face).toBe('rgb(251, 243, 225)')
  expect(look.ring).toContain('rgb(255, 200, 61)')
  expect(look.mask).toContain('radial-gradient')
})

for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]) {
  test(`on a computer at ${size.width} × ${size.height} the panel beside the scene is large: question, choices, actions`, async ({ page }) => {
    await page.setViewportSize(size)
    await seedStorage(page, { settings: settingsIn('cs') })
    await seedGame(page, levelGame())
    await page.goto('/?ad=cancelled')
    await expect(page.locator('.title-play')).toHaveCSS('min-height', '64px')
    await continueGame(page)
    await expectState(page, 'question')
    const sizes = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect() as DOMRect
      const font = (selector: string) => parseFloat(getComputedStyle(document.querySelector(selector) as Element).fontSize)
      return {
        question: font('.question'),
        choice: font('.choice'),
        choiceHeight: Math.min(...[...document.querySelectorAll('.choice')].map((choice) => choice.getBoundingClientRect().height)),
        lifeline: box('.lifeline').height,
        stake: font('.stake'),
        bar: font('.play-city'),
      }
    })
    expect(sizes.question).toBeGreaterThanOrEqual(26)
    expect(sizes.choice).toBeGreaterThanOrEqual(19)
    expect(sizes.choiceHeight).toBeGreaterThanOrEqual(64)
    expect(sizes.lifeline).toBeGreaterThanOrEqual(56)
    expect(sizes.stake).toBeGreaterThanOrEqual(16)
    expect(sizes.bar).toBeGreaterThanOrEqual(20)
    await correctChoice(page, seededStops[0], 'cs').click()
    await expect(page.locator('.next')).toHaveCSS('min-height', '64px')
  })
}

test('a phone keeps the compact sizes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seedGame(page, levelGame())
  await page.goto('/?ad=cancelled')
  await continueGame(page)
  await expectState(page, 'question')
  // The enamel choices of the premium screen: 18 px engraved serif (16 px in the compact forms), at least 44 px high.
  await expect(page.locator('.choice').first()).toHaveCSS('font-size', '18px')
  await expect(page.locator('.choice').first()).toHaveCSS('min-height', '44px')
})

for (const locale of ['en', 'cs'] as const) {
  test(`capitals in a button never wrap to a second line, at every size in ${locale}`, async ({ page }) => {
    await seedStorage(page, { settings: settingsIn(locale), 'route-migration': { formatNoticePending: false } })
    const wrapped: string[] = []
    const check = async (where: string) => {
      const found = await page.evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((button) => getComputedStyle(button).textTransform === 'uppercase' && button.checkVisibility())
          .filter((button) => {
            const range = document.createRange()
            range.selectNodeContents(button)
            return new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top))).size > 1
          })
          .map((button) => button.textContent ?? ''),
      )
      wrapped.push(...found.map((text) => `${where}: ${text}`))
    }
    for (const size of layoutSizes) {
      await page.setViewportSize(size)
      await page.goto('/')
      await expect(page.locator('.title-play')).toBeVisible()
      await check(`title ${size.width} × ${size.height}`)
      for (const screen of ['title-levels', 'title-map', 'title-collection', 'title-daily']) {
        await page.locator(`[data-focus-id="${screen}"]`).click()
        await expect(page.locator('.window-home')).toBeVisible()
        await check(`${screen} ${size.width} × ${size.height}`)
        await page.keyboard.press('Escape')
      }
    }
    expect(wrapped).toEqual([])
  })
}

test('at 375 px the summary keeps the side margin of every window', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seedGame(page, levelGameBeforeLastNext(6), { 'correct-questions': ['PAR03'] })
  await page.goto('/')
  await continueToSummary(page)
  const edges = await page.locator('.summary-bar > *, .summary-body > :not(.visually-hidden)').evaluateAll((parts) =>
    parts.map((part) => {
      const box = part.getBoundingClientRect()
      return { left: box.left, right: innerWidth - box.right }
    }),
  )
  for (const edge of edges) {
    expect(edge.left).toBeGreaterThanOrEqual(16)
    expect(edge.right).toBeGreaterThanOrEqual(16)
  }
})

test('silver and gold stamps look different, and the map tells a complete card by its diamond shape', async ({ page }) => {
  await seedStorage(page, { settings: settingsIn('en'), ...progress })
  await page.goto('/')
  await page.locator('[data-focus-id="title-collection"]').click()
  const silver = page.locator('.stamp[data-piece="silver"][data-earned="true"]').first()
  const gold = page.locator('.stamp[data-piece="gold"][data-earned="true"]').first()
  const fill = (stamp: typeof silver) => stamp.evaluate((node) => getComputedStyle(node).backgroundColor)
  expect(await fill(silver)).toBe('rgb(107, 119, 136)')
  expect(await fill(gold)).toBe('rgb(176, 122, 28)')
  // The order tells the pieces apart too: the postcard, silver, gold in every row.
  const orders = await page.locator('.postcard-card .stamp-row-icons').evaluateAll((rows) => rows.map((row) => [...row.children].map((stamp) => stamp.getAttribute('data-piece')).join(' ')))
  expect(orders).toEqual(catalog.cities.map(() => 'postcard silver gold'))
  await page.keyboard.press('Escape')

  await page.locator('[data-focus-id="title-map"]').click()
  const shape = (selector: string) => page.locator(selector).first().evaluate((node) => ({ radius: getComputedStyle(node).borderTopLeftRadius, turned: getComputedStyle(node).transform }))
  // Rome has the postcard and both stamps; a round dot elsewhere, a rotated square there and in the key.
  expect(await shape('[data-city-ids="rome"] .map-dot')).toMatchObject({ turned: 'matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)' })
  expect(await shape('.map-point:not([data-city-ids="rome"], .map-cluster) .map-dot')).toEqual({ radius: '999px', turned: 'none' })
  expect(await shape('.map-key .map-dot[data-complete="true"]')).toMatchObject({ turned: 'matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)' })
})

test('an earned postcard, silver or gold stamp stands out 3:1 from an empty one, on the map dots and in the collection', async ({ page }) => {
  // On the map dots the gold is the bright gold, so it is not taken for the ochre postcard: its gilded edge carries the
  // 3:1 against an empty dot, its fill sets it apart from the postcard. An empty dot is a ring on the white pill.
  await seedStorage(page, { settings: settingsIn('en'), ...progress })
  await page.goto('/')
  const fills = (selector: string) =>
    page.evaluate((selector) => {
      const colour = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
      const fill = (node: Element | null) => (node ? colour(getComputedStyle(node).backgroundColor) : null)
      const faceOf = (node: Element | null) => (node && getComputedStyle(node).backgroundColor !== 'rgba(0, 0, 0, 0)' ? fill(node) : [255, 255, 255])
      return ['postcard', 'silver', 'gold'].map((piece) => ({
        piece,
        earned: fill(document.querySelector(`${selector}[data-piece="${piece}"][data-earned="true"]`)),
        edge: colour(getComputedStyle(document.querySelector(`${selector}[data-piece="${piece}"][data-earned="true"]`) ?? document.body).borderTopColor),
        // An empty piece shows the white behind it where its own fill is see-through.
        empty: faceOf(document.querySelector(`${selector}[data-piece="${piece}"][data-earned="false"]`)),
      }))
    }, selector)
  const ratio = (first: number[], second: number[]) => {
    const luminance = ([r, g, b]: number[]) =>
      [r, g, b].map((value) => value / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, index) => sum + c * [0.2126, 0.7152, 0.0722][index], 0)
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a)
    return (light + 0.05) / (dark + 0.05)
  }
  const white = [255, 255, 255]
  await page.locator('[data-focus-id="title-map"]').click()
  await expect(page.locator('[data-city-ids="rome"] .map-pip[data-piece="gold"]')).toBeVisible()
  const dots = await fills('.map-pip')
  for (const { piece, earned, edge, empty } of dots) {
    expect(earned, `map ${piece}`).not.toBeNull()
    expect(empty, `empty ${piece}`).toEqual(white)
    expect(ratio(piece === 'gold' ? edge : (earned as number[]), white), `map ${piece}`).toBeGreaterThanOrEqual(3)
  }
  const [postcardDot, , goldDot] = dots
  expect(goldDot.earned).toEqual([233, 176, 79])
  expect(goldDot.edge).toEqual([122, 87, 25])
  expect(ratio(postcardDot.earned as number[], goldDot.earned as number[]), 'map postcard and gold').toBeGreaterThanOrEqual(2.5)
  await page.keyboard.press('Escape')
  await page.locator('[data-focus-id="title-collection"]').click()
  for (const { piece, earned, empty } of await fills('.postcard-card .stamp')) {
    expect(empty, `empty ${piece}`).toEqual([224, 233, 240])
    expect(ratio(earned as number[], empty as number[]), `collection ${piece} and empty`).toBeGreaterThanOrEqual(3)
    expect(ratio(earned as number[], white), `collection ${piece}`).toBeGreaterThanOrEqual(3)
  }
})

test('when the system asks for less motion while the title is open, the picture on screen stays', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  await page.clock.runFor(3_000)
  await expect(page.locator('.title-shot')).toHaveCount(2)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.runFor(30_000)
  await expect(page.locator('.title-shot.is-shown')).toHaveAttribute('src', /CPH06\.webp$/)
  await expect(page.locator('.title-shot')).toHaveCount(2)
  await expect(page.locator('.title-shot.is-shown')).toHaveCSS('animation-name', 'none')
})

test('an illustration of the title that fails to load is left out, and the loop goes on with the others', async ({ page }) => {
  await page.clock.install()
  await page.route('**/title/LON10.webp', (route) => route.abort())
  let lon10Failed = false
  page.on('requestfailed', (request) => {
    if (request.url().endsWith('/title/LON10.webp')) lon10Failed = true
  })
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  const shown = page.locator('.title-shot.is-shown')
  await page.clock.runFor(3_000)
  await expect(page.locator('.title-shot')).toHaveCount(2)
  await page.clock.runFor(3_000)
  await expect(shown).toHaveAttribute('src', /LIS08\.webp$/)
  // LON10 fails during LIS08's hold, so the loop returns to the harbour, then LIS08 again.
  await page.clock.runFor(3_000)
  await expect.poll(() => lon10Failed).toBe(true)
  await page.clock.runFor(3_000)
  await expect(shown).toHaveAttribute('src', /CPH06\.webp$/)
  await page.clock.runFor(6_000)
  await expect(shown).toHaveAttribute('src', /LIS08\.webp$/)
  await expect(page.locator('.title-shot')).toHaveCount(2)
})

test('on a computer the pause is a narrow sheet with Continue as tall as every filled action', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seedGame(page, levelGame())
  await page.goto('/?ad=cancelled')
  await continueGame(page)
  await expectState(page, 'question')
  await page.keyboard.press('Escape')
  const pause = page.locator('dialog[open]')
  await expect(pause).toBeVisible()
  expect((await pause.boundingBox())!.width).toBeLessThanOrEqual(448)
  // The pause the game was continued from may still be in the page, closed, for a moment.
  expect((await pause.locator('[data-focus-id="pause-continue"]').boundingBox())!.height).toBe(64)
})

for (const size of layoutSizes) {
  test(`the question is in view and nothing covers it at ${size.width} × ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await seedStorage(page, { settings: settingsIn('cs') })
    await seedGame(page, levelGame())
    await page.goto('/?ad=cancelled')
    await continueGame(page)
    await expectState(page, 'question')
    const question = page.locator('.question')
    await expect(question).toBeInViewport({ ratio: 1 })
    const covered = await question.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return [...range.getClientRects()].flatMap((line) =>
        [0.25, 0.5, 0.75]
          .map((fraction) => document.elementFromPoint(line.left + line.width * fraction, line.top + line.height / 2))
          .filter((hit) => hit === null || !node.contains(hit))
          .map((hit) => hit?.className ?? 'nothing'),
      )
    })
    expect(covered).toEqual([])
    // The stage has not scrolled, so no line of the question is cut and none is painted over.
    expect(await page.locator('.play-main').evaluate((main) => main.scrollTop)).toBe(0)
  })
}

test('a new screen dissolves in with no flash of a ground colour, without moving anything under it', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  // The first screen after loading does not fade.
  await expect(page.locator('#app > .screen')).not.toHaveClass(/is-entering/)
  await page.locator('[data-focus-id="title-levels"]').click()
  const screen = page.locator('#app > .screen')
  await expect(screen).toHaveClass(/is-entering/)
  const fade = await screen.evaluate((node) => {
    const layer = getComputedStyle(node, '::after')
    return { name: layer.animationName, duration: layer.animationDuration, events: layer.pointerEvents, ground: layer.backgroundColor }
  })
  expect(fade).toEqual({ name: 'screen-in', duration: '0.48s', events: 'none', ground: 'rgba(0, 0, 0, 0)' })
})
