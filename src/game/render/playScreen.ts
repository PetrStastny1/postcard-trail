import type { Locale, Stop } from '../../content/types.ts'
import { t, type MessageKey } from '../../i18n/index.ts'
import { element } from '../../ui/element.ts'
import { landPaths, type MapPoint } from '../../ui/europeMap.ts'
import type { Appearance } from '../logic/appearances.ts'
import type { CollectionPiece, PieceProgress } from '../logic/collection.ts'
import type { GameQuestion, GameState } from '../logic/game.ts'
import { currentStop, type HelpOffer, type QuestionHelp, type StopOutcome } from '../logic/run.ts'
import { playIcon, playIconButton, playIcons, type PlayIcon } from './playIcons.ts'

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
}

export interface PlayHandlers {
  onLeave(): void
  onPause(): void
  /** `returnFocusId` is the zoom button that was used, where the focus returns when the zoom closes. */
  onZoom(returnFocusId: string): void
  onRetry(): void
  onChoose(choiceId: string): void
  /** A free help is used at once, a paid one opens the help window; the caller decides. */
  onHelp(help: QuestionHelp): void
  onNext(): void
}

/** One end of the flight between two questions: a city, or `null` for a flag question's hidden city. */
export interface FlightCity {
  name: string
  point: MapPoint
}

export interface PlayScreen {
  element: HTMLElement
  show(view: PlayView): void
  /** The dot flies from the last city to the next one over the schematic Europe; resolves when it has landed. */
  fly(from: FlightCity, to: FlightCity | null): Promise<void>
}

const flightMs = 400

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
export function createPlayScreen(handlers: PlayHandlers, flightCut: { x: number; y: number; width: number; height: number }): PlayScreen {
  const backdrop = element('div', { class: 'play-backdrop', 'aria-hidden': 'true' })

  const leave = playIconButton('close', '', { class: 'play-icon-button', 'data-focus-id': 'play-leave' })
  leave.addEventListener('click', handlers.onLeave)
  const pause = playIconButton('pause', '', { class: 'play-icon-button pause-button', 'data-focus-id': 'play-pause' })
  pause.addEventListener('click', handlers.onPause)
  let city = element('span', { class: 'play-city' })
  let count = element('span', { class: 'play-count' })
  // The trail is one picture for a screen reader; its circles are the same on glass under the bar and inside the pill.
  const trail = element('ol', { class: 'trail', role: 'img' })
  const title = element('div', { class: 'play-title' }, element('span', { class: 'play-pill' }, city, ' ', count), trail)
  // Below the bar, aligned to the right edge of the trail; the pause button takes it as its description.
  const skipHint = element('span', { id: 'pause-hint', class: 'pause-hint', 'aria-hidden': 'true', hidden: true })
  const bar = element('header', { class: 'play-bar' }, leave, title, pause, skipHint)

  const difficulty = element('span', { class: 'difficulty' })
  const fiftyFiftyHint = element('span', { class: 'lifeline-hint', 'aria-hidden': 'true' })
  const question = element('h1', { id: 'question', class: 'question', tabindex: '-1' })
  const timerFill = element('span', { class: 'timer-fill' })
  const fuse = element('div', { class: 'fuse', 'aria-hidden': 'true' }, timerFill)
  const ask = element('div', { class: 'card-ask' }, element('p', { class: 'card-meta' }, difficulty, fiftyFiftyHint), question, fuse)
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
  const frame = element('figure', { class: 'scene-frame' }, loading, sceneError, streak, stake, sticker, zoom)
  const sceneBox = element('div', { class: 'scene-box' }, frame)
  const scene = element('section', { class: 'scene' }, sceneBox)

  const choices = element('ol', { class: 'choices' })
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

  const main = element('main', { class: 'play-main', 'aria-labelledby': 'question' }, card, scene, choices, actionRow)
  const root = element('div', { class: 'play', 'data-state': 'loading' }, backdrop, bar, main)
  const svgNamespace = 'http://www.w3.org/2000/svg'

  let builtKey = ''
  let choiceButtons: { choiceId: string; button: HTMLButtonElement; mark: HTMLElement }[] = []
  let caption: HTMLElement | null = null
  let backdropSource = ''
  let lastView: PlayView | undefined

  /**
   * A choice name never breaks inside a word and the type never gets smaller: a tile grows with a name of more lines, and
   * a name with a word too long for two columns stacks the grid into one column.
   */
  function fitChoices(): void {
    choices.classList.remove('is-stacked')
    const tooWide = [...choices.querySelectorAll<HTMLElement>('.choice-label')].some(
      (label) => getComputedStyle(label).visibility !== 'hidden' && label.scrollWidth > label.clientWidth + 1,
    )
    choices.classList.toggle('is-stacked', tooWide)
  }

  const lowFrameQuery = matchMedia(lowFrame)
  /** The low frame shows the stake short; a screen reader still gets the whole line. */
  function drawStake(view: PlayView): void {
    const full = stakeText(view.stake)
    stakeLine.replaceChildren(
      ...(lowFrameQuery.matches
        ? [element('span', { 'aria-hidden': 'true' }, shortStakeText(view.stake, full)), element('span', { class: 'visually-hidden' }, t('stake.label') + full)]
        : [element('span', { class: 'visually-hidden' }, t('stake.label')), element('span', {}, full)]),
    )
  }

  new ResizeObserver(() => {
    fitChoices()
    if (lastView && root.dataset.state !== 'result') measureRooms(lastView)
    if (lastView) drawStake(lastView)
  }).observe(root)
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
    leave.setAttribute('aria-label', t('play.leave'))
    pause.setAttribute('aria-label', t('play.pause'))
    skipHint.textContent = t('play.skipHint')
    difficulty.textContent = t(`play.difficulty.${view.question.level}`)
    streakWord.textContent = t('play.streak')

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

  function drawTrail(view: PlayView): void {
    const { game: run } = view
    const marker = markerIcons[view.appearance.marker] ?? 'plane'
    const resolved = run.results.length
    const wrong = run.results.filter((entry) => entry.outcome === 'wrong' || entry.outcome === 'timeout').length
    const skipped = run.results.filter((entry) => entry.outcome === 'skipped').length
    trail.setAttribute('aria-label', skipped > 0 ? t('play.trailSkipped', { correct: run.correct, wrong, skipped }) : t('play.trail', { correct: run.correct, wrong }))
    trail.replaceChildren(
      ...run.stops.map((_stop, index) => {
        const outcome = index < resolved ? run.results[index].outcome : undefined
        const current = index === run.stopIndex
        const glyph: PlayIcon | null = outcome === 'correct' ? 'check' : outcome === 'wrong' || outcome === 'timeout' ? 'close' : outcome === 'skipped' ? null : current ? marker : null
        const circle = element('li', { class: ['trail-stop', current ? 'current' : outcome === undefined ? 'ahead' : '', outcome ? `is-${outcome}` : ''].filter(Boolean).join(' ') })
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

  /**
   * The height the card needs for both its sides: the question, and the result measured before the answer with the
   * longest verdict and a streak. A phone keeps this card height through the turn, so the scene does not move, and a
   * computer gives it to the card before the tiles. The probe is gone before the frame is painted, so the sentence is
   * never on screen before the answer. A placeholder's description is measured as well: a phone adds it to the scene's
   * row, so the description never takes from the frame nor runs under the tiles.
   */
  function measureRooms(view: PlayView): void {
    const padding = (node: HTMLElement) => {
      const style = getComputedStyle(node)
      return parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    }
    const probeResult = element('div', { class: 'result', style: 'display: block' }, ...resultLines('timeout', view.game.streak + 1, view.stop.feedback[view.locale]))
    const probe = element('section', { class: 'card', 'aria-hidden': 'true', style: `position: absolute; visibility: hidden; width: ${card.offsetWidth}px` }, probeResult)
    main.append(probe)
    const answer = probe.getBoundingClientRect().height
    probe.remove()
    const asked = ask.getBoundingClientRect().height + padding(card)
    root.style.setProperty('--card-room', `${Math.max(asked, answer)}px`)
    const captionRoom = caption ? caption.getBoundingClientRect().height + parseFloat(getComputedStyle(caption).marginTop) : 0
    root.style.setProperty('--caption-room', `${captionRoom}px`)
  }

  /** The new piece is slapped onto the scene as a sticker, in the place of the stake chip. */
  function drawSticker(view: PlayView, state: PlayState): void {
    const earned = state === 'result' && view.stake.earnedNow
    sticker.hidden = !earned
    if (!earned) return
    const { progress, piece } = view.stake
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
    root.dataset.state = state
    root.dataset.untimed = String(run.untimed)
    root.dataset.frame = view.appearance.frame
    root.dataset.card = view.appearance.cardTheme
    root.dataset.low = String(state === 'question' && !run.untimed && view.remainingMs <= lastSeconds)
    // A flag question names neither its city nor its count before the result (K9).
    const cityShown = !view.question.hidesCityBeforeAnswer || state === 'result'
    city.textContent = cityShown ? view.cityName : ''
    city.hidden = !cityShown
    count.textContent = t('play.count', { stop: run.stopIndex + 1, total: run.stops.length })
    stakeStamp.dataset.piece = view.stake.piece
    stake.dataset.done = String(view.stake.progress?.earned ?? false)
    stakeStamp.replaceChildren(playIcon('award'))
    drawStake(view)
    drawSticker(view, state)
    if (state !== 'result') delete root.dataset.verdict
    drawTrail(view)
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
    markChoices(view, state)

    const seconds = Math.ceil(view.remainingMs / 1000)
    timerValue.textContent = t('play.seconds', { seconds })
    timerFill.style.width = `${Math.min(100, (view.remainingMs / currentStop(run).timeLimitMs) * 100)}%`
    drawHelps(view, state)
    fiftyFiftyHint.hidden = !view.fiftyFiftyHint
    skipHint.hidden = !view.skipHint
    if (view.skipHint) pause.setAttribute('aria-describedby', skipHint.id)
    else pause.removeAttribute('aria-describedby')
    tally.querySelector('.tally-text')?.replaceChildren(t('play.tally', { correct: run.correct, total: run.stops.length }))

    if (state !== 'result') result.replaceChildren()
    if (enteringResult) showResult(view)
    fitChoices()
    if (state !== 'result') measureRooms(view)
    // The result starts at its verdict; Next is pinned in view.
    if (enteringResult) {
      main.scrollTo(0, 0)
      next.focus({ preventScroll: true })
    }
    markMore()
  }

  function fly(from: FlightCity, to: FlightCity | null): Promise<void> {
    const svg = document.createElementNS(svgNamespace, 'svg')
    svg.setAttribute('viewBox', `${flightCut.x} ${flightCut.y} ${flightCut.width} ${flightCut.height}`)
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    const shape = (tag: string, attributes: Record<string, string | number>) => {
      const node = document.createElementNS(svgNamespace, tag)
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value))
      svg.append(node)
      return node
    }
    // The land's paint, coloured by the stop classes from the tokens (see .flight .map-land).
    svg.innerHTML = '<defs><linearGradient id="flight-land-paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="map-land-top" /><stop offset="1" class="map-land-bottom" /></linearGradient></defs>'
    for (const path of landPaths) shape('path', { class: 'map-land', d: path })
    // A flag question's city has no place yet: the flight ends at a question mark in the middle of the cut.
    const target = to?.point ?? { x: flightCut.x + flightCut.width / 2, y: flightCut.y + flightCut.height / 2 }
    shape('path', { class: 'flight-line', d: `M${from.point.x} ${from.point.y}L${target.x} ${target.y}` })
    const marks: { node: SVGElement; radius?: number; point?: MapPoint; dy?: number }[] = []
    // Drawn in layers: the city marks (or the question mark), the dot flying over them, and the names with their halo
    // on top, so the dot never vanishes under a mark and a name stays whole where the dot passes it.
    marks.push({ node: shape('circle', { class: 'flight-city', cx: from.point.x, cy: from.point.y }), radius: 6 })
    if (to) marks.push({ node: shape('circle', { class: 'flight-city', cx: to.point.x, cy: to.point.y }), radius: 6 })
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
    const dot = shape('circle', { class: 'flight-dot', cx: from.point.x, cy: from.point.y })
    marks.push({ node: dot, radius: 9 })
    const name = (city: FlightCity, dy: number) => {
      const text = shape('text', { class: 'flight-name', x: city.point.x, 'text-anchor': 'middle', 'data-city-x': city.point.x, 'data-city-y': city.point.y, 'data-dy': dy })
      text.textContent = city.name
    }
    // Each name first tries the side of its city away from the other end of the flight.
    const below = 24
    const above = -12
    name(from, target.y > from.point.y ? above : below)
    if (to) name(to, to.point.y >= from.point.y ? below : above)
    const layer = element('div', { class: 'flight', 'aria-hidden': 'true' }, svg)
    root.append(layer)
    main.inert = true
    // Marks and names keep their screen size: one screen pixel in the cut's units, once the layer has its size.
    const unit = 1 / Math.min(svg.clientWidth / flightCut.width, svg.clientHeight / flightCut.height)
    svg.style.setProperty('--unit', String(unit))
    for (const { node, radius, point, dy } of marks) {
      if (radius !== undefined) node.setAttribute('r', String(radius * unit))
      if (point && dy !== undefined) node.setAttribute('y', String(point.y + dy * unit))
    }
    // Each name takes the first place by its city (its preferred side, the other side, right, left) that stays inside
    // the cut and clear of the city marks, the question mark and the names placed before it; failing that, the first
    // one inside and clear of the marks, then the first one inside.
    const area = svg.getBoundingClientRect()
    const inside = (box: DOMRect) => box.left >= area.left && box.right <= area.right && box.top >= area.top && box.bottom <= area.bottom
    const markBoxes = [...svg.querySelectorAll('.flight-city, .flight-unknown circle')].map((node) => node.getBoundingClientRect())
    const placedNames: DOMRect[] = []
    for (const text of svg.querySelectorAll<SVGTextElement>('.flight-name')) {
      const city = Number(text.dataset.cityX)
      const cityY = Number(text.dataset.cityY)
      const places = [
        { x: city, y: cityY + Number(text.dataset.dy) * unit, anchor: 'middle' },
        { x: city, y: cityY + (Number(text.dataset.dy) > 0 ? above : below) * unit, anchor: 'middle' },
        { x: city + 12 * unit, y: cityY + 5 * unit, anchor: 'start' },
        { x: city - 12 * unit, y: cityY + 5 * unit, anchor: 'end' },
      ]
      const fits = places.map((place) => {
        text.setAttribute('x', String(place.x))
        text.setAttribute('y', String(place.y))
        text.setAttribute('text-anchor', place.anchor)
        const box = text.getBoundingClientRect()
        return {
          place,
          inside: inside(box),
          clearOfMarks: markBoxes.every((mark) => !overlaps(box, mark)),
          clearOfNames: placedNames.every((other) => !overlaps(box, other)),
        }
      })
      const chosen =
        fits.find((fit) => fit.inside && fit.clearOfMarks && fit.clearOfNames) ?? fits.find((fit) => fit.inside && fit.clearOfMarks) ?? fits.find((fit) => fit.inside) ?? fits[0]
      text.setAttribute('x', String(chosen.place.x))
      text.setAttribute('y', String(chosen.place.y))
      text.setAttribute('text-anchor', chosen.place.anchor)
      // A name wider than the room left at the edge of the cut moves inward to stay whole.
      const box = text.getBoundingClientRect()
      const shift = Math.max(0, area.left - box.left) - Math.max(0, box.right - area.right)
      if (shift !== 0) text.setAttribute('x', String(chosen.place.x + shift * unit))
      placedNames.push(text.getBoundingClientRect())
    }
    // An animation on the document timeline, not frame callbacks, so it lands on time whatever drives the page's timers.
    const flight = dot.animate([{ transform: 'translate(0, 0)' }, { transform: `translate(${target.x - from.point.x}px, ${target.y - from.point.y}px)` }], {
      duration: flightMs,
      easing: 'cubic-bezier(0.33, 1, 0.68, 1)',
      fill: 'forwards',
    })
    return flight.finished.then(() => {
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
