import type { Locale, Stop } from '../../content/types.ts'
import { t, type MessageKey } from '../../i18n/index.ts'
import { countUp } from '../../ui/countUp.ts'
import { element } from '../../ui/element.ts'
import { landPaths, type MapPoint } from '../../ui/europeMap.ts'
import type { Appearance } from '../logic/appearances.ts'
import type { CollectionPiece, PieceProgress } from '../logic/collection.ts'
import type { GameQuestion, GameState } from '../logic/game.ts'
import { coinsPerCorrectAnswer, dailyRewardSeries } from '../logic/rewards.ts'
import { currentStop, type HelpOffer, type QuestionHelp, type StopOutcome } from '../logic/run.ts'
import type { TravellerId } from '../logic/travellers.ts'
import { createAvatar } from './avatar.ts'
import { createCelebration } from './celebration.ts'
import { playIcon, playIconButton, playIcons, type PlayIcon } from './playIcons.ts'
import { fitQuestion } from './questionFit.ts'

export type SceneStatus = 'loading' | 'ready' | 'error'

export interface PlayScene {
  status: SceneStatus
  /** The decoded scene of the current stop, `null` until it is ready. */
  image: HTMLImageElement | null
  /** Listed in `public/scenes/placeholders.json`: the scene description is shown under the image. */
  placeholder: boolean
}

/** What the current answer is worth for the collection; never the city's name. */
export interface PlayStake {
  piece: CollectionPiece
  /** `null` for a flag question, where even the count could hint at the city. */
  progress: PieceProgress | null
  /** This answer earned the piece. */
  earnedNow: boolean
}

/** The player's totals in the bar, read from the save once per question and with its result. */
export interface PlayHud {
  /** Postcards of the collection. */
  postcards: number
  /** Silver and gold stamps of the collection. */
  stamps: number
  coins: number
  /** Claimed days of the running daily reward series, 0–7; its 7th day is the gift. */
  rewardDays: number
}

export interface PlayView {
  locale: Locale
  game: GameState
  question: GameQuestion
  /** The route stop of the current question. */
  stop: Stop
  /** The city of the current question; shown only when the question may name it or once its result is shown. */
  cityName: string
  stake: PlayStake
  scene: PlayScene
  remainingMs: number
  /** What the player can do with each help now; a paid one shows its price on the button. */
  helpOffers: Record<QuestionHelp, HelpOffer>
  /** The used appearance of each slot. */
  appearance: Appearance
  /** The one-time "Removes two choices" label in the question card (brief §6). */
  fiftyFiftyHint: boolean
  /** The one-time label by the pause button that skipping is inside (brief §6). */
  skipHint: boolean
  hud: PlayHud
  /** The chosen traveller in the medal of the bar; a choice in settings over the pause takes it at once. */
  traveller: TravellerId
}

export interface PlayHandlers {
  onLeave(): void
  onPause(): void
  /** A tap on the avatar: the choice of the traveller. */
  onAvatar(): void
  /** `returnFocusId` is the zoom button that was used, where the focus returns when the zoom closes. */
  onZoom(returnFocusId: string): void
  onRetry(): void
  onChoose(choiceId: string): void
  /** A free help is used at once, a paid one opens the help window; the caller decides. */
  onHelp(help: QuestionHelp): void
  onNext(): void
  /** The avatar's facepalm lands: its sound goes through the game's feedback. */
  onAvatarSlap(): void
}

/** One end of the flight between two questions: a city, or `null` for a flag question's hidden city. */
export interface FlightCity {
  name: string
  point: MapPoint
}

export interface PlayScreen {
  element: HTMLElement
  show(view: PlayView): void
  /**
   * The dot flies from the last city to the next one over the schematic Europe and holds there while the name of the
   * destination stands out; resolves when the question may come. A tap, a click or Enter skips the rest. `still`:
   * less motion, a still picture of both cities for a moment instead.
   */
  fly(from: FlightCity, to: FlightCity | null, still: boolean): Promise<void>
}

/** A time of tokens.css in ms (`--duration-flight` and its kin); `ms` and `s` both read. */
function durationOf(node: Element, property: string): number {
  const value = getComputedStyle(node).getPropertyValue(property).trim()
  const amount = parseFloat(value)
  if (Number.isNaN(amount)) return 0
  return value.endsWith('ms') ? amount : amount * 1000
}

/** Stake lines by piece: its name with the count, collected, newly earned, and the name alone for a flag question. */
const stakeKeys = {
  postcard: { count: 'stake.postcard', owned: 'stake.postcardOwned', earned: 'stake.postcardEarned', hidden: 'stake.postcardHidden' },
  silver: { count: 'stake.silver', owned: 'stake.silverOwned', earned: 'stake.silverEarned', hidden: 'stake.silverHidden' },
  gold: { count: 'stake.gold', owned: 'stake.goldOwned', earned: 'stake.goldEarned', hidden: 'stake.goldHidden' },
} as const satisfies Record<CollectionPiece, Record<string, MessageKey>>

function stakeText({ piece, progress, earnedNow }: PlayStake): string {
  const keys = stakeKeys[piece]
  if (progress === null) return t(keys.hidden)
  if (earnedNow) return t(keys.earned)
  if (progress.earned) return t(keys.owned)
  return t(keys.count, { count: progress.correct })
}

/** The short chip of a low frame: stamps lose their colour, the postcard keeps its name. */
function shortStakeText({ piece, progress, earnedNow }: PlayStake, fullText: string): string {
  if (piece === 'postcard') return fullText
  if (progress === null) return t('stake.stampHiddenShort')
  if (earnedNow || progress.earned) return t('stake.stampOwnedShort')
  return t('stake.stampShort', { count: progress.correct })
}

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

type PlayState = 'loading' | 'error' | 'question' | 'result'

/** The route marker of each appearance of the marker slot. */
const markerIcons: Record<string, PlayIcon> = { plane: 'plane', train: 'train', yacht: 'yacht', 'cable-car': 'cableCar' }

/** Below this height a landscape frame has no room for the long stake text. */
const lowFrame = '(orientation: landscape) and (max-height: 380px)'

const lastSeconds = 5000

/** The pictures of the approved premium screen (docs/design/approved-premium/), served from public/premium/. */
const premiumArt = (name: string) => `${import.meta.env.BASE_URL}premium/${name}.webp`

/** A counter of the bar: an icon, the spoken name and the number; the name is also its tooltip. */
function hudStat(kind: 'postcards' | 'coins' | 'stamps') {
  const label = element('span', { class: 'visually-hidden' })
  const value = element('span', { class: 'hud-value' })
  const icon = kind === 'coins' ? playIcon('coin', 'hud-icon') : element('span', { class: 'hud-icon', 'aria-hidden': 'true' })
  icon.setAttribute('aria-hidden', 'true')
  return { node: element('p', { class: 'hud-stat', 'data-stat': kind }, icon, label, value), label, value }
}

const verdicts = {
  correct: { icon: 'check', key: 'play.verdict.correct' },
  wrong: { icon: 'close', key: 'play.verdict.wrong' },
  timeout: { icon: 'timer', key: 'play.verdict.timeout' },
  skipped: { icon: 'clapperboard', key: 'play.verdict.skipped' },
} as const satisfies Record<StopOutcome, { icon: PlayIcon; key: MessageKey }>

/** The verdict with the streak it keeps, and the sentence about the place. */
function resultLines(outcome: StopOutcome, streak: number, sentence: string): HTMLElement[] {
  const { icon, key } = verdicts[outcome]
  const streakNote =
    (outcome === 'correct' || outcome === 'skipped') && streak >= 2 ? [element('span', { class: 'result-streak' }, playIcon('flame'), `${t('play.streak')} ${streak}`)] : []
  return [
    element('p', { class: 'result-verdict' }, playIcon(icon, 'result-icon'), element('span', { class: 'result-word' }, t(key)), ...streakNote),
    element('p', { class: 'result-sentence' }, sentence),
  ]
}

/**
 * The question and result screen (docs/design/STYLE.md, variant B): the blurred scene is the backdrop, the bar and the
 * route sit on glass, the question is a card that turns into the result, and the choices are tiles under the scene.
 * The skeleton stays for the whole run; a new stop or language rebuilds the parts with text, and every other
 * change only updates states in place, so a press on a choice is never lost to a re-render.
 */
export function createPlayScreen(
  handlers: PlayHandlers,
  flightCut: { x: number; y: number; width: number; height: number },
  /** Less motion is asked for: no celebration plays, every state is final at once. */
  still: () => boolean,
): PlayScreen {
  const backdrop = element('div', { class: 'play-backdrop', 'aria-hidden': 'true' })

  const leave = playIconButton('close', '', { class: 'play-icon-button', 'data-focus-id': 'play-leave' })
  leave.addEventListener('click', handlers.onLeave)
  const pause = playIconButton('pause', '', { class: 'play-icon-button pause-button', 'data-focus-id': 'play-pause' })
  pause.addEventListener('click', handlers.onPause)
  let city = element('span', { class: 'play-city' })
  let count = element('span', { class: 'play-count' })
  // The trail is one picture for a screen reader; its circles are the same on glass under the bar and inside the pill.
  const trail = element('ol', { class: 'trail', role: 'img' })
  // The chest at the end of the route is the reward of a finished game; a picture only.
  const chest = element('img', { class: 'trail-chest', src: premiumArt('chest'), alt: '', 'aria-hidden': 'true', draggable: 'false' })
  const title = element('div', { class: 'play-title' }, element('span', { class: 'play-pill' }, city, ' ', count), trail, chest)
  const avatar = createAvatar({ playSlap: handlers.onAvatarSlap, reducedMotion: still })
  const hudStats = { postcards: hudStat('postcards'), coins: hudStat('coins'), stamps: hudStat('stamps') }
  const hud = element('div', { class: 'hud' }, hudStats.postcards.node, hudStats.coins.node, hudStats.stamps.node)
  const logo = element('img', { class: 'play-logo', src: premiumArt('logo'), alt: '', 'aria-hidden': 'true', draggable: 'false' })
  const avatarButton = element('button', { class: 'avatar-button', type: 'button', 'data-focus-id': 'play-avatar' }, avatar.element)
  avatarButton.addEventListener('click', handlers.onAvatar)
  const bar = element('header', { class: 'play-bar' }, avatarButton, hud, logo, leave, title, pause)

  const difficulty = element('span', { class: 'difficulty' })
  // In the card, level with the difficulty; the pause button takes it as its description.
  const skipHint = element('span', { id: 'pause-hint', class: 'pause-hint', 'aria-hidden': 'true', hidden: true })
  const fiftyFiftyHint = element('span', { class: 'lifeline-hint', 'aria-hidden': 'true' })
  const question = element('h1', { id: 'question', class: 'question', tabindex: '-1' })
  const timerFill = element('span', { class: 'timer-fill' })
  const fuse = element('div', { class: 'fuse', 'aria-hidden': 'true' }, timerFill)
  const ask = element('div', { class: 'card-ask' }, element('p', { class: 'card-meta' }, difficulty, fiftyFiftyHint, skipHint), question, fuse)
  const result = element('div', { class: 'result', role: 'status' })
  const card = element('section', { class: 'card' }, ask, result)

  const loadingText = element('span', { class: 'visually-hidden' })
  const loading = element('div', { class: 'scene-loading', role: 'status' }, loadingText)
  const errorText = element('p')
  const retry = element('button', { class: 'play-button primary', type: 'button', 'data-focus-id': 'scene-retry' })
  retry.addEventListener('click', handlers.onRetry)
  const errorHome = element('button', { class: 'play-button', type: 'button', 'data-focus-id': 'scene-home' })
  errorHome.addEventListener('click', handlers.onLeave)
  const sceneError = element('div', { class: 'scene-error', role: 'alert' }, errorText, element('div', { class: 'scene-error-actions' }, retry, errorHome))
  const streakCount = element('span', { class: 'streak-count' })
  const streakWord = element('span', { class: 'visually-hidden' })
  const streak = element('p', { class: 'streak' }, playIcon('flame'), streakWord, ' ', streakCount)
  const stakeStamp = element('span', { class: 'stamp', 'aria-hidden': 'true' })
  const stakeLine = element('span', { class: 'stake-text' })
  const stake = element('p', { class: 'stake' }, stakeStamp, stakeLine)
  const zoom = element('button', { class: 'play-icon-button zoom-button', type: 'button', 'data-focus-id': 'play-zoom' })
  zoom.innerHTML = playIcons.enlarge
  zoom.addEventListener('click', () => handlers.onZoom('play-zoom'))
  const sticker = element('p', { class: 'sticker', role: 'status', hidden: true })
  // The coins this game's answers earned, shown with a result; the coins of a right answer fly into it.
  const coinsWord = element('span', { class: 'visually-hidden' })
  const coinsSpoken = element('span', { class: 'visually-hidden' })
  const coinsShown = element('span', { class: 'game-coins-value', 'aria-hidden': 'true' })
  const gameCoins = element('p', { class: 'game-coins', hidden: true }, playIcon('coin', 'coin'), coinsWord, coinsSpoken, coinsShown)
  // The airmail stamp of the postcard shows a plane only, never the place (brief: nothing tells the answer before it).
  const postcardStamp = element('span', { class: 'postcard-stamp', 'aria-hidden': 'true' })
  const frame = element('figure', { class: 'scene-frame' }, loading, sceneError, postcardStamp, streak, gameCoins, stake, sticker, zoom)
  const sceneBox = element('div', { class: 'scene-box' }, frame)
  const scene = element('section', { class: 'scene' }, sceneBox)

  // The daily reward series: six laurels and the gift of the 7th day, filled as far as the player has claimed them.
  const seriesLabel = element('span', { class: 'series-label', 'aria-hidden': 'true' })
  const seriesDays = element(
    'ol',
    { class: 'series-days', 'aria-hidden': 'true' },
    ...dailyRewardSeries.map((_coins, index) => element('li', { class: index === dailyRewardSeries.length - 1 ? 'series-day is-gift' : 'series-day' })),
  )
  const series = element('div', { class: 'daily-series', role: 'img' }, seriesLabel, seriesDays)

  const choices = element('ol', { class: 'choices' })
  const passport = element('img', { class: 'decor-passport', src: premiumArt('passport'), alt: '', 'aria-hidden': 'true', draggable: 'false' })
  const compass = element('img', { class: 'decor-compass', src: premiumArt('compass'), alt: '', 'aria-hidden': 'true', draggable: 'false' })
  const timerValue = element('span', { class: 'timer-value' })
  const timer = element('div', { class: 'timer', role: 'timer' }, playIcon('timer', 'timer-icon'), timerValue)
  const helpButtons = {
    fiftyFifty: element('button', { class: 'play-button lifeline', type: 'button', 'data-lifeline': 'fifty', 'data-focus-id': 'lifeline-fifty' }),
    extraTime: element('button', { class: 'play-button lifeline', type: 'button', 'data-lifeline': 'time', 'data-focus-id': 'lifeline-time' }),
  }
  const helpPrices = {
    fiftyFifty: element('span', { class: 'lifeline-price', 'aria-hidden': 'true' }),
    extraTime: element('span', { class: 'lifeline-price', 'aria-hidden': 'true' }),
  }
  const helpNames = { fiftyFifty: element('span', { class: 'lifeline-name' }, '50:50'), extraTime: element('span', { class: 'lifeline-name' }, '+10 s') }
  for (const help of ['fiftyFifty', 'extraTime'] as const) {
    helpButtons[help].append(helpNames[help], helpPrices[help])
    helpButtons[help].addEventListener('click', () => handlers.onHelp(help))
  }
  const lifelines = element('div', { class: 'lifelines', role: 'group' }, helpButtons.fiftyFifty, helpButtons.extraTime)
  const tally = element('p', { class: 'tally' }, playIcon('check'), element('span', { class: 'tally-text' }))
  const next = element('button', { class: 'play-button primary next', type: 'button', 'data-focus-id': 'play-next' })
  next.addEventListener('click', handlers.onNext)
  const actionRow = element('div', { class: 'action-row' }, lifelines, timer, tally, next)

  const main = element('main', { class: 'play-main', 'aria-labelledby': 'question' }, series, card, scene, passport, compass, choices, actionRow)
  // The approved premium screen reads the route on the strip at the bottom (a phone upright, a computer); the low
  // landscape frames keep it in the bar.
  const routeOnStrip = matchMedia('(max-aspect-ratio: 1/1), (min-aspect-ratio: 1/1) and (min-width: 1024px) and (min-height: 700px)')
  const placeRoute = () => {
    if (routeOnStrip.matches) actionRow.prepend(title)
    else bar.insertBefore(title, pause)
  }
  placeRoute()
  routeOnStrip.addEventListener('change', placeRoute)
  const celebration = createCelebration()
  const root = element('div', { class: 'play', 'data-state': 'loading' }, backdrop, bar, main, celebration.element)
  const svgNamespace = 'http://www.w3.org/2000/svg'

  let builtKey = ''
  /** Numbers the masks of the flights, so a new one never draws with the mask of the one before. */
  let flights = 0
  let fittedKey = ''
  let choiceButtons: { choiceId: string; button: HTMLButtonElement; mark: HTMLElement }[] = []
  let caption: HTMLElement | null = null
  let backdropSource = ''
  let lastView: PlayView | undefined
  /** The coins of a right answer are on their way: the counter of the bar keeps the number before them until they land. */
  let coinsInFlight = false
  /** The balance the bar shows now; it runs up to the new one when the coins of a right answer land. */
  let hudCoinsShown: number | null = null
  let stopHudCount: (() => void) | null = null
  /** The round whose result shows the marker on the next stop; it gets there with its hop. */
  let markerAheadRound = -1
  /** What the route circles show now; drawn again only when it changes. */
  let drawnTrailKey = ''

  const lowFrameQuery = matchMedia(lowFrame)
  /**
   * The low frame shows the stake short, and a scene too small for its chip beside the zoom button the first shorter form
   * that fits: without "At stake:", the short text, without the stamp, or the stamp alone. A collected piece is no longer
   * at stake, so its line stands alone. A screen reader always gets the whole line.
   */
  function drawStake(view: PlayView): void {
    const full = stakeText(view.stake)
    const collected = view.stake.earnedNow || view.stake.progress?.earned
    for (const form of lowFrameQuery.matches ? (['short', 'text', 'icon'] as const) : (['full', 'name', 'short', 'text', 'icon'] as const)) {
      stake.dataset.form = form
      const short = shortStakeText(view.stake, full)
      const hiddenLabel = element('span', { class: 'visually-hidden' }, t('stake.label'))
      if (form === 'full' && collected) continue
      if (form === 'full') stakeLine.replaceChildren(element('span', {}, t('stake.label')), element('span', {}, full))
      else if (form === 'icon') stakeLine.replaceChildren(hiddenLabel, element('span', { class: 'visually-hidden' }, full))
      else if (form === 'name' || short === full) stakeLine.replaceChildren(hiddenLabel, element('span', {}, full))
      else stakeLine.replaceChildren(element('span', { 'aria-hidden': 'true' }, short), element('span', { class: 'visually-hidden' }, t('stake.label') + full))
      if (stake.getBoundingClientRect().right < zoom.getBoundingClientRect().left) return
    }
  }

  new ResizeObserver(() => {
    if (!lastView) return
    fit(lastView)
    drawStake(lastView)
  }).observe(root)
  // The engraved serif of the ribbon and the choices loads with the first question; its lines differ from the fallback's.
  // Asked for at once, so they are in before the first question is fitted; a result keeps the form of its question.
  for (const face of ['italic 700 16px "Premium Display"', '800 16px "Premium Display"']) void document.fonts.load(face)
  document.fonts.addEventListener('loadingdone', () => {
    if (!lastView || root.dataset.state === 'result') return
    fittedKey = ''
    fit(lastView)
  })
  /**
   * The stage shows `has-more` while content continues under the pinned action row or below the bottom edge, so a cut
   * tile reads as "scroll for more". The pinned row itself never ends below the edge, so it is measured against it.
   */
  function markMore(): void {
    const scrolls = main.scrollHeight > main.clientHeight + 1
    const pinnedTop = actionRow.getBoundingClientRect().top
    const below = [card, scene, choices].some((part) => part.getBoundingClientRect().bottom - pinnedTop > 1)
    main.classList.toggle('has-more', scrolls && below)
  }
  new ResizeObserver(markMore).observe(main)
  main.addEventListener('scroll', markMore, { passive: true })

  function build(view: PlayView): void {
    // A new node for every question: changing only the text left a stroke of the previous title's diacritics (the
    // hook of "Ř") behind in the bar in some browsers.
    const freshCity = element('span', { class: 'play-city' })
    const freshCount = element('span', { class: 'play-count' })
    city.replaceWith(freshCity)
    count.replaceWith(freshCount)
    city = freshCity
    count = freshCount
    const { game: run, locale, stop } = view
    // The previous stop's Next goes away with its result, so focus would otherwise fall back to the page.
    const focusWasOnScreen = document.activeElement === document.body || root.contains(document.activeElement)
    const stopNumber = run.stopIndex + 1
    celebration.clear()
    coinsInFlight = false
    stopHudCount?.()
    stopHudCount = null
    coinsWord.textContent = t('play.gameCoins')
    leave.setAttribute('aria-label', t('play.leave'))
    pause.setAttribute('aria-label', t('play.pause'))
    skipHint.textContent = t('play.skipHint')
    difficulty.textContent = t(`play.difficulty.${view.question.level}`)
    streakWord.textContent = t('play.streak')
    seriesLabel.textContent = t('play.series')
    avatarButton.setAttribute('aria-label', t('play.avatar'))
    avatar.react('idle')

    scene.setAttribute('aria-label', t('play.scene'))
    loadingText.textContent = t('play.sceneLoading')
    errorText.textContent = t('play.sceneError', { stop: stopNumber })
    retry.replaceChildren(t('play.retry'), playIcon('retry'))
    errorHome.textContent = t('window.home')
    zoom.setAttribute('aria-label', t('play.zoom'))
    caption?.remove()
    // Shown visually only: the image's alt text carries the same description for screen readers.
    caption = view.scene.placeholder
      ? element('p', { class: 'scene-caption', 'aria-hidden': 'true' }, element('span', { class: 'scene-caption-text' }, stop.sceneAlt[locale]))
      : null
    if (caption) frame.after(caption)
    root.toggleAttribute('data-caption', caption !== null)

    question.textContent = stop.question[locale]
    const shownOrder = currentStop(run).choiceIds
    const shownChoices = stop.choices.toSorted((a, b) => shownOrder.indexOf(a.id) - shownOrder.indexOf(b.id))
    choiceButtons = shownChoices.map((choice, index) => {
      const mark = element('span', { class: 'choice-mark' })
      const button = element(
        'button',
        { class: 'play-button choice', type: 'button', 'data-focus-id': `choice-${index + 1}` },
        element('span', { class: 'choice-key', 'aria-hidden': 'true' }, String(index + 1)),
        element('span', { class: 'choice-label' }, choice.label[locale]),
        mark,
      )
      button.addEventListener('click', () => handlers.onChoose(choice.id))
      return { choiceId: choice.id, button, mark }
    })
    choices.replaceChildren(...choiceButtons.map(({ button }) => element('li', {}, button)))

    timer.setAttribute('aria-label', t('play.timer'))
    lifelines.setAttribute('aria-label', t('play.lifelines'))
    fiftyFiftyHint.textContent = t('play.fiftyFiftyHint')
    next.replaceChildren(t('play.next'), playIcon('arrowRight'))
    result.replaceChildren()
    main.scrollTo(0, 0)
    if (focusWasOnScreen) question.focus({ preventScroll: true })
  }

  function drawTrail(view: PlayView, state: PlayState): void {
    const { game: run } = view
    const marker = markerIcons[view.appearance.marker] ?? 'plane'
    const aheadIndex = state === 'result' && markerAheadRound === run.round ? run.stopIndex + 1 : -1
    const resolved = run.results.length
    const wrong = run.results.filter((entry) => entry.outcome === 'wrong' || entry.outcome === 'timeout').length
    const skipped = run.results.filter((entry) => entry.outcome === 'skipped').length
    trail.setAttribute('aria-label', skipped > 0 ? t('play.trailSkipped', { correct: run.correct, wrong, skipped }) : t('play.trail', { correct: run.correct, wrong }))
    // The screen is drawn again on every second of the countdown; the circles are made anew only when the route changes,
    // so the marker's step on the third question plays once and does not start over with each tick.
    const trailKey = [run.round, run.stopIndex, aheadIndex, marker, ...run.stops.map((_stop, index) => (index < resolved ? run.results[index].outcome : ''))].join(':')
    if (trailKey === drawnTrailKey) return
    drawnTrailKey = trailKey
    trail.replaceChildren(
      ...run.stops.map((_stop, index) => {
        const outcome = index < resolved ? run.results[index].outcome : undefined
        const current = index === run.stopIndex
        const next = index === aheadIndex
        const glyph: PlayIcon | null =
          outcome === 'correct' ? 'check' : outcome === 'wrong' || outcome === 'timeout' ? 'close' : outcome === 'skipped' ? null : current || next ? marker : null
        const circle = element('li', {
          class: ['trail-stop', current ? 'current' : next ? 'is-next' : outcome === undefined ? 'ahead' : '', outcome ? `is-${outcome}` : ''].filter(Boolean).join(' '),
        })
        if (current) circle.setAttribute('aria-current', 'step')
        if (glyph) circle.append(playIcon(glyph))
        return circle
      }),
    )
    // Brief §6: the third question shows how the marker moves along the route; the step is the distance it travels.
    const advancing = run.stopIndex === 2 && resolved <= run.stopIndex
    trail.toggleAttribute('data-advance', advancing)
    if (advancing) {
      const [previous, now] = [trail.children[1], trail.children[2]] as HTMLElement[]
      trail.style.setProperty('--trail-step', `${now.offsetLeft - previous.offsetLeft}px`)
    }
  }

  function showResult(view: PlayView): void {
    const { game: run, stop, locale } = view
    const { outcome } = run.results[run.stopIndex]
    root.dataset.verdict = outcome
    result.replaceChildren(...resultLines(outcome, run.streak, stop.feedback[locale]))
  }

  /** Chosen once for a question in a frame of this size, so nothing about it changes until the next question (STYLE § Mezery). */
  function fit(view: PlayView): void {
    const key = `${builtKey}:${root.offsetWidth}x${root.offsetHeight}`
    if (key === fittedKey || root.offsetWidth === 0) return
    fittedKey = key
    const correctIndex = choiceButtons.findIndex(({ choiceId }) => choiceId === currentStop(view.game).correctChoiceId)
    const resultText = resultLines('timeout', view.game.streak, view.stop.feedback[view.locale])
    fitQuestion({ root, bar, main, card, scene, sceneBox, frame, caption, choices, actionRow, extras: [series, passport, compass] }, resultText, correctIndex)
    markMore()
  }

  /** The new piece is slapped onto the scene as a sticker, in the place of the stake chip. */
  function drawSticker(view: PlayView, state: PlayState): void {
    const earned = state === 'result' && view.stake.earnedNow
    sticker.hidden = !earned
    if (!earned) return
    const { progress, piece } = view.stake
    sticker.dataset.piece = piece
    const where = progress === null ? view.cityName : `${view.cityName} · ${progress.correct}/2`
    sticker.replaceChildren(
      element('span', { class: 'stamp', 'aria-hidden': 'true', 'data-piece': piece }, playIcon('award')),
      element('span', { class: 'sticker-text' }, stakeText(view.stake), element('small', {}, where)),
    )
  }

  function markChoices(view: PlayView, state: PlayState): void {
    const { game: run } = view
    const runStop = currentStop(run)
    const stopResult = state === 'result' ? run.results[run.stopIndex] : undefined
    choiceButtons.forEach(({ choiceId, button, mark }, index) => {
      const removed = run.hiddenChoiceIds.includes(choiceId)
      const correct = stopResult !== undefined && choiceId === runStop.correctChoiceId
      const wrong = stopResult !== undefined && choiceId === stopResult.chosenChoiceId && !correct
      button.disabled = state !== 'question' || removed
      button.classList.toggle('is-removed', removed)
      button.classList.toggle('is-correct', correct)
      button.classList.toggle('is-wrong', wrong)
      if (removed) {
        button.setAttribute('aria-hidden', 'true')
        button.removeAttribute('aria-keyshortcuts')
      } else {
        button.removeAttribute('aria-hidden')
        button.setAttribute('aria-keyshortcuts', String(index + 1))
      }
      if (!correct && !wrong) {
        mark.replaceChildren()
        return
      }
      const label = correct && stopResult?.chosenChoiceId !== choiceId ? t('play.correctChoice') : t('play.yourChoice')
      mark.innerHTML = correct ? playIcons.check : playIcons.close
      mark.append(element('span', { class: 'visually-hidden' }, label))
    })
  }

  function drawHelps(view: PlayView, state: PlayState): void {
    const { game: run } = view
    const focusedHelp = Object.values(helpButtons).find((button) => button === document.activeElement)
    for (const help of ['fiftyFifty', 'extraTime'] as const) {
      const offer = view.helpOffers[help]
      const button = helpButtons[help]
      const paid = offer.status === 'paid'
      button.disabled = state !== 'question' || offer.status === 'unavailable'
      button.classList.toggle('is-used', state === 'question' && offer.status === 'unavailable' && !run.untimed)
      button.classList.toggle('is-paid', paid)
      helpPrices[help].replaceChildren(...(paid ? [playIcon('coin'), String(offer.price)] : []))
      const [plain, priced]: MessageKey[] = help === 'fiftyFifty' ? ['play.fiftyFifty', 'play.fiftyFiftyPaid'] : ['play.extraTime', 'play.extraTimePaid']
      button.setAttribute('aria-label', paid ? t(priced, { price: offer.price }) : t(plain))
    }
    // Disabling the focused button would drop focus to the page, so a used lifeline hands it on.
    if (state === 'question' && focusedHelp?.disabled) {
      const otherHelp = focusedHelp === helpButtons.fiftyFifty && !run.untimed ? helpButtons.extraTime : helpButtons.fiftyFifty
      const nextFocus = otherHelp.disabled ? question : otherHelp
      nextFocus.focus({ preventScroll: true })
    }
  }

  /** The backdrop is the scene of the question, blurred; a new scene fades in over the one before it. */
  function drawBackdrop(image: HTMLImageElement | null): void {
    if (image === null || image.src === backdropSource) return
    backdropSource = image.src
    const incoming = element('img', { class: 'play-backdrop-art', src: image.src, alt: '' })
    const older = [...backdrop.children]
    backdrop.append(incoming)
    const dropOlder = () => older.forEach((node) => node.remove())
    if (getComputedStyle(incoming).animationName === 'none') dropOlder()
    else incoming.addEventListener('animationend', dropOlder, { once: true })
  }

  function show(view: PlayView): void {
    lastView = view
    avatar.setCharacter(view.traveller)
    const { game: run, stop, scene: sceneState } = view
    const key = `${run.gameId}:${run.round}:${view.locale}:${sceneState.placeholder}`
    const rebuilt = key !== builtKey
    if (rebuilt) {
      build(view)
      builtKey = key
    }

    const state: PlayState =
      sceneState.status !== 'ready' ? sceneState.status : run.phase === 'feedback' ? 'result' : run.phase === 'question' ? 'question' : 'loading'
    const enteringResult = state === 'result' && (root.dataset.state !== 'result' || rebuilt)
    // Only an answer given on this screen is celebrated; a result restored after a reload or redrawn in another language is not.
    const celebrate = enteringResult && !rebuilt && root.dataset.state === 'question' && root.isConnected && !still()
    if (enteringResult && !celebrate) markerAheadRound = run.round
    root.dataset.state = state
    root.dataset.untimed = String(run.untimed)
    root.dataset.frame = view.appearance.frame
    root.dataset.card = view.appearance.cardTheme
    const low = state === 'question' && !run.untimed && view.remainingMs <= lastSeconds
    if (low && root.dataset.low !== 'true') avatar.react('lastSeconds')
    root.dataset.low = String(low)
    // Each second of the last five restarts the pulse of the ring and the number: two names of the same animation.
    if (low) root.dataset.second = Math.ceil(view.remainingMs / 1000) % 2 === 0 ? 'even' : 'odd'
    else delete root.dataset.second
    // A flag question names neither its city nor its count before the result (K9).
    const cityShown = !view.question.hidesCityBeforeAnswer || state === 'result'
    city.textContent = cityShown ? view.cityName : ''
    city.hidden = !cityShown
    count.textContent = t('play.count', { stop: run.stopIndex + 1, total: run.stops.length })
    stakeStamp.dataset.piece = view.stake.piece
    stake.dataset.done = String(view.stake.progress?.earned ?? false)
    stakeStamp.replaceChildren(playIcon('award'))
    drawSticker(view, state)
    const outcome = state === 'result' ? run.results[run.stopIndex].outcome : undefined
    if (celebrate && outcome === 'correct') coinsInFlight = true
    drawHud(view)
    if (state !== 'result') delete root.dataset.verdict
    drawTrail(view, state)
    drawBackdrop(sceneState.image)

    if (!sceneState.image) {
      frame.querySelector('.scene-art')?.remove()
    } else if (sceneState.image.parentElement !== frame) {
      frame.querySelector('.scene-art')?.remove()
      sceneState.image.className = 'scene-art'
      sceneState.image.alt = stop.sceneAlt[view.locale]
      frame.prepend(sceneState.image)
    } else {
      sceneState.image.alt = stop.sceneAlt[view.locale]
    }

    streak.hidden = run.streak < 2
    streakCount.textContent = String(run.streak)
    drawCoins(view, state)
    markChoices(view, state)

    const seconds = Math.ceil(view.remainingMs / 1000)
    timerValue.textContent = t('play.seconds', { seconds })
    const timeLeft = Math.min(1, view.remainingMs / currentStop(run).timeLimitMs)
    timerFill.style.width = `${timeLeft * 100}%`
    timer.style.setProperty('--time-left', String(timeLeft))
    drawHelps(view, state)
    fiftyFiftyHint.hidden = !view.fiftyFiftyHint
    skipHint.hidden = !view.skipHint
    if (view.skipHint) pause.setAttribute('aria-describedby', skipHint.id)
    else pause.removeAttribute('aria-describedby')
    tally.querySelector('.tally-text')?.replaceChildren(t('play.tally', { correct: run.correct, total: run.stops.length }))

    if (state !== 'result') result.replaceChildren()
    if (enteringResult) showResult(view)
    fit(view)
    drawStake(view)
    // The result starts at its verdict; Next is pinned in view.
    if (enteringResult) {
      main.scrollTo(0, 0)
      next.focus({ preventScroll: true })
    }
    markMore()
    if (celebrate && outcome) celebrateAnswer(view, outcome)
  }

  function drawHud({ hud: totals }: PlayView): void {
    for (const kind of ['postcards', 'coins', 'stamps'] as const) {
      hudStats[kind].label.textContent = `${t(`play.hud.${kind}`)} `
      hudStats[kind].node.title = t(`play.hud.${kind}Title`, { count: totals[kind] })
      if (kind !== 'coins') hudStats[kind].value.textContent = String(totals[kind])
    }
    // The coins of a right answer count from the moment they land; until then, and while they run up, the bar keeps
    // its own number. Any other change (a paid help, a new question) shows at once.
    if (!coinsInFlight && stopHudCount === null) showHudCoins(totals.coins)
    series.setAttribute('aria-label', t('play.seriesSpoken', { days: totals.rewardDays, total: dailyRewardSeries.length }))
    for (const [index, day] of [...seriesDays.children].entries()) day.classList.toggle('is-claimed', index < totals.rewardDays)
  }

  function showHudCoins(coins: number): void {
    hudCoinsShown = coins
    hudStats.coins.value.textContent = String(coins)
  }

  /** The bar's balance runs up to the one with the answer's coins, from the number it shows. */
  function countHudCoins(): void {
    const to = lastView?.hud.coins
    if (to === undefined) return
    const from = hudCoinsShown ?? to
    stopHudCount?.()
    stopHudCount = null
    if (from === to) return showHudCoins(to)
    const stop = countUp([from], [to], { durationMs: durationOf(root, '--duration-coins-count') }, ([value]) => {
      showHudCoins(value)
      if (value === to && stopHudCount === stop) stopHudCount = null
    })
    stopHudCount = stop
  }

  /** The chip shows from the result on; it gives way where the scene is too narrow for it beside the streak. */
  function drawCoins(view: PlayView, state: PlayState): void {
    const coins = view.game.correct * coinsPerCorrectAnswer
    coinsSpoken.textContent = ` ${coins}`
    coinsShown.textContent = String(coins)
    gameCoins.hidden = state !== 'result'
    if (!gameCoins.hidden && !streak.hidden && overlaps(gameCoins.getBoundingClientRect(), streak.getBoundingClientRect())) gameCoins.hidden = true
  }

  /** FEEL § Oslavy: what plays after an answer given here, over the states the screen has already drawn. */
  function celebrateAnswer(view: PlayView, outcome: StopOutcome): void {
    const { game: run } = view
    const round = run.round
    const rightTile = choiceButtons.find(({ choiceId }) => choiceId === currentStop(run).correctChoiceId)?.button
    if (outcome === 'correct' && rightTile) {
      celebration.cheer(frame, rightTile, t('play.verdict.correct'))
      const landed = () => {
        coinsInFlight = false
        if (lastView?.game.round === round) countHudCoins()
      }
      // The coins fly into the balance of the bar; where a low frame hides the bar, into the chip on the scene.
      const hudCoins = hudStats.coins.node
      const target = hudCoins.getClientRects().length > 0 ? hudCoins : gameCoins.hidden ? null : gameCoins
      if (target === null) landed()
      else celebration.flyCoins(rightTile, target, coinsPerCorrectAnswer, landed)
    }
    if (outcome === 'wrong' || outcome === 'timeout') celebration.miss()
    const missed = outcome === 'wrong' || outcome === 'timeout'
    const lastQuestion = run.stopIndex === run.stops.length - 1
    // A new piece wins; the last answer of the game tips the hat unless it missed.
    avatar.react(view.stake.earnedNow ? 'reward' : missed ? 'wrong' : lastQuestion ? 'gameEnd' : outcome === 'correct' ? 'correct' : 'idle')
    const [from, to] = [trail.children[run.stopIndex], trail.children[run.stopIndex + 1]]
    if (!to) return
    const marker = markerIcons[view.appearance.marker] ?? 'plane'
    celebration.hop(from, to, playIcon(marker), () => {
      markerAheadRound = round
      if (lastView?.game.round === round && root.dataset.state === 'result') drawTrail(lastView, 'result')
    })
  }

  function fly(from: FlightCity, to: FlightCity | null, still: boolean): Promise<void> {
    const flightMs = durationOf(root, '--duration-flight')
    const holdMs = durationOf(root, still ? '--duration-flight-still' : '--duration-flight-hold')
    if (still && holdMs === 0) return Promise.resolve()
    const svg = document.createElementNS(svgNamespace, 'svg')
    svg.setAttribute('viewBox', `${flightCut.x} ${flightCut.y} ${flightCut.width} ${flightCut.height}`)
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    const shape = (tag: string, attributes: Record<string, string | number>) => {
      const node = document.createElementNS(svgNamespace, tag)
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value))
      svg.append(node)
      return node
    }
    for (const path of landPaths) shape('path', { class: 'map-land', d: path })
    // A flag question's city has no place yet: the flight ends at a question mark in the middle of the cut.
    const target = to?.point ?? { x: flightCut.x + flightCut.width / 2, y: flightCut.y + flightCut.height / 2 }
    // The dashed line is drawn behind the plane: a mask of a solid stroke grows from the start along it.
    const route = `M${from.point.x} ${from.point.y}L${target.x} ${target.y}`
    const maskId = `flight-trace-${++flights}`
    const mask = document.createElementNS(svgNamespace, 'mask')
    mask.setAttribute('id', maskId)
    mask.setAttribute('maskUnits', 'userSpaceOnUse')
    const trace = document.createElementNS(svgNamespace, 'path')
    trace.setAttribute('class', 'flight-trace')
    trace.setAttribute('d', route)
    trace.setAttribute('pathLength', '1')
    mask.append(trace)
    const defs = document.createElementNS(svgNamespace, 'defs')
    defs.append(mask)
    svg.append(defs)
    shape('path', { class: 'flight-line', d: route, mask: `url(#${maskId})` })
    const marks: { node: SVGElement; radius?: number; point?: MapPoint; dy?: number }[] = []
    // Drawn in layers: the city marks (or the question mark), the dot flying over them, and the names on their pills
    // on top, so the dot never vanishes under a mark and a name stays whole where the dot passes it.
    marks.push({ node: shape('circle', { class: 'flight-city', cx: from.point.x, cy: from.point.y }), radius: 6 })
    if (to) marks.push({ node: shape('circle', { class: 'flight-city', 'data-to': '', cx: to.point.x, cy: to.point.y }), radius: 6 })
    else {
      const unknown = document.createElementNS(svgNamespace, 'g')
      unknown.setAttribute('class', 'flight-unknown')
      const circle = document.createElementNS(svgNamespace, 'circle')
      circle.setAttribute('cx', String(target.x))
      circle.setAttribute('cy', String(target.y))
      const mark = document.createElementNS(svgNamespace, 'text')
      mark.setAttribute('x', String(target.x))
      mark.setAttribute('text-anchor', 'middle')
      mark.textContent = '?'
      unknown.append(circle, mark)
      svg.append(unknown)
      marks.push({ node: circle, radius: 16 }, { node: mark, point: target, dy: 8 })
    }
    // The player's marker on its yellow circle, in screen pixels; the animation moves the group around it.
    const dot = shape('g', { class: 'flight-dot' })
    dot.innerHTML = `<g><circle r="16" /><g class="flight-marker" transform="translate(-9 -9) scale(0.75)">${playIcons[markerIcons[lastView?.appearance.marker ?? ''] ?? 'plane']}</g></g>`
    const disc = dot.firstElementChild as SVGGElement
    const icon = disc.querySelector('svg')
    icon?.replaceWith(...icon.childNodes)
    const names: { node: SVGElement; city: MapPoint; dy: number }[] = []
    const name = (city: FlightCity, dy: number, destination = false) => {
      const node = shape('g', { class: 'flight-name', ...(destination ? { 'data-to': '' } : {}) })
      // The inner group takes the pop of the destination, the outer one keeps the place.
      node.innerHTML = '<g class="flight-name-pop"><rect y="-13" height="26" rx="13" /><text y="4.5" text-anchor="middle"></text></g>'
      node.querySelector('text')?.append(city.name)
      names.push({ node, city: city.point, dy })
    }
    // Each name first tries the side of its city away from the other end of the flight.
    const below = 35
    const above = -35
    name(from, target.y > from.point.y ? above : below)
    if (to) name(to, to.point.y >= from.point.y ? below : above, true)
    const layer = element('div', { class: still ? 'flight is-still' : 'flight', 'aria-hidden': 'true' }, svg)
    root.append(layer)
    main.inert = true
    // Marks and names keep their screen size: one screen pixel in the cut's units, once the layer has its size.
    const unit = 1 / Math.min(svg.clientWidth / flightCut.width, svg.clientHeight / flightCut.height)
    svg.style.setProperty('--unit', String(unit))
    for (const { node, radius, point, dy } of marks) {
      if (radius !== undefined) node.setAttribute('r', String(radius * unit))
      if (point && dy !== undefined) node.setAttribute('y', String(point.y + dy * unit))
    }
    disc.setAttribute('transform', `translate(${from.point.x} ${from.point.y}) scale(${unit})`)
    // Each name takes the first place by its city (its preferred side, the other side, right, left) that stays inside
    // the cut and clear of the city marks, the question mark and the names placed before it; failing that, the first
    // one inside and clear of the marks, then the first one inside.
    const area = svg.getBoundingClientRect()
    const inside = (box: DOMRect) => box.left >= area.left && box.right <= area.right && box.top >= area.top && box.bottom <= area.bottom
    const markBoxes = [...svg.querySelectorAll('.flight-city, .flight-unknown circle')].map((node) => node.getBoundingClientRect())
    const placedNames: DOMRect[] = []
    for (const { node, city, dy } of names) {
      const pill = (node.querySelector('text')?.getComputedTextLength() ?? 0) + 20
      const backing = node.querySelector('rect')
      backing?.setAttribute('x', String(-pill / 2))
      backing?.setAttribute('width', String(pill))
      const put = (place: MapPoint) => node.setAttribute('transform', `translate(${place.x} ${place.y}) scale(${unit})`)
      const aside = (pill / 2 + 22) * unit
      const places = [
        { x: city.x, y: city.y + dy * unit },
        { x: city.x, y: city.y - dy * unit },
        { x: city.x + aside, y: city.y },
        { x: city.x - aside, y: city.y },
      ]
      const fits = places.map((place) => {
        put(place)
        const box = node.getBoundingClientRect()
        return {
          place,
          inside: inside(box),
          clearOfMarks: markBoxes.every((mark) => !overlaps(box, mark)),
          clearOfNames: placedNames.every((other) => !overlaps(box, other)),
        }
      })
      const chosen =
        fits.find((fit) => fit.inside && fit.clearOfMarks && fit.clearOfNames) ?? fits.find((fit) => fit.inside && fit.clearOfMarks) ?? fits.find((fit) => fit.inside) ?? fits[0]
      put(chosen.place)
      // A name wider than the room left at the edge of the cut moves inward to stay whole.
      const box = node.getBoundingClientRect()
      const shift = Math.max(0, area.left - box.left) - Math.max(0, box.right - area.right)
      if (shift !== 0) put({ x: chosen.place.x + shift * unit, y: chosen.place.y })
      placedNames.push(node.getBoundingClientRect())
    }
    // Animations on the document timeline, not frame callbacks, so they keep time whatever drives the page's timers.
    // Still: the dot stands at the destination and the line is whole; the picture only holds.
    const travel = [{ transform: 'translate(0, 0)' }, { transform: `translate(${target.x - from.point.x}px, ${target.y - from.point.y}px)` }]
    const timing = { duration: still ? 0 : flightMs, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' as const }
    const motions = [dot.animate(travel, timing), trace.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing)]
    // The hold: the destination stands out (its name pops, its mark pulses) for as long as tokens.css says.
    const hold = layer.animate([{ opacity: 1 }, { opacity: 1 }], { duration: holdMs, delay: still ? 0 : flightMs, fill: 'forwards' })
    motions.push(hold)
    void motions[0].finished.then(() => layer.classList.add('is-arrived'), () => undefined)
    // A tap, a click or Enter anywhere skips to the question at once; a player who wants to go fast is never held.
    const skip = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      for (const motion of motions) motion.finish()
    }
    layer.addEventListener('pointerdown', skip)
    document.addEventListener('keydown', skip, true)
    return hold.finished.then(() => {
      document.removeEventListener('keydown', skip, true)
      layer.remove()
      main.inert = false
      // The new question could not take the focus while the game lay under the flight.
      if (document.activeElement === document.body) question.focus({ preventScroll: true })
    })
  }

  return { element: root, show, fly }
}

/** Shown when the route itself could not load, before any stop exists. */
export function routeErrorScreen({ onRetry, onHome }: { onRetry(): void; onHome(): void }): HTMLElement {
  const close = playIconButton('close', t('window.close'), { 'data-focus-id': 'play-leave' })
  close.addEventListener('click', onHome)
  const retry = element('button', { class: 'play-button primary', type: 'button', 'data-focus-id': 'route-retry' }, t('play.retry'), playIcon('retry'))
  retry.addEventListener('click', onRetry)
  const home = element('button', { class: 'play-button', type: 'button', 'data-focus-id': 'route-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  return element(
    'div',
    { class: 'play route-error-screen', 'data-state': 'error' },
    element('div', { class: 'play-backdrop', 'aria-hidden': 'true' }),
    element('header', { class: 'play-bar' }, close, element('div', { class: 'play-title' }, element('span', { class: 'play-pill' }, 'Postcard Trail'))),
    element('main', { class: 'route-error', role: 'alert' }, element('p', {}, t('play.routeError')), element('div', { class: 'scene-error-actions' }, retry, home)),
  )
}
