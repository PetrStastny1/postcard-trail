import { playIcons } from './playIcons.ts'

/** How the frame of one question is drawn, so that all of it shows at once; chosen when the question comes. */
interface QuestionFit {
  /**
   * `snug`: smaller gaps and lower tiles on a computer, elsewhere the same as `full`; `compact`: smaller type, number and
   * padding; `bare`: no number either; `tight`: the name close to the edge.
   */
  tiles: 'full' | 'snug' | 'compact' | 'bare' | 'tight'
  /** How much smaller the scene is, in px; the stylesheet keeps it above the floor of the frame. */
  sceneCut: number
  stacked: boolean
  /** On the smallest low frame the two tiles of the result lose their number. */
  bareResult: boolean
  /**
   * A phone held upright drops the logo from the bar before it makes the scene smaller: the logo is decoration, the
   * scene keeps its floor (STYLE § Mezery: 304 px on 390 × 844) with a long question and a two-line choice.
   */
  noLogo: boolean
  /** The height of the taller side of the card, in px. */
  cardRoom: number
}

export interface QuestionParts {
  root: HTMLElement
  bar: HTMLElement
  main: HTMLElement
  card: HTMLElement
  scene: HTMLElement
  sceneBox: HTMLElement
  frame: HTMLElement
  /** The description of a placeholder scene. */
  caption: HTMLElement | null
  choices: HTMLElement
  actionRow: HTMLElement
  /** Further parts of the stage that take room in it (the daily series, the props beside the choices). */
  extras: HTMLElement[]
}

const smallestLowFrame = '(min-aspect-ratio: 1/1) and (max-height: 380px)'
const mostLines = 3

const fullFit: QuestionFit = { tiles: 'full', sceneCut: 0, stacked: false, bareResult: false, cardRoom: 0, noLogo: false }

function applyFit(root: HTMLElement, choices: HTMLElement, fit: QuestionFit): void {
  root.dataset.tiles = fit.tiles
  root.toggleAttribute('data-bare-result', fit.bareResult)
  root.toggleAttribute('data-no-logo', fit.noLogo)
  root.style.setProperty('--scene-cut', `${fit.sceneCut}px`)
  root.style.setProperty('--card-room', `${fit.cardRoom}px`)
  choices.classList.toggle('is-stacked', fit.stacked)
}

/** The screen without its pictures, out of sight, to measure the question and its results on before they are shown. */
function measuringCopy({ root, bar, main, card, scene, sceneBox, frame, caption, choices, actionRow, extras }: QuestionParts) {
  const copy = <T extends HTMLElement>(node: T, deep: boolean) => node.cloneNode(deep) as T
  const copied = { root: copy(root, false), main: copy(main, false), card: copy(card, true), scene: copy(scene, false), frame: copy(frame, false), choices: copy(choices, true) }
  const copiedBox = copy(sceneBox, false)
  const copiedCaption = caption ? copy(caption, true) : null
  copiedBox.append(copied.frame, ...(copiedCaption ? [copiedCaption] : []))
  copied.scene.append(copiedBox)
  copied.main.append(...extras.map((extra) => copy(extra, true)), copied.card, copied.scene, copied.choices, copy(actionRow, true))
  copied.root.append(copy(bar, true), copied.main)
  copied.root.setAttribute('aria-hidden', 'true')
  copied.root.classList.add('is-measured')
  copied.root.style.width = `${root.offsetWidth}px`
  copied.root.style.height = `${root.offsetHeight}px`
  const buttons = [...copied.choices.querySelectorAll<HTMLElement>('.choice')]
  for (const button of buttons) {
    button.classList.remove('is-correct', 'is-wrong')
    const mark = button.querySelector('.choice-mark')
    if (mark) mark.innerHTML = playIcons.check
  }
  // The copy would otherwise start from the form of the question before, or of another size of the window.
  applyFit(copied.root, copied.choices, fullFit)
  return { ...copied, caption: copiedCaption, buttons }
}

/**
 * Draws the question in the first form in which the whole question, all four choices and the worst result show without
 * scrolling: full tiles, snug ones, compact ones, tiles without the number, a smaller scene; one column of tiles only
 * for a word that fits no other way. Measured on a copy that is gone before the frame is painted, so the result's sentence is never
 * on screen before the answer. `resultText` is the longest verdict with the sentence.
 */
export function fitQuestion(parts: QuestionParts, resultText: HTMLElement[], correctIndex: number): void {
  const probe = measuringCopy(parts)
  probe.card.querySelector('.result')?.replaceChildren(...resultText)
  document.body.append(probe.root)

  const height = (node: Element) => node.getBoundingClientRect().height
  const showState = (state: 'question' | 'result') => {
    probe.root.dataset.state = state
    if (state === 'result') probe.root.dataset.verdict = 'wrong'
    else delete probe.root.dataset.verdict
  }

  // A placeholder's description comes on top of the scene's room.
  const captionRoom = probe.caption ? height(probe.caption) + parseFloat(getComputedStyle(probe.caption).marginTop) : 0
  for (const root of [probe.root, parts.root]) root.style.setProperty('--caption-room', `${captionRoom}px`)

  /**
   * The card holds the taller of its two sides: a phone keeps it through the turn, so the scene does not move, and a
   * computer gives it to the card before the tiles.
   */
  const measureCard = () => {
    probe.card.style.alignSelf = 'start'
    const sides = (['question', 'result'] as const).map((state) => {
      showState(state)
      return height(probe.card)
    })
    probe.card.style.alignSelf = ''
    return Math.max(...sides)
  }

  const labels = [...probe.choices.querySelectorAll<HTMLElement>('.choice-label')]
  const wordsFit = () => labels.every((label) => label.scrollWidth <= label.clientWidth + 1)
  const linesFit = () => labels.every((label) => Math.round(height(label) / parseFloat(getComputedStyle(label).lineHeight)) <= mostLines)
  const noScroll = () => probe.main.scrollHeight <= probe.main.clientHeight
  const resultsFit = () =>
    probe.buttons.every((button, index) => {
      if (index === correctIndex) return true
      button.classList.add('is-wrong')
      const fits = noScroll() && wordsFit()
      button.classList.remove('is-wrong')
      return fits
    })
  const smallest = matchMedia(smallestLowFrame).matches
  /** The fit with its result settled, and whether all of it shows. */
  const tryFit = (tiles: QuestionFit['tiles'], sceneCut: number, stacked = false, noLogo = false) => {
    const fit: QuestionFit = { ...fullFit, tiles, sceneCut, stacked, noLogo }
    applyFit(probe.root, probe.choices, fit)
    fit.cardRoom = measureCard()
    applyFit(probe.root, probe.choices, fit)
    showState('question')
    const words = wordsFit()
    const asked = words && linesFit() && noScroll()
    showState('result')
    probe.buttons[correctIndex]?.classList.add('is-correct')
    let answered = resultsFit()
    if (!answered && smallest) {
      fit.bareResult = true
      applyFit(probe.root, probe.choices, fit)
      answered = resultsFit()
    }
    probe.buttons[correctIndex]?.classList.remove('is-correct')
    return { fit, words, shows: asked && answered }
  }
  /** How much of the scene the frame lets go. */
  const largestCut = () => {
    // Measured on the question: a result that lies over the scene leaves the card empty and the scene all the room.
    showState('question')
    applyFit(probe.root, probe.choices, { ...fullFit, tiles: 'tight', noLogo: true })
    const whole = probe.frame.offsetWidth
    probe.root.style.setProperty('--scene-cut', `${whole}px`)
    return whole - probe.frame.offsetWidth
  }
  /** The least cut of the scene with which all shows, or the largest one when none is enough. */
  const cutScene = (stacked: boolean) => {
    let most = largestCut()
    let best = tryFit('tight', most, stacked, true)
    if (!best.shows) return best
    let least = 0
    while (most - least > 1) {
      const middle = Math.floor((least + most) / 2)
      const tried = tryFit('tight', middle, stacked, true)
      if (tried.shows) {
        best = tried
        most = middle
      } else least = middle
    }
    return best
  }

  const choose = (): QuestionFit => {
    for (const noLogo of [false, true]) {
      for (const tiles of ['full', 'snug', 'compact', 'bare', 'tight'] as const) {
        const tried = tryFit(tiles, 0, false, noLogo)
        if (tried.shows) return tried.fit
      }
    }
    const cut = cutScene(false)
    return cut.words ? cut.fit : cutScene(true).fit
  }
  const fit = choose()
  probe.root.remove()
  applyFit(parts.root, parts.choices, fit)
}
