import { expect, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Catalog, Difficulty, Locale, Route, Stop } from '../src/content/types.ts'
import { dailyChallenge, startDailyGame, type DailyQuestionResult } from '../src/game/logic/dailyChallenge.ts'
import { startLevelGame, type GameQuestion, type GameState } from '../src/game/logic/game.ts'
import { firstPlayerProgress } from '../src/game/logic/playerProgress.ts'
import { coinBreakdown, type Wallet } from '../src/game/logic/rewards.ts'
import type { StopOutcome } from '../src/game/logic/run.ts'
import type { AnalyticsEvent } from '../src/platform/types.ts'

export const storageKey = (section: string) => `postcard-trail:${section}`

const readJson = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

export const readRoute = (cityId: string) => readJson(`../src/content/routes/${cityId}.json`) as Route
export const catalog = readJson('../src/content/catalog.json') as Catalog
export const paris = readRoute('paris')
/** Every stop of the released cities by ID. */
export const allStops = new Map<string, Stop>(catalog.cities.flatMap((city) => readRoute(city.id).stops.map((stop) => [stop.id, stop] as const)))
export const stopById = (stopId: string) => allStops.get(stopId) as Stop
export const cityName = (cityId: string, locale: Locale = 'en') => catalog.cities.find((city) => city.id === cityId)?.name[locale] ?? cityId

/** Ten cities without a flag question first: Paris, London, Rome, Berlin, Madrid, Amsterdam, Athens, Bratislava, Vienna, Lisbon. */
const defaultCities = catalog.cities.filter((city) => city.id !== 'prague').slice(0, 10)

/**
 * A level game as the game itself would deal and save it, but with chosen questions: by default the first question of
 * the level from each of the first ten cities in catalog order.
 */
export function levelGame(
  level: Difficulty = 'easy',
  { questionIds, gameId = 'seeded-game', untimed = false }: { questionIds?: string[]; gameId?: string; untimed?: boolean } = {},
): GameState {
  const ids = questionIds ?? defaultCities.map((city) => city.questionIds[level][0])
  const cityOf = (questionId: string) => catalog.cities.find((city) => city.questionIds[level].includes(questionId))?.id ?? ''
  return startLevelGame({
    deal: { level, questions: ids.map((questionId) => ({ questionId, cityId: cityOf(questionId), levelRoundNumber: 1 })) },
    stops: [...allStops.values()],
    gameId,
    startedAtMs: 1,
    progress: firstPlayerProgress(catalog),
    catalog,
    untimed,
    random: () => 0.5,
  })
}

/** A level game of the stop's level whose first question is that stop; nine other cities follow. */
export function gameStartingWith(stopId: string, gameId = 'seeded-game'): GameState {
  const stop = stopById(stopId)
  const cityId = catalog.cities.find((city) => city.questionIds[stop.difficulty].includes(stopId))?.id
  const others = catalog.cities.filter((city) => city.id !== cityId && city.id !== 'prague').slice(0, 9)
  return levelGame(stop.difficulty, { questionIds: [stopId, ...others.map((city) => city.questionIds[stop.difficulty][0])], gameId })
}

/** The daily challenge of the given UTC date as the game would start it. */
export function dailyGame(utcDate: string, gameId = 'seeded-daily'): GameState {
  const challenge = dailyChallenge(catalog, utcDate)
  if (!challenge) throw new Error(`No daily challenge on ${utcDate}`)
  return startDailyGame({ challenge, stops: [...allStops.values()], gameId, startedAtMs: 1, progress: firstPlayerProgress(catalog), catalog, untimed: false })
}

/** The question results a daily score saves for `game` played with `outcomes`, in slot order. */
export function dailyQuestionResults(game: GameState, outcomes: StopOutcome[]): DailyQuestionResult[] {
  return game.stops.map((question, index) => ({ cityId: question.cityId, questionId: question.stopId, outcome: outcomes[index] }))
}

/** The saved game as the page stored it. */
export async function savedGame(page: Page): Promise<GameState> {
  return (await savedSection<{ game: GameState }>(page, 'active-game')).game
}

/** The question on screen and its stop, read from the saved game, so the test never reads the answer from the page. */
export async function currentQuestion(page: Page): Promise<{ question: GameQuestion; stop: Stop; game: GameState }> {
  const game = await savedGame(page)
  const question = game.stops[game.stopIndex]
  return { question, stop: stopById(question.stopId), game }
}

/** The text of the bar's pill for a question before its result: a flag question names no city (K9). */
export function titleBeforeResult(question: GameQuestion, number: number, total: number, locale: Locale = 'en'): string {
  const count = locale === 'cs' ? `Otázka ${number} z ${total}` : `Question ${number} of ${total}`
  return question.hidesCityBeforeAnswer ? count : `${cityName(question.cityId, locale)} ${count}`
}

/** Answers the question on screen right or wrong by clicking (or tapping) the choice found by its label. */
export async function answer(page: Page, outcome: 'correct' | 'wrong', locale: Locale = 'en', press: (target: Locator) => Promise<void> = (target) => target.click()) {
  await expectState(page, 'question')
  const { stop } = await currentQuestion(page)
  await press(outcome === 'correct' ? correctChoice(page, stop, locale) : await wrongChoice(page, stop, locale))
  await expectState(page, 'result')
}

/** Plays the given outcomes from the question on screen, clicking Next after each. */
export async function playQuestions(page: Page, outcomes: ('correct' | 'wrong')[], locale: Locale = 'en') {
  for (const outcome of outcomes) {
    await answer(page, outcome, locale)
    await page.locator('.next').click()
  }
}

/** Seeds a saved game owned by no open tab; the title offers Continue. */
export async function seedGame(page: Page, game: GameState, sections: Record<string, unknown> = {}) {
  await seedStorage(page, { 'route-migration': { formatNoticePending: false }, ...sections, 'active-game': { ownerTabId: 'seeded-tab', game } })
}

/** Starts a new game with Play from the title and waits for its first question. */
export async function startNewGame(page: Page, { pausedClock = false } = {}) {
  if (pausedClock) await installClock(page)
  await page.goto('/')
  const play = page.locator('.title-play')
  await expect(play).toBeVisible()
  if (pausedClock) await pauseClock(page)
  await play.click()
  await expectState(page, 'question')
}

/** Continues the saved game from the title; a restored game waits in the pause, which Continue closes. */
export async function continueGame(page: Page) {
  await page.locator('.title-play').click()
  await page.getByRole('dialog').getByRole('button', { name: /^(Continue|Pokračovat)$/ }).click()
}

let seedings = 0

/** UTC days the tests install their clocks at, besides the real one. */
const seededClockDays = ['2026-11-30', '2026-12-05', '2026-12-10']

/**
 * The flight between two questions takes about 1.3 s in the game (tokens.css); a test that does not look at it flies in 400 ms,
 * as before, and gets no still picture with less motion, so the suite does not wait for every flight. A test of the
 * flight itself calls `realFlightTimes` first.
 */
async function shortFlights(page: Page) {
  await page.addInitScript(() => {
    const rule = ':root:root:not([data-real-flight]) { --duration-flight: 300ms; --duration-flight-hold: 100ms; --duration-flight-still: 0ms; }'
    document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: rule })))
  })
}

/** The flight with the times of the game. Call before the first navigation. */
export async function realFlightTimes(page: Page) {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.documentElement.setAttribute('data-real-flight', '')))
}

/** Writes saved sections before the first load only, so a reload keeps what the game saved since. Calls add up. */
export async function seedStorage(page: Page, sections: Record<string, unknown>) {
  await shortFlights(page)
  await page.addInitScript(
    ([flag, entries, firstPlayedKey, walletKey, clockDays]) => {
      if (sessionStorage.getItem(flag)) return
      sessionStorage.setItem(flag, '1')
      for (const [key, data] of entries) localStorage.setItem(key, JSON.stringify({ version: 1, data }))
      // The seeded player starts playing today, so the screens these tests open are not covered by the daily reward,
      // which comes from the 2nd day (the tests of the reward itself seed their own first day).
      const today = new Date().toISOString().slice(0, 10)
      if (localStorage.getItem(firstPlayedKey) === null) localStorage.setItem(firstPlayedKey, JSON.stringify({ version: 2, data: today }))
      // The saved games these tests start began at 1 ms, which would make the first day of playing 1970 and so offer
      // the reward on the title they come back to. A claim of 0 coins marks today, and the days the tests set their
      // clocks to, as claimed without paying anything.
      if (localStorage.getItem(walletKey) === null) {
        const dailyClaims = Object.fromEntries([today, ...clockDays].map((day) => [day, { day: 1, coins: 0, video: false }]))
        localStorage.setItem(walletKey, JSON.stringify({ version: 2, data: { earned: {}, helpSpent: {}, dailyClaims, purchases: {} } }))
      }
    },
    [
      `seeded-${++seedings}`,
      Object.entries(sections).map(([section, data]) => [storageKey(section), data] as const),
      storageKey('first-played'),
      storageKey('wallet'),
      seededClockDays,
    ] as const,
  )
}

export interface RewardsSeed {
  coins?: number
  purchases?: Record<string, number>
  /** UTC dates of the daily rewards already claimed, with the day of the series each paid. */
  dailyClaims?: Record<string, { day: number; coins: number; video: boolean }>
  /** The first UTC date of playing; the daily reward is offered from the day after. */
  firstPlayed?: string
  appearance?: { marker: string; frame: string; cardTheme: string }
}

/**
 * Seeds the reward sections, which are version 2 and so not written by `seedStorage`, before the first load only: the
 * coins as one finished game that earned them, what was bought and used, the daily rewards claimed and the first day of
 * playing. Calls add up.
 */
export async function seedRewards(page: Page, { coins = 0, purchases = {}, dailyClaims = {}, firstPlayed, appearance }: RewardsSeed) {
  const wallet = { earned: coins > 0 ? { 'seeded-coins': { answers: coins, stars: 0, pieces: 0, unlock: 0, doubled: false } } : {}, helpSpent: {}, dailyClaims, purchases }
  const sections: [string, unknown][] = [[storageKey('wallet'), wallet]]
  if (firstPlayed) sections.push([storageKey('first-played'), firstPlayed])
  if (appearance) sections.push([storageKey('appearance'), appearance])
  await page.addInitScript(
    ([flag, entries, walletKey, clockDays, offered]) => {
      if (sessionStorage.getItem(flag)) return
      sessionStorage.setItem(flag, '1')
      for (const [key, data] of entries) {
        // A test that does not name the first day of playing is not about the daily reward: see `seedStorage`.
        if (key === walletKey && !offered) {
          const today = new Date().toISOString().slice(0, 10)
          const quiet = Object.fromEntries([today, ...clockDays].map((day) => [day, { day: 1, coins: 0, video: false }]))
          localStorage.setItem(key, JSON.stringify({ version: 2, data: { ...(data as object), dailyClaims: { ...quiet, ...(data as { dailyClaims: object }).dailyClaims } } }))
        } else localStorage.setItem(key, JSON.stringify({ version: 2, data }))
      }
    },
    [`seeded-${++seedings}`, sections, storageKey('wallet'), seededClockDays, firstPlayed !== undefined] as const,
  )
}

/** Gives the player this many coins, as one finished game that earned them, before the first load only. */
export async function seedCoins(page: Page, coins: number, purchases: Record<string, number> = {}) {
  await seedRewards(page, { coins, purchases })
}

/** The balance as the wallet section stores it: what every tab and a reload derive their balance from. */
export async function storedBalance(page: Page): Promise<number> {
  const wallet = await savedSection<Wallet>(page, 'wallet')
  const gained = Object.values(wallet.earned).reduce((sum, coins) => sum + coinBreakdown(coins).total, 0)
  const claimed = Object.values(wallet.dailyClaims).reduce((sum, claim) => sum + claim.coins, 0)
  const spent = Object.values(wallet.helpSpent).reduce((sum, coins) => sum + coins, 0) + Object.values(wallet.purchases).reduce((sum, price) => sum + price, 0)
  return gained + claimed - spent
}

export const playState = (page: Page) => page.locator('.play')

export async function expectState(page: Page, state: 'loading' | 'error' | 'question' | 'result') {
  await expect(playState(page)).toHaveAttribute('data-state', state)
}

export const clockStart = new Date('2026-12-05T08:00:00Z').getTime()

/** A fake clock that moves only by `page.clock.runFor`, so the countdown is exact. Call before the first navigation. */
export async function installClock(page: Page) {
  await page.clock.install({ time: clockStart })
}

/** Stops the installed clock; the time then moves only by `runFor`. Call once the page has loaded. */
export async function pauseClock(page: Page) {
  await page.clock.pauseAt(clockStart + 60_000)
}

/** Keeps the gains the page plays through, so a test can tell whether it is silent. Call before the first navigation. */
export async function recordSoundOutputs(page: Page) {
  await page.addInitScript(() => {
    const outputs: GainNode[] = []
    Object.assign(window, { soundOutputs: outputs })
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (this instanceof GainNode && args[0] instanceof AudioDestinationNode) outputs.push(this)
      return connect.apply(this, args)
    } as typeof AudioNode.prototype.connect
  })
}

/** The levels of the cues and of the music. */
const soundLevels = (page: Page) => page.evaluate(() => (window as unknown as { soundOutputs: GainNode[] }).soundOutputs.map((output) => output.gain.value))

/** The browser closes the window of the wait for a video (and the ones of `under`) twice; it opens again and the sound stays muted. */
export async function closeWaitTwice(page: Page, wait: Locator, under?: Locator) {
  await expect.poll(() => soundLevels(page), 'the sound is muted for the spot').toEqual([0, 0])
  for (let close = 0; close < 2; close++) {
    await expect(wait).toBeVisible()
    const windows = await Promise.all([wait, ...(under ? [under] : [])].map((window) => window.elementHandle()))
    // Resolves once the app has handled the `close` event of every window.
    await page.evaluate(
      (dialogs) =>
        Promise.all(
          dialogs.map((dialog) => {
            const handled = new Promise((resolve) => dialog?.addEventListener('close', resolve, { once: true }))
            ;(dialog as HTMLDialogElement).close()
            return handled
          }),
        ),
      windows,
    )
  }
  const { x, y, width, height } = (await wait.boundingBox())!
  expect(await wait.evaluate((dialog, point) => dialog.contains(document.elementFromPoint(point.x, point.y)), { x: x + width / 2, y: y + height / 2 }), 'the wait is on top').toBe(true)
  // Sound given back would be heard by now: the cues return at once, the music fades in.
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(await soundLevels(page), 'the sound stays muted').toEqual([0, 0])
}

/** The stops of the default seeded Easy game in play order: PAR01, LON01, ROM01 and on. */
export const seededStops: Stop[] = levelGame().stops.map((question) => stopById(question.stopId))

/**
 * Seeds the default Easy game (first question PAR01) and continues it from the title, so a test knows every question;
 * the restored game waits in the pause, which Continue closes. `pausedClock` stops the clock once the title is up.
 */
export async function startParis(page: Page, { pausedClock = false, game = levelGame() }: { pausedClock?: boolean; game?: GameState } = {}) {
  await seedGame(page, game)
  if (pausedClock) await installClock(page)
  await page.goto('/')
  await expect(page.locator('.title-play')).toBeVisible()
  if (pausedClock) await pauseClock(page)
  await continueGame(page)
  await expectState(page, 'question')
  // The pause hands the focus back to its button once it has closed.
  await expect(page.locator('[data-focus-id="play-pause"]')).toBeFocused()
}

export const correctLabel = (stop: Stop, locale: Locale = 'en') =>
  stop.choices.find((choice) => choice.id === stop.correctChoiceId)?.label[locale] ?? ''

/** The choice button with this name, found by its label so the test never reads the answer from the page. */
export const choiceNamed = (page: Page, label: string): Locator =>
  page.locator('.choice').filter({ has: page.locator('.choice-label').getByText(label, { exact: true }) })

export const correctChoice = (page: Page, stop: Stop, locale: Locale = 'en') => choiceNamed(page, correctLabel(stop, locale))

/** A wrong choice that is still shown, also after 50:50. */
export async function wrongChoice(page: Page, stop: Stop, locale: Locale = 'en'): Promise<Locator> {
  for (const choice of stop.choices) {
    if (choice.id === stop.correctChoiceId) continue
    const button = choiceNamed(page, choice.label[locale])
    if (!(await button.evaluate((node) => node.classList.contains('is-removed')))) return button
  }
  throw new Error(`No wrong choice is shown for ${stop.id}.`)
}

/**
 * Gives the local adapter a portal that can stop offering videos in the session (CrazyGames `adsDisabled`); call it
 * before the page opens. The function returned stops them, together with the result of the next spot.
 */
export async function stoppableAds(page: Page): Promise<() => Promise<void>> {
  await page.route('**/src/platform/local.ts*', async (route) => {
    const response = await route.fetch()
    const source = await response.text()
    const offered = 'rewardedAdsOffered: () => adsOffered'
    expect(source).toContain(offered)
    await route.fulfill({ response, body: source.replace(offered, 'rewardedAdsOffered: () => adsOffered && !window.adsStopped') })
  })
  return () => page.evaluate(() => void Object.assign(window, { adsStopped: true }))
}

export async function recordedEvents(page: Page): Promise<AnalyticsEvent[]> {
  return page.evaluate(() => (window as unknown as { __postcardTrail: { recordedEvents(): AnalyticsEvent[] } }).__postcardTrail.recordedEvents())
}

export async function savedSection<T>(page: Page, section: string): Promise<T> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.data, storageKey(section))
}

/** Plays every remaining stop of the route with the given outcome and clicks Next after each. */
export async function playStops(page: Page, stops: Stop[], outcome: 'correct' | 'wrong', locale: Locale = 'en') {
  for (const stop of stops) {
    await expectState(page, 'question')
    await (outcome === 'correct' ? correctChoice(page, stop, locale) : await wrongChoice(page, stop, locale)).click()
    await expectState(page, 'result')
    await page.locator('.next').click()
  }
}

/**
 * The checks of docs/design/check-layout.mjs over the real game screen: every target reachable and on top, the time,
 * lifelines, Next, verdict and zoom button in view without scrolling, no word broken inside a choice name, the
 * `has-more` signal when choices are cut, 44 px targets and no horizontal scrolling. The prototype's `markMore()` is
 * the game's scroll listener here. On top of those: the scene caption is reachable, uncovered and not cut; the result's
 * verdict and sentence are in view, never faded by a mask, and the result covers no choice; the 50:50 hint lies inside
 * the card, clear of the level and the question, and its text stays inside it;
 * exactly one zoom button is shown in the question and the result, none while the scene loads or failed.
 */
export async function inspectPlayLayout(page: Page) {
  return page.evaluate(async () => {
    // The card turning into the result and the scene coming in move the boxes; measure what they come to rest on.
    // A cancelled animation rejects: it is gone, which is as good as finished. The pieces flying in the celebration
    // layer (confetti, coins, ribbon, marker) lie over the screen and move no box, so the measure does not wait for them.
    const movesBoxes = (animation: Animation) => !((animation.effect as KeyframeEffect | null)?.target as Element | null)?.closest('.celebration')
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity && movesBoxes(animation))
        .map((animation) => animation.finished),
    )
    const visible = (el: Element) => {
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0
    }
    // The scene caption and the 50:50 hint are visual only and so sit in `aria-hidden`; every other target outside it.
    const shown = (el: Element) => visible(el) && !el.closest('[aria-hidden="true"]')
    const captions = [...document.querySelectorAll<HTMLElement>('.scene-caption')].filter(visible)
    const covered = (el: Element) => {
      const r = el.getBoundingClientRect()
      const fx = (f: number) => r.left + r.width * f
      const fy = (f: number) => r.top + r.height * f
      const points = [[fx(0.2), fy(0.25)], [fx(0.8), fy(0.25)], [fx(0.2), fy(0.75)], [fx(0.8), fy(0.75)], [fx(0.5), fy(0.5)], [fx(0.5), r.top + 1.5], [fx(0.5), r.bottom - 1.5]]
      return points.some(([x, y]) => {
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true
        const hit = document.elementFromPoint(x, y)
        return !(hit && (el.contains(hit) || hit.closest('.choice-mark')?.parentElement === el))
      })
    }
    const className = (el: Element) => (typeof el.className === 'string' ? el.className : el.getAttribute('class') ?? '')
    // After the answer the question stays only for a screen reader, clipped to a pixel under the result.
    const resultShown = document.querySelector<HTMLElement>('.play')?.dataset.state === 'result'
    const targets = [...document.querySelectorAll('.choice, .lifeline, .timer, .next, .scene-error button, .icon-button, .zoom-button, .question, .result-verdict, .result-sentence')]
      .filter(shown)
      .filter((el) => !(resultShown && el.classList.contains('question')))
      .concat(captions)
    const scrollers = [...document.querySelectorAll<HTMLElement>('.play-main')]
    const reachable = (el: Element) => {
      if (!covered(el)) return true
      for (const block of ['nearest', 'center', 'start', 'end'] as const) {
        el.scrollIntoView({ block })
        if (!covered(el)) return true
      }
      for (const position of [0, 1e6]) {
        scrollers.forEach((s) => s.scrollTo(0, position))
        if (!covered(el)) return true
      }
      return false
    }
    // The rest is checked where the screen itself put the scrollers: at the top for a question, on the result after an answer.
    const shownAt = scrollers.map((el) => el.scrollTop)
    const hidden = targets.filter((el) => !reachable(el)).map(className)
    scrollers.forEach((el, index) => el.scrollTo(0, shownAt[index]))
    const play = document.querySelector<HTMLElement>('.play')
    scrollers.forEach((el) => el.dispatchEvent(new Event('scroll')))
    const mustSee = [...document.querySelectorAll('.timer, .lifeline, .next, .result-verdict, .result-sentence, .zoom-button')].filter(shown)
    const notInView = mustSee.filter(covered).map(className)
    const overlapping = (a: Element, b: Element) => {
      const r = a.getBoundingClientRect()
      const q = b.getBoundingClientRect()
      return Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1
    }
    const masked = [...document.querySelectorAll('.result-verdict, .result-sentence')].filter(shown).concat(captions).filter((el) => {
      for (let node: Element | null = el; node; node = node.parentElement) if (getComputedStyle(node).maskImage !== 'none') return true
      return false
    })
    const result = document.querySelector('.result')
    const resultOverChoices =
      play?.dataset.state === 'result' && result && [...document.querySelectorAll('.choice')].some((choice) => overlapping(choice, result))
    const captionCut = captions.filter((el) => el.scrollHeight > el.clientHeight + 1)
    // The hint sits in the card's meta row, beside the level: inside the card, clear of the level chip and of the question.
    const hint = document.querySelector('.lifeline-hint')
    const hintOver = new Set<string>()
    if (hint && visible(hint)) {
      const card = document.querySelector('.card')
      const r = hint.getBoundingClientRect()
      const box = card?.getBoundingClientRect()
      if (!box || r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom) hintOver.add('outside the card')
      for (const other of document.querySelectorAll('.difficulty, .question')) if (overlapping(hint, other)) hintOver.add(className(other))
    }
    // Every word of the hint stays inside its padding, so no letter touches or leaves the edge of the label. Words, not
    // lines: the space at the end of a wrapped line may hang into the padding.
    const hintWordsOut: string[] = []
    const hintText = hint?.firstChild
    if (hint && hintText && visible(hint)) {
      const r = hint.getBoundingClientRect()
      const s = getComputedStyle(hint)
      let start = 0
      for (const word of (hintText.textContent ?? '').split(' ')) {
        const range = document.createRange()
        range.setStart(hintText, start)
        range.setEnd(hintText, start + word.length)
        start += word.length + 1
        const box = range.getBoundingClientRect()
        if (box.left < r.left + parseFloat(s.paddingLeft) - 0.5 || box.right > r.right - parseFloat(s.paddingRight) + 0.5) hintWordsOut.push(word)
      }
    }
    const brokenWords: string[] = []
    for (const label of document.querySelectorAll('.choice-label')) {
      if (!shown(label)) continue
      const node = label.firstChild
      if (!node) continue
      const text = node.textContent ?? ''
      let start = 0
      for (const word of text.split(/(?=[\s-])|(?<=[\s-])/)) {
        const range = document.createRange()
        range.setStart(node, start)
        range.setEnd(node, start + word.length)
        start += word.length
        if (word.trim() && new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) brokenWords.push(word)
      }
      if (label.scrollWidth > label.clientWidth + 1) brokenWords.push('overflow:' + text)
    }
    const choicesOut = [...document.querySelectorAll('.choice')].filter(shown).filter(covered).length
    const unsignalled = play?.dataset.state !== 'result' && choicesOut > 0 && !document.querySelector('.play-main')?.classList.contains('has-more')
    const small = [...document.querySelectorAll('button')]
      .filter(shown)
      .filter((b) => {
        const r = b.getBoundingClientRect()
        return r.width < 44 || r.height < 44
      })
      .map(className)
    // The scene can be enlarged in the question and the result, from exactly one button: the scene's corner, or the
    // result band in the portrait result.
    const zoomsShown = [...document.querySelectorAll('.zoom-button')].filter(shown).length
    const zoomsExpected = play?.dataset.state === 'question' || play?.dataset.state === 'result' ? 1 : 0
    return {
      scene: Math.round(document.querySelector('.scene-frame')?.getBoundingClientRect().width ?? 0),
      actionRowHeight: Math.round(document.querySelector('.action-row')?.getBoundingClientRect().height ?? 0),
      problems: [
        ...hidden.map((name) => `hidden ${name}`),
        ...notInView.map((name) => `not in view ${name}`),
        ...brokenWords.map((word) => `broken ${word}`),
        ...small.map((name) => `small ${name}`),
        ...(document.documentElement.scrollWidth > innerWidth ? ['scrolls horizontally'] : []),
        ...(unsignalled ? ['hidden choices without the has-more signal'] : []),
        ...masked.map((el) => `masked ${className(el)}`),
        ...(resultOverChoices ? ['the result covers a choice'] : []),
        ...captionCut.map(() => 'the scene caption is cut'),
        ...[...hintOver].map((name) => `the 50:50 hint covers ${name}`),
        ...hintWordsOut.map((word) => `the 50:50 hint word ${word} leaves its padding`),
        ...(zoomsShown === zoomsExpected ? [] : [`${zoomsShown} zoom buttons shown, ${zoomsExpected} expected`]),
      ],
    }
  })
}

/** The page text and accessible names outside the choice buttons, where `Stop.place` must not appear before the answer. */
export async function textOutsideChoices(page: Page): Promise<string> {
  return page.evaluate(() => {
    const outside = (node: Element) => !node.closest('.choice')
    const clone = document.body.cloneNode(true) as HTMLElement
    clone.querySelectorAll('.choice, script').forEach((node) => node.remove())
    const texts = [clone.textContent ?? '']
    for (const node of document.querySelectorAll('[aria-label], [alt], [title]')) {
      if (outside(node)) texts.push(...['aria-label', 'alt', 'title'].map((name) => node.getAttribute(name) ?? ''))
    }
    for (const node of document.querySelectorAll('[aria-describedby]')) {
      if (!outside(node)) continue
      for (const id of (node.getAttribute('aria-describedby') ?? '').split(/\s+/)) texts.push(document.getElementById(id)?.textContent ?? '')
    }
    return texts.join('\n').toLowerCase()
  })
}
