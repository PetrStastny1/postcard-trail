import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { dailyQuestionResults, expectState, recordedEvents, savedSection, seedGame, storageKey } from './game.ts'
import { dailyGameBeforeLastNext, levelGameBeforeLastNext } from './screens.ts'

/*
 * Across tabs: tab A plays the last Next of a game while its store refuses the rewards, so the game stays saved in its
 * summary phase. Tab B, open before that, must complete it and never offer it to continue or to discard.
 */

const today = '2026-12-05'
// One more right Easy answer of Paris (PAR01 in the game) earns its postcard.
const parisOneRight = { 'correct-questions': ['PAR03'], 'played-questions': ['PAR03'], 'unlocked-levels': ['easy', 'hard'] }

type Kind = 'level' | 'daily'

/** Tab A opens on the title with an Easy game (4 right) or today's daily challenge (2 right) one Next before its summary. */
async function openTabA(page: Page, kind: Kind) {
  await page.clock.install({ time: new Date(`${today}T08:00:00Z`) })
  await seedGame(page, kind === 'level' ? levelGameBeforeLastNext(4) : dailyGameBeforeLastNext(today, 2), parisOneRight)
  await page.goto('/')
}

/** Continue from the title up to the last result, which takes the game over in this tab. */
async function continueToLastResult(page: Page) {
  await page.locator('.title-play').click()
  await page.getByRole('dialog', { name: 'Paused' }).locator('.sheet-body .primary').click()
  await expectState(page, 'result')
}

/** Tab A continues the game up to its last result; its store will refuse the rewards. */
async function tabA(page: Page, kind: Kind) {
  await openTabA(page, kind)
  await continueToLastResult(page)
  await refuseRewards(page, kind)
}

async function refuseRewards(page: Page, kind: Kind) {
  await page.evaluate((rewardsKey) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === rewardsKey) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  }, storageKey(kind === 'level' ? 'games' : 'daily-scores'))
}

/** Tab A's last Next: the summary shows, the rewards stay unsaved and the game stays saved in its summary phase. */
async function finishInTabA(page: Page, kind: Kind) {
  await page.locator('.next').click()
  await expect(page.getByRole('heading', { name: kind === 'level' ? 'Game complete' : 'Daily challenge done' })).toBeVisible()
}

async function openTabB(context: BrowserContext): Promise<Page> {
  const tabB = await context.newPage()
  await tabB.clock.install({ time: new Date(`${today}T08:00:00Z`) })
  await tabB.goto('/')
  await expect(tabB.locator('.title-play')).toHaveText(/^Continue · /)
  return tabB
}

/** The rewards of tab A's game, as tab B completed them. */
async function expectRewardsOf(tabB: Page, kind: Kind) {
  if (kind === 'level') {
    expect(Object.values((await savedSection(tabB, 'games')) as object)).toEqual([{ level: 'easy', correct: 4 }])
    expect(await savedSection(tabB, 'unlocked-levels')).toEqual(['easy', 'hard'])
  } else {
    const questions = dailyQuestionResults(dailyGameBeforeLastNext(today, 2), ['correct', 'correct', 'wrong', 'wrong', 'wrong'])
    expect(await savedSection(tabB, 'daily-scores')).toEqual({ [today]: { correct: 2, questionCount: 5, questions } })
  }
}

const discardDialog = (page: Page, kind: Kind) => page.getByRole('dialog', { name: kind === 'level' ? 'Discard your Easy game in progress?' : 'Discard your daily challenge in progress?' })

/** Play of a level other than the saved game's: Hard over a saved Easy game, Easy over a saved daily challenge. */
const otherLevel = (kind: Kind) => (kind === 'level' ? 'hard' : 'easy')

async function playFromLevels(page: Page, kind: Kind) {
  await page.getByRole('button', { name: 'Levels' }).click()
  await page.locator('.level-card').filter({ has: page.getByRole('heading', { name: kind === 'level' ? 'Hard' : 'Easy' }) }).getByRole('button').click()
}

test('a tab open on the title before another tab fails to save the rewards completes the game and offers Play', async ({ page, context }) => {
  await tabA(page, 'level')
  const tabB = await openTabB(context)

  await finishInTabA(page, 'level')

  await expect(tabB.locator('.title-play')).toHaveText('Play · Easy')
  await expect(tabB.locator('.title-progress li').nth(2)).toHaveText('11 star in total')
  expect(await savedSection(tabB, 'active-game')).toBeNull()
  await expectRewardsOf(tabB, 'level')
  expect(await recordedEvents(tabB)).toEqual([])
})

test('a tab open on the map before another tab fails to save the rewards redraws the map and starts without asking', async ({ page, context }) => {
  await tabA(page, 'level')
  const tabB = await openTabB(context)
  await tabB.getByRole('button', { name: 'Map' }).click()
  const paris = tabB.locator('.city-row').filter({ has: tabB.locator('.city-name').getByText('Paris', { exact: true }) })
  // Tab A's checkpoints have counted the right answer at PAR01 already.
  await expect(paris.locator('.city-count > [aria-hidden="true"]')).toHaveText('2/10')
  await expect(paris.locator('.stamp[data-piece="postcard"]')).toHaveAttribute('data-earned', 'true')

  await finishInTabA(page, 'level')

  await expect(tabB.locator('.map-screen')).toBeVisible()
  await tabB.locator('.window-bar').getByRole('button', { name: 'Home' }).click()
  await expect(tabB.locator('.title-play')).toHaveText('Play · Easy')
  await playFromLevels(tabB, 'level')
  await expectState(tabB, 'question')
  await expect(tabB.getByRole('dialog')).toHaveCount(0)
  await expectRewardsOf(tabB, 'level')
  expect(await recordedEvents(tabB)).toEqual([{ name: 'game_started', mode: 'hard', resumed: false }])
})

for (const kind of ['level', 'daily'] as const) {
  test(`Discard and start in a confirmation opened before a ${kind} game fails to save completes that game and discards nothing`, async ({ page, context }) => {
    await tabA(page, kind)
    const tabB = await openTabB(context)
    await playFromLevels(tabB, kind)
    await expect(discardDialog(tabB, kind)).toBeVisible()

    await finishInTabA(page, kind)

    await discardDialog(tabB, kind).getByRole('button', { name: 'Discard and start' }).click()
    await expectState(tabB, 'question')
    await expectRewardsOf(tabB, kind)
    expect(await recordedEvents(tabB)).toEqual([{ name: 'game_started', mode: otherLevel(kind), resumed: false }])
  })
}

test('Discard and start from the daily overview, opened before the level game fails to save, completes it and starts the daily game', async ({ page, context }) => {
  await tabA(page, 'level')
  const tabB = await openTabB(context)
  await tabB.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await tabB.getByRole('button', { name: 'Start' }).click()
  await expect(discardDialog(tabB, 'level')).toBeVisible()

  await finishInTabA(page, 'level')

  await discardDialog(tabB, 'level').getByRole('button', { name: 'Discard and start' }).click()
  await expectState(tabB, 'question')
  await expect(tabB.locator('.trail li')).toHaveCount(5)
  await expectRewardsOf(tabB, 'level')
  expect(await recordedEvents(tabB)).toEqual([{ name: 'game_started', mode: 'daily', resumed: false }])
})

test('a tab showing Game paused completes the game another tab failed to save, and Home offers Play', async ({ page, context }) => {
  await openTabA(page, 'level')
  const tabB = await openTabB(context)
  await continueToLastResult(tabB)
  // Tab A takes the game over, so tab B stops with the "Game paused" window.
  await continueToLastResult(page)
  const paused = tabB.getByRole('dialog', { name: 'Game paused' })
  await expect(paused).toBeVisible()
  await refuseRewards(page, 'level')

  await finishInTabA(page, 'level')

  await paused.locator('.sheet-body').getByRole('button', { name: 'Home' }).click()
  await expect(tabB.locator('.title-play')).toHaveText('Play · Easy')
  expect(await savedSection(tabB, 'active-game')).toBeNull()
  await expectRewardsOf(tabB, 'level')
  const events = await recordedEvents(tabB)
  expect(events.filter((event) => event.name === 'game_left')).toEqual([])
  expect(events.filter((event) => event.name === 'game_started')).toHaveLength(1)
})

test('a game that fails to save while the routes of Discard and start load is completed, not discarded', async ({ page, context }) => {
  await tabA(page, 'level')
  const tabB = await openTabB(context)
  const held: (() => void)[] = []
  await tabB.route('**/src/content/routes/*.json*', (route) => {
    held.push(() => void route.continue())
  })
  await playFromLevels(tabB, 'level')
  await discardDialog(tabB, 'level').getByRole('button', { name: 'Discard and start' }).click()
  await expect.poll(() => held.length).toBeGreaterThan(0)

  await finishInTabA(page, 'level')
  for (const release of held) release()

  await expectState(tabB, 'question')
  await expectRewardsOf(tabB, 'level')
  expect(await recordedEvents(tabB)).toEqual([{ name: 'game_started', mode: 'hard', resumed: false }])
})

test('a daily overview open before another tab fails to save the daily result shows today as done', async ({ page, context }) => {
  await tabA(page, 'daily')
  const tabB = await openTabB(context)
  await tabB.getByRole('button', { name: 'Daily challenge', exact: true }).click()
  await expect(tabB.getByRole('button', { name: 'Continue 5/5' })).toBeVisible()

  await finishInTabA(page, 'daily')

  await expect(tabB.locator('.daily-state')).toHaveText('Done for today. A new challenge comes tomorrow.')
  await expect(tabB.locator('.daily .daily-facts > div')).toHaveText([/^Today’s score2\/5$/, /^Day streak1 day$/])
  await expect(tabB.locator('.daily-actions').getByRole('button')).toHaveText(['Play · Easy'])
  expect(await savedSection(tabB, 'active-game')).toBeNull()
  await expectRewardsOf(tabB, 'daily')
  expect(await recordedEvents(tabB)).toEqual([])
})

test('a collection open before another tab fails to save the rewards shows the new postcard', async ({ page, context }) => {
  await openTabA(page, 'level')
  const tabB = await openTabB(context)
  await tabB.getByRole('button', { name: 'Collection' }).click()
  await expect(tabB.locator('.collection-count')).toHaveText('Postcards 0/20 · collection 0/60')
  await continueToLastResult(page)
  await refuseRewards(page, 'level')

  await finishInTabA(page, 'level')

  await expect(tabB.locator('.collection-count')).toHaveText('Postcards 1/20 · collection 1/60')
  await expect(tabB.locator('.postcard-card[data-earned="true"] .postcard-name')).toHaveText('Paris')
  await expectRewardsOf(tabB, 'level')
})

test('Continue does not start when another tab replaced the game while its routes loaded', async ({ page }) => {
  const otherGame = levelGameBeforeLastNext(3, 'other-game')
  await seedGame(page, levelGameBeforeLastNext(0))
  const held: (() => void)[] = []
  await page.route('**/src/content/routes/*.json*', (route) => {
    held.push(() => void route.continue())
  })
  await page.goto('/')
  await page.locator('.title-play').click()
  await expect.poll(() => held.length).toBeGreaterThan(0)
  const otherSave = JSON.stringify({ version: 1, data: { ownerTabId: 'other-tab', game: otherGame } })
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [storageKey('active-game'), otherSave])
  for (const release of held) release()

  await expect(page.locator('#app')).not.toHaveAttribute('data-route-loading')
  await expect(page.locator('.play')).toHaveCount(0)
  await expect(page.locator('.title-play')).toBeFocused()
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey('active-game'))).toBe(otherSave)
  expect(await recordedEvents(page)).toEqual([])
})
