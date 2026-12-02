import type { Locale, Stop } from '../../content/types.ts'
import { t, type MessageKey } from '../../i18n/index.ts'
import { element, icon, iconButton, icons } from '../../ui/element.ts'
import { landPaths, type MapPoint } from '../../ui/europeMap.ts'
import { markMoreContent } from '../../ui/moreContent.ts'
import type { CollectionPiece, PieceProgress } from '../logic/collection.ts'
import type { GameQuestion, GameState } from '../logic/game.ts'
import { currentStop } from '../logic/run.ts'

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
  /** The one-time "Removes two choices" label next to 50:50 (brief §6). */
  fiftyFiftyHint: boolean
  /** The one-time label by the pause button that the skip for a video is inside (brief §6). */
  skipHint: boolean
}

export interface PlayHandlers {
  onLeave(): void
  onPause(): void
  /** `returnFocusId` is the zoom button that was used, where the focus returns when the zoom closes. */
  onZoom(returnFocusId: string): void
  onRetry(): void
  onChoose(choiceId: string): void
  onFiftyFifty(): void
  onExtraTime(): void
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

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

type PlayState = 'loading' | 'error' | 'question' | 'result'

/**
 * The question and result screen with the class names of docs/design/prototype, so its layout checks apply.
 * The skeleton stays for the whole run; a new stop or language rebuilds the parts with text, and every other
 * change only updates states in place, so a press on a choice is never lost to a re-render.
 */
export function createPlayScreen(handlers: PlayHandlers, flightCut: { x: number; y: number; width: number; height: number }): PlayScreen {
  const leave = iconButton('close', '', { 'data-focus-id': 'play-leave' })
  leave.addEventListener('click', handlers.onLeave)
  const pause = iconButton('pause', '', { class: 'icon-button pause-button', 'data-focus-id': 'play-pause' })
  pause.addEventListener('click', handlers.onPause)
  let title = element('p', { class: 'play-title' })
  // Below the bar, aligned to the right edge of the trail row; the pause button takes it as its description.
  const skipHint = element('span', { id: 'pause-hint', class: 'pause-hint', 'aria-hidden': 'true', hidden: true })
  const bar = element('header', { class: 'play-bar' }, leave, title, pause, skipHint)

  const trail = element('ol', { class: 'trail' })
  const difficulty = element('p', { class: 'difficulty' })
  const streakCount = element('span', { class: 'streak-count' })
  const streakWord = element('span')
  const streak = element('p', { class: 'streak' }, streakWord, ' ', streakCount)
  const trailRow = element('div', { class: 'trail-row' }, trail, difficulty, streak)

  const loadingText = element('span')
  const loading = element('div', { class: 'scene-loading', role: 'status' }, element('span', { class: 'scene-loading-bar', 'aria-hidden': 'true' }), loadingText)
  const errorText = element('p')
  const retry = element('button', { class: 'primary', type: 'button', 'data-focus-id': 'scene-retry' })
  retry.addEventListener('click', handlers.onRetry)
  const errorHome = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'scene-home' })
  errorHome.addEventListener('click', handlers.onLeave)
  const sceneError = element('div', { class: 'scene-error', role: 'alert' }, errorText, element('div', { class: 'scene-error-actions' }, retry, errorHome))
  const zoom = element('button', { class: 'zoom-button', type: 'button', 'data-focus-id': 'play-zoom' })
  zoom.innerHTML = icons.enlarge
  zoom.addEventListener('click', () => handlers.onZoom('play-zoom'))
  // In the portrait result the zoom moves into the result band: scrolled to the result, a tall answer would push the
  // scene's corner under the bar. Only one of the two is ever shown.
  const resultZoom = element('button', { class: 'zoom-button result-zoom', type: 'button', 'data-focus-id': 'result-zoom' })
  resultZoom.innerHTML = icons.enlarge
  resultZoom.addEventListener('click', () => handlers.onZoom('result-zoom'))
  // The zoom button sits in the scene's corner, so a caption of any length below the scene stays clear.
  const frame = element('figure', { class: 'scene-frame' }, loading, sceneError, zoom)
  const sceneBox = element('div', { class: 'scene-box' }, frame)
  const scene = element('section', { class: 'scene' }, sceneBox)

  // Focused when a new stop is drawn, so keyboard and screen reader users start at the new question.
  const question = element('h1', { id: 'question', class: 'question', tabindex: '-1' })
  const stakeIcon = element('span', { class: 'stamp', 'aria-hidden': 'true' })
  const stakePrefix = element('span', { class: 'visually-hidden' })
  const stakeValue = element('span')
  const stake = element('p', { class: 'stake' }, stakeIcon, element('span', {}, stakePrefix, stakeValue))
  const choices = element('ol', { class: 'choices' })
  const timerValue = element('span', { class: 'timer-value' })
  const timerFill = element('span', { class: 'timer-fill' })
  const timer = element(
    'div',
    { class: 'timer', role: 'timer' },
    icon('clock', { class: 'timer-icon' }),
    timerValue,
    element('span', { class: 'timer-track', 'aria-hidden': 'true' }, timerFill),
  )
  const fiftyFifty = element('button', { class: 'lifeline', type: 'button', 'data-lifeline': 'fifty', 'data-focus-id': 'lifeline-fifty' }, '50:50')
  fiftyFifty.addEventListener('click', handlers.onFiftyFifty)
  const extraTime = element('button', { class: 'lifeline', type: 'button', 'data-lifeline': 'time', 'data-focus-id': 'lifeline-time' }, '+10 s')
  extraTime.addEventListener('click', handlers.onExtraTime)
  // The name of 50:50 already says what it does, so the visible hint is hidden from screen readers.
  const fiftyFiftyHint = element('span', { class: 'lifeline-hint', 'aria-hidden': 'true' })
  const lifelines = element('div', { class: 'lifelines', role: 'group' }, fiftyFiftyHint, fiftyFifty, extraTime)
  const result = element('div', { class: 'result', role: 'status' })
  const actionRow = element('div', { class: 'action-row' }, timer, lifelines, result)
  const panel = element('section', { class: 'panel' }, question, stake, choices, actionRow)

  const main = element('main', { class: 'play-main', 'aria-labelledby': 'question' }, trailRow, scene, panel)
  const root = element('div', { class: 'play', 'data-state': 'loading' }, bar, main)
  const svgNamespace = 'http://www.w3.org/2000/svg'

  let builtKey = ''
  let choiceButtons: { choiceId: string; button: HTMLButtonElement; mark: HTMLElement }[] = []
  let caption: HTMLElement | null = null

  /** A choice name never breaks inside a word: when one does not fit two columns, the grid stacks. */
  function fitChoices(): void {
    choices.classList.remove('is-stacked')
    const overflowing = [...choices.querySelectorAll<HTMLElement>('.choice-label')].some((label) => label.scrollWidth > label.clientWidth + 1)
    choices.classList.toggle('is-stacked', overflowing)
  }

  /** A shadow above the pinned action row while content continues below it. */
  function markActionRow(): void {
    const scroller = [panel, main].find((node) => node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY === 'auto')
    actionRow.classList.toggle('has-more', scroller !== undefined && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1)
    coverCutQuestionLine()
  }

  /**
   * The landscape panel scrolls the question away above the result, and its top edge may cut a line of it in half. The
   * panel covers what is left of that line, so the question leaves line by line and the lines below stay whole. Only a
   * panel scrolled away from its top cuts a line: a line box may reach a few pixels above its text (the tall accents of
   * some fonts), which is not a cut.
   */
  function coverCutQuestionLine(): void {
    const edge = panel.getBoundingClientRect().top + panel.clientTop
    const lines = document.createRange()
    lines.selectNodeContents(question)
    const overhang = 3
    const cut = panel.scrollTop > 0 ? [...lines.getClientRects()].find((line) => line.top < edge - overhang && line.bottom > edge + 0.5) : undefined
    panel.style.setProperty('--cut-line', `${cut ? cut.bottom - edge : 0}px`)
  }

  new ResizeObserver(() => {
    fitChoices()
    markActionRow()
  }).observe(root)
  for (const scroller of [main, panel]) {
    markMoreContent(scroller)
    scroller.addEventListener('scroll', markActionRow, { passive: true })
  }

  function build(view: PlayView): void {
    // A new node for every question: changing only the text left a stroke of the previous title's diacritics (the
    // hook of "Ř") behind in the bar in some browsers.
    const freshTitle = element('p', { class: 'play-title' })
    title.replaceWith(freshTitle)
    title = freshTitle
    const { game: run, locale, stop } = view
    // The previous stop's Next goes away with its result, so focus would otherwise fall back to the page.
    const focusWasOnScreen = document.activeElement === document.body || root.contains(document.activeElement)
    const stopNumber = run.stopIndex + 1
    const total = run.stops.length
    leave.setAttribute('aria-label', t('play.leave'))
    pause.setAttribute('aria-label', t('play.pause'))
    skipHint.textContent = t('play.skipHint')
    trail.setAttribute('aria-label', t('play.trail', { stop: stopNumber, total }))
    trail.replaceChildren(
      ...run.stops.map((_stop, index) =>
        element('li', { class: index < run.stopIndex ? 'done' : index === run.stopIndex ? 'current' : undefined, 'aria-current': index === run.stopIndex ? 'step' : undefined }),
      ),
    )
    // Brief §6: the third question shows how the marker moves along the dots.
    trail.toggleAttribute('data-advance', run.stopIndex === 2)
    difficulty.textContent = t(`play.difficulty.${view.question.level}`)
    streakWord.textContent = t('play.streak')

    scene.setAttribute('aria-label', t('play.scene'))
    loadingText.textContent = t('play.sceneLoading')
    errorText.textContent = t('play.sceneError', { stop: stopNumber })
    stakePrefix.textContent = t('stake.label')
    retry.textContent = t('play.retry')
    errorHome.textContent = t('window.home')
    zoom.setAttribute('aria-label', t('play.zoom'))
    resultZoom.setAttribute('aria-label', t('play.zoom'))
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
        { class: 'choice', type: 'button', 'data-focus-id': `choice-${index + 1}` },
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
    fiftyFifty.setAttribute('aria-label', t('play.fiftyFifty'))
    fiftyFiftyHint.textContent = t('play.fiftyFiftyHint')
    extraTime.setAttribute('aria-label', t('play.extraTime'))
    result.replaceChildren()
    main.scrollTo(0, 0)
    panel.scrollTo(0, 0)
    if (focusWasOnScreen) question.focus({ preventScroll: true })
  }

  function showResult(view: PlayView): void {
    const { game: run, locale, stop } = view
    const stopResult = run.results[run.stopIndex]
    const verdict = {
      correct: { icon: 'check', key: 'play.verdict.correct' },
      wrong: { icon: 'close', key: 'play.verdict.wrong' },
      timeout: { icon: 'clock', key: 'play.verdict.timeout' },
      skipped: { icon: 'skip', key: 'play.verdict.skipped' },
    } as const satisfies Record<typeof stopResult.outcome, { icon: keyof typeof icons; key: string }>
    const { icon: verdictIcon, key: verdictKey } = verdict[stopResult.outcome]
    root.dataset.verdict = stopResult.outcome
    const next = element('button', { class: 'primary next', type: 'button', 'data-focus-id': 'play-next' }, t('play.next'))
    next.addEventListener('click', handlers.onNext)
    result.replaceChildren(
      element('p', { class: 'result-verdict' }, icon(verdictIcon, { class: 'result-icon' }), element('span', { class: 'result-word' }, t(verdictKey))),
      resultZoom,
      element('p', { class: 'result-sentence' }, stop.feedback[locale]),
      next,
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
      mark.innerHTML = correct ? icons.check : icons.close
      mark.append(element('span', { class: 'visually-hidden' }, label))
    })
  }

  function show(view: PlayView): void {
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
    // A flag question names neither its city nor its count before the result (K9).
    const cityShown = !view.question.hidesCityBeforeAnswer || state === 'result'
    title.textContent = cityShown
      ? t('play.position', { city: view.cityName, stop: run.stopIndex + 1, total: run.stops.length })
      : t('play.positionHidden', { stop: run.stopIndex + 1, total: run.stops.length })
    stakeIcon.dataset.piece = view.stake.piece
    stakeIcon.dataset.earned = String(view.stake.progress?.earned ?? false)
    stake.dataset.done = String(view.stake.progress?.earned ?? false)
    stakeIcon.innerHTML = view.stake.piece === 'postcard' ? icons.postcard : icons.seal
    stakeValue.textContent = stakeText(view.stake)
    if (state !== 'result') delete root.dataset.verdict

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
    // Disabling the focused button would drop focus to the page, so a used lifeline hands it on.
    const focusedLifeline = [fiftyFifty, extraTime].find((button) => button === document.activeElement)
    const fiftyUsed = run.usedLifelines.includes('fiftyFifty')
    const extraUsed = run.usedLifelines.includes('extraTime')
    fiftyFifty.disabled = state !== 'question' || fiftyUsed
    fiftyFifty.classList.toggle('is-used', fiftyUsed)
    extraTime.disabled = state !== 'question' || extraUsed
    extraTime.classList.toggle('is-used', extraUsed)
    if (state === 'question' && focusedLifeline?.disabled) {
      const otherLifeline = focusedLifeline === fiftyFifty && !run.untimed ? extraTime : fiftyFifty
      const nextFocus = otherLifeline.disabled ? question : otherLifeline
      nextFocus.focus({ preventScroll: true })
    }
    fiftyFiftyHint.hidden = !view.fiftyFiftyHint
    skipHint.hidden = !view.skipHint
    if (view.skipHint) pause.setAttribute('aria-describedby', skipHint.id)
    else pause.removeAttribute('aria-describedby')
    if (view.fiftyFiftyHint) {
      // The label may cover the time bar but not the seconds; without the time it has the row up to its start. Half the
      // row's gap on each side leaves the longest word of the label room on a 320 px screen.
      const rowStyle = getComputedStyle(actionRow)
      const start = run.untimed ? actionRow.getBoundingClientRect().left + parseFloat(rowStyle.paddingLeft) : timerValue.getBoundingClientRect().right
      lifelines.style.setProperty('--hint-room', `${lifelines.getBoundingClientRect().left - start - parseFloat(rowStyle.columnGap)}px`)
    }

    if (state !== 'result') result.replaceChildren()
    if (enteringResult) showResult(view)
    // Before the scroll: measuring unstacks the choices for a moment, and the shorter content would clamp it.
    fitChoices()
    if (enteringResult) {
      // The scrollers end with the result, so it comes into view whole and right under the choices.
      for (const scroller of [main, panel]) scroller.scrollTo(0, scroller.scrollHeight)
      result.querySelector<HTMLElement>('.next')?.focus({ preventScroll: true })
    }
    markActionRow()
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
  const close = iconButton('close', t('window.close'), { 'data-focus-id': 'play-leave' })
  close.addEventListener('click', onHome)
  const retry = element('button', { class: 'primary', type: 'button', 'data-focus-id': 'route-retry' }, t('play.retry'))
  retry.addEventListener('click', onRetry)
  const home = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'route-home' }, t('window.home'))
  home.addEventListener('click', onHome)
  return element(
    'div',
    { class: 'play route-error-screen', 'data-state': 'error' },
    element('header', { class: 'play-bar' }, close, element('p', { class: 'play-title' }, 'Postcard Trail')),
    element('main', { class: 'route-error', role: 'alert' }, element('p', {}, t('play.routeError')), element('div', { class: 'scene-error-actions' }, retry, home)),
  )
}
