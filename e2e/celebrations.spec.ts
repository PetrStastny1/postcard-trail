import { expect, test, type Page } from '@playwright/test'
import { correctChoice, expectState, savedGame, seededStops, seedStorage, startParis, storageKey, wrongChoice } from './game.ts'

// FEEL § Oslavy: the moments after an answer, the last five seconds, and what less motion leaves of them.

const coins = (page: Page) => page.locator('.game-coins-value')
const hudCoins = (page: Page) => page.locator('.hud-stat[data-stat="coins"] .hud-value')
const timerValue = (page: Page) => page.locator('.timer-value')

/** Animations and transitions of the page still running that last longer than 100 ms (brief §8, A13). */
function longMotion(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    for (const animation of document.getAnimations()) {
      const total = Number(animation.effect?.getComputedTiming().endTime ?? 0)
      if (animation.playState === 'running' && (!Number.isFinite(total) || total > 100)) found.push(`${(animation as CSSAnimation).animationName ?? 'script'} runs ${total} ms`)
    }
    return found
  })
}

// Petr, 17. 12. 2026: the coins of a right answer fly from the tile into the balance of the bar, which runs up at once.
test('a right answer is saved at once, and its coins fly into the balance of the bar, which runs up as they land', async ({ page }) => {
  await startParis(page)
  // Before the answer nothing of the celebration is on the page: no layer piece, no counter, no marker ahead.
  await expect(page.locator('.celebration')).toBeEmpty()
  await expect(page.locator('.game-coins')).toBeHidden()
  await expect(page.locator('.trail-stop.is-next')).toHaveCount(0)
  await expect(hudCoins(page)).toHaveText('0')
  await expect(page.locator('.hud-stat[data-stat="coins"]')).toHaveAttribute('title', /^Coins: 0\./)

  await correctChoice(page, seededStops[0]).click()
  const atAnswer = await page.evaluate((key) => ({ shown: document.querySelector('.hud-stat[data-stat="coins"] .hud-value')?.textContent, saved: localStorage.getItem(key) }), storageKey('active-game'))
  expect(atAnswer.shown, 'the balance waits for the coins').toBe('0')
  const saved = JSON.parse(atAnswer.saved ?? '{}') as { data: { game: { results: { outcome: string }[] } } }
  expect(saved.data.game.results.map((entry) => entry.outcome), 'the answer is saved before any animation ends').toEqual(['correct'])
  await expect(page.locator('.celebration .cheer')).toHaveText('Correct!')
  await expect(page.locator('.celebration .flying-coin')).toHaveCount(2)
  await expect(page.locator('.celebration .confetto')).not.toHaveCount(0)
  // The layer never takes input: Next works while it plays.
  await expect(page.locator('.celebration')).toHaveCSS('pointer-events', 'none')
  // The coins fly towards the balance of the bar, above the choices.
  const [coinTop, hudBottom] = await Promise.all([
    page.locator('.celebration .flying-coin').first().evaluate((node) => node.getBoundingClientRect().top),
    page.locator('.hud-stat[data-stat="coins"]').evaluate((node) => node.getBoundingClientRect().bottom),
  ])
  expect(coinTop).toBeGreaterThan(hudBottom)

  await expect(hudCoins(page)).toHaveText('2')
  await expect(page.locator('.hud-stat[data-stat="coins"]')).toHaveAttribute('title', /^Coins: 2\./)
  // The chip of the game shows the coins this game earned, and a screen reader gets the number at once.
  await expect(coins(page)).toHaveText('2')
  await expect(page.locator('.game-coins .visually-hidden').last()).toHaveText('2')
  await expect(page.locator('.trail-stop.is-next')).toHaveCount(1)
  await expect(page.locator('.celebration')).toBeEmpty()
  expect((await savedGame(page)).results).toHaveLength(1)
})

test('a wrong answer shakes the tile, glows red at the edge once and adds no coins', async ({ page }) => {
  await startParis(page)
  await (await wrongChoice(page, seededStops[0])).click()
  await expectState(page, 'result')
  await expect(page.locator('.choice.is-wrong')).toHaveCSS('animation-name', 'tile-shake')
  await expect(page.locator('.choice.is-correct')).toHaveCSS('animation-name', 'reveal-pulse')
  await expect(page.locator('.celebration .miss-glow')).toHaveCount(1)
  await expect(page.locator('.celebration .cheer, .celebration .flying-coin')).toHaveCount(0)
  await expect(coins(page)).toHaveText('0')
  await expect(page.locator('.celebration')).toBeEmpty()
})

test('each of the last five seconds pulses the ring and the number again', async ({ page }) => {
  await startParis(page, { pausedClock: true })
  await page.clock.runFor(20_000)
  await expect(timerValue(page)).toHaveText('5 s')
  const pulse = async () => [await timerValue(page).evaluate((node) => getComputedStyle(node).animationName), await page.locator('.timer').evaluate((node) => getComputedStyle(node, '::after').animationName)]
  const first = await pulse()
  await page.clock.runFor(1_000)
  await expect(timerValue(page)).toHaveText('4 s')
  const second = await pulse()
  expect(first.every((name) => name.startsWith('last-second'))).toBe(true)
  expect(second.every((name) => name.startsWith('last-second'))).toBe(true)
  expect(second, 'a new second restarts the pulse under the other name').not.toEqual(first)
})

const settings = (reducedMotion: boolean) => ({ locale: 'en', soundEnabled: true, volume: 0.6, vibrationEnabled: true, reducedMotion, untimed: false, shownHintIds: [] })

for (const [mode, setting] of [
  ['the system asks for reduced motion', false],
  ['the Reduce motion setting is on', true],
] as const) {
  test.describe(`when ${mode}`, () => {
    if (!setting) test.use({ reducedMotion: 'reduce' })

    test('no celebration plays: the counter, the marker and the tiles are final at once, the last seconds stand still', async ({ page }) => {
      await seedStorage(page, { settings: settings(setting) })
      await startParis(page, { pausedClock: true })
      await correctChoice(page, seededStops[0]).click()
      await expectState(page, 'result')
      expect(await coins(page).textContent()).toBe('2')
      expect(await hudCoins(page).textContent(), 'the balance of the bar changes at once, with no coins flying').toBe('2')
      await expect(page.locator('.celebration')).toBeEmpty()
      await expect(page.locator('.trail-stop.is-next')).toHaveCount(1)
      await expect(page.locator('.choice.is-correct')).toHaveCSS('animation-name', 'none')
      expect(await longMotion(page), 'right answer').toEqual([])

      await page.locator('.next').click()
      await expectState(page, 'question')
      await (await wrongChoice(page, seededStops[1])).click()
      await expectState(page, 'result')
      await expect(page.locator('.celebration')).toBeEmpty()
      await expect(page.locator('.choice.is-wrong')).toHaveCSS('animation-name', 'none')
      expect(await longMotion(page), 'wrong answer').toEqual([])

      await page.locator('.next').click()
      await expectState(page, 'question')
      await page.clock.runFor(21_000)
      await expect(timerValue(page)).toHaveText('4 s')
      await expect(timerValue(page)).toHaveCSS('animation-name', 'none')
      expect(await page.locator('.timer').evaluate((node) => getComputedStyle(node, '::after').animationName)).toBe('none')
      expect(await longMotion(page), 'last seconds').toEqual([])
    })
  })
}
