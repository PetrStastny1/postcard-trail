import { expect, test, type Locator, type Page } from '@playwright/test'
import { catalog, cityName, recordedEvents, savedSection, seedGame, seedStorage, stopById, storageKey } from './game.ts'
import { continueToSummary, levelGameBeforeLastNext, mapDrawn } from './screens.ts'

// K18, K8, K19: the knowledge map with the city detail and its played questions, the collection with its stamps and the
// card detail, and what the game summary announces, on a desktop and in the mobile view.

const noNotice = { 'route-migration': { formatNoticePending: false } }
const control = (page: Page, focusId: string) => page.locator(`[data-focus-id="${focusId}"]`).last()
const row = (page: Page, cityId: string) => control(page, `map-city-${cityId}`)
const card = (page: Page, cityId: string) => control(page, `collection-card-${cityId}`)
const stamp = (scope: Locator, piece: string) => scope.locator(`.stamp-row .stamp[data-piece="${piece}"]`)

/** Writes saved sections into the open page and reloads it, for a second state after the first seeding. */
async function rewrite(page: Page, sections: Record<string, unknown>) {
  await page.evaluate(
    (entries) => {
      for (const [key, data] of entries) localStorage.setItem(key, JSON.stringify({ version: 1, data }))
    },
    Object.entries(sections).map(([section, data]) => [storageKey(section), data] as const),
  )
  await page.reload()
}

for (const device of [
  { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  { name: 'mobile', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
] as const) {
  test.describe(`on ${device.name}`, () => {
    test.use(device.use)

    test('a new player’s map says how it fills, explains its marks and lists every city at 0/10 without stamps', async ({ page }) => {
      await seedStorage(page, noNotice)
      await page.goto('/')
      await control(page, 'title-map').click()
      await expect(page.locator('.map-empty')).toHaveText('Play your first game and the cities will start to fill up.')
      await expect(page.locator('.map-key li')).toHaveText([
        '3Questions of the city you’ve answered right, out of 10',
        '6A complete card: the postcard and both stamps',
        'Postcard, silver and gold stamp. A filled dot is collected.',
        '4 citiesClose cities together. Select to zoom in.',
      ])
      await expect(page.locator('.city-name')).toHaveText(catalog.cities.map((city) => city.name.en))
      await expect(page.locator('.city-count > [aria-hidden="true"]')).toHaveText(catalog.cities.map(() => '0/10'))
      await expect(page.locator('.city-row .stamp[data-earned="true"]')).toHaveCount(0)
      await expect(row(page, 'paris')).toHaveAccessibleName('Paris , 0 of 10 right, no postcard or stamps yet')
      for (const dot of await page.locator('.map-point:not(.map-cluster) .map-dot').all()) await expect(dot).toHaveText('0')
    })

    test('a player with only postcards from the previous version is no new player: the map has no empty-state sentence', async ({ page }) => {
      await seedStorage(page, { ...noNotice, 'legacy-postcards': ['paris'] })
      await page.goto('/')
      await control(page, 'title-map').click()
      await expect(page.locator('.city-row')).toHaveCount(20)
      await expect(page.locator('.map-empty')).toHaveCount(0)
      await expect(stamp(row(page, 'paris'), 'postcard')).toHaveAttribute('data-earned', 'true')
    })

    test('the map shows right answers and stamps; the city detail has the postcard, three stamps and ten tiles; a played tile opens its question; nothing is played', async ({ page }) => {
      await seedStorage(page, {
        ...noNotice,
        'correct-questions': ['PAR01', 'PAR03', 'PAR05'],
        'played-questions': ['PAR01', 'PAR02', 'PAR03', 'PAR05', 'PAR09'],
      })
      await page.goto('/')
      await control(page, 'title-map').click()
      await expect(page.locator('.map-empty')).toHaveCount(0)
      const paris = row(page, 'paris')
      await expect(paris.locator('.city-count > [aria-hidden="true"]')).toHaveText('3/10')
      await expect(stamp(paris, 'postcard')).toHaveAttribute('data-earned', 'true')
      await expect(stamp(paris, 'silver')).toHaveAttribute('data-earned', 'false')
      await expect(paris).toHaveAccessibleName('Paris , 3 of 10 right, has: postcard')

      await paris.click()
      const detail = page.getByRole('dialog', { name: 'Paris', exact: true })
      await expect(detail.locator('.postcard-art')).toHaveAttribute('src', `/${catalog.cities[0].postcard.sceneAsset}`)
      await expect(detail.locator('.stamp-line')).toHaveText([
        'Postcard, collected, 2 Easy questions right',
        'Silver stamp, 1/2, 2 Hard questions right',
        'Gold stamp, 0/2, both Expert questions right',
      ])
      await expect(detail.locator('.city-score')).toHaveText('3/10 right')
      await expect(detail.locator('.tile-level')).toHaveText(['Easy', 'Hard', 'Expert'])
      const states = (level: number) => detail.locator('.tile-row').nth(level).locator('.tile')
      expect(await states(0).evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('data-tile')))).toEqual(['correct', 'wrong', 'correct', 'unplayed'])
      expect(await states(1).evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('data-tile')))).toEqual(['correct', 'unplayed', 'unplayed', 'unplayed'])
      expect(await states(2).evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('data-tile')))).toEqual(['wrong', 'unplayed'])
      // An unplayed tile is no control and says nothing of its question.
      await expect(detail.locator('.tile[data-tile="unplayed"]')).toHaveText(['?Easy 4, not played yet', '?Hard 2, not played yet', '?Hard 3, not played yet', '?Hard 4, not played yet', '?Expert 2, not played yet'])
      await expect(detail.locator('.tiles button')).toHaveCount(5)
      await expect(detail.locator('.window-body button')).toHaveCount(5)

      // PAR02 hides its city before the answer; played, its detail may name it.
      const flag = stopById('PAR02')
      await control(page, 'tile-PAR02').click()
      const review = page.getByRole('dialog', { name: 'Paris · Easy' })
      await expect(review.locator('.review-question')).toHaveText(flag.question.en)
      await expect(review.getByRole('img')).toHaveAttribute('src', `/${flag.sceneAsset}`)
      await expect(review.getByRole('img')).toHaveAccessibleName(flag.sceneAlt.en)
      await expect(review.locator('.review-status')).toHaveText('Not answered right yet')
      await expect(review.locator('.review-answer')).toHaveText(`Correct answer${flag.choices.find((choice) => choice.id === flag.correctChoiceId)?.label.en}`)
      await expect(review.locator('.review-sentence')).toHaveText(flag.feedback.en)
      await expect(review.locator('.scene-caption')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(review).toHaveCount(0)
      await expect(control(page, 'tile-PAR02')).toBeFocused()

      // Home in a window over a window closes both and shows the title.
      await control(page, 'tile-PAR05').click()
      await page.getByRole('dialog', { name: 'Paris · Hard' }).getByRole('button', { name: 'Home' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(control(page, 'title-play')).toBeFocused()
      await control(page, 'title-map').click()
      await paris.click()
      await control(page, 'tile-PAR05').click()
      await expect(page.getByRole('dialog', { name: 'Paris · Hard' }).locator('.review-status')).toHaveText('Answered right')
      await page.getByRole('dialog', { name: 'Paris · Hard' }).getByRole('button', { name: 'Close' }).click()
      await detail.getByRole('button', { name: 'Close' }).click()
      await expect(paris).toBeFocused()
      expect(await recordedEvents(page)).toEqual([])
      expect(await savedSection(page, 'active-game')).toBeUndefined()
    })

    test('a city without its postcard shows its dashed place; a played placeholder scene has its description under it', async ({ page }) => {
      // Every scene is final now, so the list names VIE02 to keep it the placeholder this test needs.
      const stopId = 'VIE02'
      await page.route('**/scenes/placeholders.json', (route) => route.fulfill({ json: { stopIds: [stopId] } }))
      const city = catalog.cities.find((candidate) => Object.values(candidate.questionIds).some((ids) => ids.includes(stopId)))
      if (!city) throw new Error(`No city plays ${stopId}`)
      await seedStorage(page, { ...noNotice, 'played-questions': [stopId] })
      await page.goto('/')
      await control(page, 'title-map').click()
      await row(page, city.id).click()
      const detail = page.getByRole('dialog', { name: city.name.en })
      await expect(detail.locator('.postcard-blank-large')).toHaveText('No postcard yet')
      await expect(detail.locator('.postcard-art')).toHaveCount(0)
      await control(page, `tile-${stopId}`).click()
      await expect(page.locator('dialog[open] .scene-caption')).toHaveText(stopById(stopId).sceneAlt.en)
    })

    test('a played question whose route fails to load says so, and Try again loads it', async ({ page }) => {
      await seedStorage(page, { ...noNotice, 'played-questions': ['LON01'] })
      await page.route('**/src/content/routes/london.json*', (route) => route.abort())
      await page.goto('/')
      await control(page, 'title-map').click()
      await row(page, 'london').click()
      await control(page, 'tile-LON01').click()
      const review = page.getByRole('dialog', { name: 'London · Easy' })
      await expect(review.getByRole('alert')).toHaveText('The question could not load.')
      await page.unroute('**/src/content/routes/london.json*')
      await review.getByRole('button', { name: 'Try again' }).click()
      await expect(review.locator('.review-question')).toHaveText(stopById('LON01').question.en)
      await expect(review.getByRole('button', { name: 'Close' })).toBeFocused()
    })

    test('the collection has 20 cards with their stamps and states in words; a card keeps its Expert sentence until that stop is played', async ({ page }) => {
      expect(catalog.cities.find((city) => city.id === 'london')?.postcard.stopId).toBe('LON10')
      expect(catalog.cities.find((city) => city.id === 'london')?.questionIds.expert).toContain('LON10')
      const correct = ['LON01', 'LON02', 'P05', 'P06', 'ROM01', 'ROM02', 'ROM05', 'ROM06', 'ROM09', 'ROM10']
      await seedStorage(page, { ...noNotice, 'correct-questions': correct, 'played-questions': correct })
      await page.goto('/')
      await expect(page.locator('.title-progress li').nth(0)).toHaveText('postcards 2/20Postcards 2 of 20')
      await expect(page.locator('.title-progress li').nth(1)).toHaveText('collection 5/60Collection 5 of 60')
      await control(page, 'title-collection').click()
      await expect(page.locator('.collection-count')).toHaveText('Postcards 2/20 · collection 5/60')
      await expect(page.locator('.collection-rules')).toHaveText(' Postcard for 2 Easy questions of a city right,  silver for 2 Hard,  gold for both Expert.')
      await expect(page.locator('.postcard-card')).toHaveCount(20)
      await expect(page.locator('.postcard-card .postcard-name')).toHaveText(catalog.cities.map((city) => city.name.en))
      await expect(card(page, 'paris')).toHaveAccessibleName('Paris , no postcard or stamps yet , not collected yet')
      await expect(card(page, 'london')).toHaveAccessibleName('London , has: postcard , postcard collected')
      await expect(card(page, 'prague').locator('.card-tag')).toHaveText(', awaiting postcard')
      await expect(card(page, 'prague').locator('.card-tag')).toBeVisible()
      await expect(card(page, 'rome').locator('.card-tag')).toHaveText(', complete')
      await expect(card(page, 'paris').locator('.card-tag')).toHaveCount(0)
      await expect(card(page, 'london').locator('img')).toHaveAttribute('src', '/scenes/LON10.webp')
      await expect(card(page, 'prague').locator('img')).toHaveCount(0)

      await card(page, 'london').click()
      const london = page.getByRole('dialog', { name: 'London' })
      await expect(london.locator('.postcard-sentence')).toHaveText('This stop is still waiting for you.')
      await expect(london.locator('.stamp-line')).toHaveText(['Postcard, collected, 2 Easy questions right', 'Silver stamp, 0/2, 2 Hard questions right', 'Gold stamp, 0/2, both Expert questions right'])
      const sentence = catalog.cities.find((city) => city.id === 'london')?.postcard.sentence.en ?? ''
      expect(await page.locator('body').textContent()).not.toContain(sentence)
      await page.keyboard.press('Escape')
      await expect(card(page, 'london')).toBeFocused()

      await card(page, 'prague').click()
      await expect(page.getByRole('dialog', { name: 'Prague' }).locator('.postcard-sentence')).toHaveText('The stamp is in. The card is waiting for its postcard: 2 Easy questions right.')
      await expect(page.getByRole('dialog', { name: 'Prague' }).locator('.postcard-blank-large')).toHaveText('No postcard yet')
      await page.keyboard.press('Escape')

      // LON10, the Expert scene of the postcard, played (and answered wrong): now the sentence shows.
      await rewrite(page, { 'played-questions': [...correct, 'LON10'] })
      await control(page, 'title-collection').click()
      await card(page, 'london').click()
      await expect(page.getByRole('dialog', { name: 'London' }).locator('.postcard-sentence')).toHaveText(sentence)
    })

    test('what the summary announces as new shows on the map, in the city detail and in the collection, and the title totals agree', async ({ page }) => {
      // PAR03 was right before; PAR01 right in this game earns the Paris postcard.
      await seedGame(page, levelGameBeforeLastNext(4), { 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'] })
      await page.goto('/')
      await continueToSummary(page)
      await expect(page.locator('.summary-gain')).toHaveText(['Parispostcard'])

      await page.getByRole('button', { name: 'Collection' }).click()
      await expect(page.locator('.collection-count')).toHaveText('Postcards 1/20 · collection 1/60')
      await expect(card(page, 'paris')).toHaveAttribute('data-earned', 'true')
      await expect(stamp(card(page, 'paris'), 'postcard')).toHaveAttribute('data-earned', 'true')
      await expect(page.locator('.postcard-card[data-earned="true"]')).toHaveCount(1)

      await page.locator('.window-screen [data-focus-id="window-home"]').click()
      await expect(page.locator('.title-progress li').nth(0)).toHaveText('postcards 1/20Postcards 1 of 20')
      await expect(page.locator('.title-progress li').nth(1)).toHaveText('collection 1/60Collection 1 of 60')
      await control(page, 'title-map').click()
      await expect(stamp(row(page, 'paris'), 'postcard')).toHaveAttribute('data-earned', 'true')
      await expect(page.locator('.city-row .stamp[data-earned="true"]')).toHaveCount(1)
      // Four right answers: PAR01, LON01, ROM01, BER01; with PAR03 from before Paris has two.
      await expect(row(page, 'paris').locator('.city-count > [aria-hidden="true"]')).toHaveText('2/10')
      await row(page, 'paris').click()
      await expect(page.getByRole('dialog', { name: 'Paris' }).locator('.stamp-line').first()).toHaveText('Postcard, collected, 2 Easy questions right')
      await expect(page.getByRole('dialog', { name: 'Paris' }).locator('.postcard-art')).toBeVisible()
    })

    test('in Czech the map, the city detail and the collection speak Czech', async ({ page }) => {
      await seedStorage(page, {
        ...noNotice,
        settings: { locale: 'cs', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion: false, untimed: false, shownHintIds: [] },
        'correct-questions': ['P05', 'P06'],
        'played-questions': ['P05', 'P06'],
      })
      await page.goto('/')
      await control(page, 'title-map').click()
      await expect(page.getByRole('heading', { name: 'Mapa', exact: true })).toBeVisible()
      await expect(page.locator('.map-key li').first()).toHaveText('3Otázky města, které jsi zodpověděl správně, z 10')
      await expect(row(page, 'prague')).toHaveAccessibleName('Praha , 2 z 10 správně, má: stříbro')
      await row(page, 'prague').click()
      const detail = page.getByRole('dialog', { name: 'Praha' })
      await expect(detail.locator('.city-score')).toHaveText('2/10 správně')
      await expect(detail.locator('.stamp-line')).toHaveText(['Pohlednice, 0/2, 2 lehké otázky správně', 'Stříbrné razítko, získáno, 2 těžké otázky správně', 'Zlaté razítko, 0/2, obě expertní otázky správně'])
      await expect(detail.locator('.tile-legend')).toHaveText('správnězatím ne?ještě nehraná')
      await page.locator('dialog[open] .window-home').click()
      await control(page, 'title-collection').click()
      await expect(page.locator('.collection-count')).toHaveText('Pohlednice 0/20 · sbírka 1/60')
      await expect(card(page, 'prague').locator('.card-tag')).toHaveText(', čeká na pohlednici')
      await card(page, 'prague').click()
      await expect(page.getByRole('dialog', { name: 'Praha' }).locator('.postcard-sentence')).toHaveText('Razítko je otištěné. Karta čeká na pohlednici za 2 lehké otázky.')
    })
  })
}

test.describe('the map, the collection and the windows on a computer', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the map targets are 48 px, never overlap and stay clear of the 56 px "Zoom out"', async ({ page }) => {
    await seedStorage(page, noNotice)
    await page.goto('/')
    await control(page, 'title-map').click()
    await mapDrawn(page)
    /** The targets that are too small, overlap or leave the frame, or that lie under the zoom-out button. */
    const targetProblems = () =>
      page.locator('.map-frame').evaluate((map) => {
        const box = (node: Element) => node.getBoundingClientRect()
        const frame = box(map)
        const touch = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
        const points = [...map.querySelectorAll<HTMLElement>('.map-point')]
        const zoomOut = map.querySelector('.map-zoom-out')
        return points.flatMap((point, index) => {
          const name = point.dataset.cityIds
          const target = box(point)
          return [
            ...(target.width < 47.5 || target.height < 47.5 ? [`${name} is ${target.width} × ${target.height}`] : []),
            ...(target.left < frame.left - 0.5 || target.right > frame.right + 0.5 || target.top < frame.top - 0.5 || target.bottom > frame.bottom + 0.5 ? [`${name} leaves the map`] : []),
            ...points.slice(index + 1).filter((other) => touch(target, box(other))).map((other) => `${name} overlaps ${other.dataset.cityIds}`),
            ...(zoomOut && touch(target, box(zoomOut)) ? [`${name} lies under "Zoom out"`] : []),
          ]
        })
      })
    expect(await targetProblems()).toEqual([])
    const groups = await page.locator('.map-cluster').count()
    expect(groups).toBeGreaterThan(0)
    for (let index = 0; index < groups; index++) {
      await page.locator('.map-cluster').nth(index).click()
      const zoomOut = control(page, 'map-zoom-out')
      await expect(zoomOut).toBeVisible()
      expect((await zoomOut.boundingBox())?.height).toBe(56)
      expect(await targetProblems(), `group ${index + 1}`).toEqual([])
      const labelsUnder = await page.locator('.map-label').evaluateAll((labels) => {
        const button = document.querySelector('.map-zoom-out')?.getBoundingClientRect()
        return labels.map((label) => ({ name: label.textContent, box: label.getBoundingClientRect() })).filter(({ box }) => button && box.left < button.right && box.right > button.left && box.top < button.bottom && box.bottom > button.top).map(({ name }) => name)
      })
      expect(labelsUnder, `names under "Zoom out" in group ${index + 1}`).toEqual([])
      await zoomOut.click()
      await expect(zoomOut).toHaveCount(0)
    }
  })

  test('the map stands 40 px from the left and the column from 832 px; no city row shows under its card', async ({ page }) => {
    await seedStorage(page, noNotice)
    await page.goto('/')
    await control(page, 'title-map').click()
    const left = (selector: string) => page.locator(selector).evaluate((node) => Math.round(node.getBoundingClientRect().left))
    expect(await left('.map-sheet')).toBe(40)
    expect(await left('.map-legend')).toBe(832)
    const [list, rows] = await Promise.all(['.map-list', '.city-list'].map((selector) => page.locator(selector).evaluate((node) => node.getBoundingClientRect().bottom)))
    expect(rows).toBeLessThanOrEqual(list)
  })

  test('the collection shows all its cards without scrolling', async ({ page }) => {
    await seedStorage(page, { ...noNotice, 'legacy-postcards': ['paris'] })
    await page.goto('/')
    await control(page, 'title-collection').click()
    await expect(page.locator('.postcard-card')).toHaveCount(20)
    const scrolled = await page.locator('.collection-screen').evaluate((screen) => [screen, ...screen.querySelectorAll('*')].filter((node) => /auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight + 1).map((node) => node.className))
    expect(scrolled).toEqual([])
    for (const shown of await page.locator('.postcard-card').all()) await expect(shown).toBeInViewport({ ratio: 1 })
    for (const name of await page.locator('.postcard-card .stamp-row').all()) await expect(name).toBeInViewport({ ratio: 1 })
    expect(await page.locator('.postcard-card').evaluateAll((cards) => cards.filter((node) => node.scrollHeight > node.clientHeight + 1).length)).toBe(0)
  })

  test('the postcard of 400 px stands alone on the left, its sentence over the pieces on the right at the middle of its height', async ({ page }) => {
    await seedStorage(page, { ...noNotice, 'legacy-postcards': ['paris'] })
    await page.goto('/')
    await control(page, 'title-collection').click()
    await card(page, 'paris').click()
    const boxes = await page.locator('dialog[open]').evaluate((dialog) => {
      const box = (selector: string) => {
        const { left, right, top, bottom, width, height } = (dialog.querySelector(selector) as HTMLElement).getBoundingClientRect()
        return { left, right, top, bottom, width, height }
      }
      return { art: box('.postcard-art'), sentence: box('.postcard-sentence'), lines: box('.stamp-lines') }
    })
    const { art, sentence, lines } = boxes
    expect([art.width, art.height].map(Math.round)).toEqual([400, 400])
    for (const part of [sentence, lines]) expect(Math.round(part.left)).toBe(Math.round(art.right + 32))
    expect(sentence.bottom).toBeLessThan(lines.top)
    expect(Math.abs((sentence.top + lines.bottom) / 2 - (art.top + art.bottom) / 2)).toBeLessThanOrEqual(1)
  })

  test('the played question dims the city detail below it less than the city detail dims the screen', async ({ page }) => {
    await seedStorage(page, { ...noNotice, 'correct-questions': ['ROM01'], 'played-questions': ['ROM01'] })
    await page.goto('/')
    await control(page, 'title-map').click()
    await row(page, 'rome').click()
    const detail = page.getByRole('dialog', { name: 'Rome', exact: true })
    await expect(detail).toBeVisible()
    const scrim = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-scrim').trim())
    const backdropOf = (dialog: Locator) => dialog.evaluate((node) => getComputedStyle(node, '::backdrop').backgroundColor)
    const expected = await page.evaluate((color) => {
      const probe = document.createElement('span')
      probe.style.color = color
      document.body.append(probe)
      const resolved = getComputedStyle(probe).color
      probe.remove()
      return resolved
    }, scrim)
    expect(await backdropOf(detail)).toBe(expected)

    await control(page, 'tile-ROM01').click()
    const review = page.getByRole('dialog', { name: 'Rome · Easy' })
    await expect(review.locator('.review-question')).toBeVisible()
    // A window over a window dims only what the lower one leaves, the first window keeps the full scrim.
    const overWindow = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--scrim-over-window').trim()
      document.body.append(probe)
      const resolved = getComputedStyle(probe).color
      probe.remove()
      return resolved
    })
    expect(overWindow).toBe('rgba(18, 50, 77, 0.3)')
    expect(await backdropOf(review)).toBe(overWindow)
    // Every point of the city detail that the question does not cover lies under the question's backdrop.
    const below = await detail.boundingBox()
    const above = await review.boundingBox()
    if (!below || !above) throw new Error('Both windows are shown.')
    const uncovered = [
      [below.x + 8, below.y + 8],
      [below.x + below.width - 8, below.y + below.height - 8],
      [below.x + below.width / 2, below.y + below.height - 4],
    ].filter(([x, y]) => x < above.x || x > above.x + above.width || y < above.y || y > above.y + above.height)
    expect(uncovered.length).toBeGreaterThan(0)
    for (const [x, y] of uncovered) {
      expect(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('dialog')?.getAttribute('aria-labelledby'), [x, y])).toBe('question-review-title')
    }
  })
})

test.describe('the map at 568 × 320', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true })

  type Box = { left: number; top: number; right: number; bottom: number }

  /** The names drawn on a zoomed map stay inside it and clear of each other and of every mark. */
  async function expectLabelsApart(page: Page) {
    const problems = await page.locator('.map-points').evaluate((points) => {
      const box = (node: Element): Box => node.getBoundingClientRect()
      const frame = box(points)
      const labels = [...points.querySelectorAll('.map-label')].map(box)
      const marks = [...points.querySelectorAll('.map-dot, .map-pips, .map-group')].map(box)
      const apart = (a: Box, b: Box) => a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5
      const found: string[] = []
      labels.forEach((label, index) => {
        if (label.left < frame.left - 0.5 || label.right > frame.right + 0.5 || label.top < frame.top - 0.5 || label.bottom > frame.bottom + 0.5) found.push(`label ${index} leaves the map`)
        labels.slice(index + 1).forEach((other, offset) => apart(label, other) || found.push(`labels ${index} and ${index + offset + 1} overlap`))
        marks.forEach((mark, markIndex) => apart(label, mark) || found.push(`label ${index} covers mark ${markIndex}`))
      })
      return found
    })
    expect(problems).toEqual([])
  }

  /**
   * A focused group turns its label light, so its focus ring shows even on a compact label that fills the target; an
   * unfocused group keeps its sea-blue label.
   */
  async function expectFocusedGroupStandsOut(page: Page) {
    const colours = await page.locator('.map-points').evaluate((points) => {
      const background = (node: Element | null) => (node ? getComputedStyle(node).backgroundColor : null)
      return {
        focused: background(points.querySelector('.map-cluster:focus-visible .map-group')),
        other: background(points.querySelector('.map-cluster:not(:focus) .map-group')),
      }
    })
    expect(colours.focused).toBe('rgb(255, 255, 255)')
    if (colours.other !== null) expect(colours.other).toBe('rgb(31, 95, 138)')
  }

  /** The city's own target inside the map frame: at least 44 × 44 px and on top at its centre. */
  async function expectOwnTarget(page: Page, point: Locator) {
    const target = await point.boundingBox()
    const frame = await page.locator('.map-frame').boundingBox()
    if (!target || !frame) throw new Error('The target and the map are shown.')
    expect(target.width).toBeGreaterThanOrEqual(43.5)
    expect(target.height).toBeGreaterThanOrEqual(43.5)
    expect(target.x).toBeGreaterThanOrEqual(frame.x - 0.5)
    expect(target.x + target.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5)
    expect(target.y).toBeGreaterThanOrEqual(frame.y - 0.5)
    expect(target.y + target.height).toBeLessThanOrEqual(frame.y + frame.height + 0.5)
    const onTop = await point.evaluate((node) => {
      const rect = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
    })
    expect(onTop, 'the target is on top at its centre').toBe(true)
  }

  for (const input of ['keyboard', 'touch'] as const) {
    test(`every one of the 20 cities is reached by ${input} with its own 44 px target, directly or through its group, and names never overlap`, async ({ page }) => {
      await seedStorage(page, noNotice)
      await page.goto('/')
      await control(page, 'title-map').click()
      await expect(page.locator('.city-row')).toHaveCount(20)
      await expect(page.locator('.city-count > [aria-hidden="true"]')).toHaveText(catalog.cities.map(() => '0/10'))
      for (const city of catalog.cities) {
        const zoomOut = control(page, 'map-zoom-out')
        if (await zoomOut.count()) await zoomOut.click()
        await expect(zoomOut).toHaveCount(0)
        for (let step = 0; ; step++) {
          expect(step, `${city.id} needs at most 6 zoom steps`).toBeLessThan(6)
          await mapDrawn(page)
          const point = page.locator(`.map-point[data-city-ids~="${city.id}"]`)
          await expect(point).toHaveCount(1)
          await expectOwnTarget(page, point)
          const single = (await point.getAttribute('data-city-ids')) === city.id
          if (input === 'keyboard') {
            // Tab from × reaches the target, as a keyboard player would.
            await control(page, 'window-close').focus()
            for (let presses = 0; !(await point.evaluate((node) => node === document.activeElement)); presses++) {
              expect(presses, `${city.id} is reached with Tab`).toBeLessThan(30)
              await page.keyboard.press('Tab')
            }
            expect(await point.evaluate((node) => node.tabIndex >= 0 && node.matches(':focus-visible')), `${city.id} target has the keyboard focus`).toBe(true)
            if (!single) await expectFocusedGroupStandsOut(page)
            await page.keyboard.press('Enter')
          } else await point.tap()
          if (single) break
          await expect(control(page, 'map-zoom-out')).toBeVisible()
          await expectLabelsApart(page)
        }
        const detail = page.getByRole('dialog', { name: cityName(city.id) })
        await expect(detail).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(detail).toHaveCount(0)
      }
    })
  }
})
