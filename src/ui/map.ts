import type { Catalog, CatalogCity, Difficulty, Locale, Stop } from '../content/types.ts'
import { cityCard, collectionPieces, knowledgeMap, type CityCard, type CityKnowledge, type KnowledgeTile } from '../game/logic/collection.ts'
import { levels } from '../game/logic/levelRounds.ts'
import type { PlayerProgress } from '../game/logic/playerProgress.ts'
import { plural, t } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { citiesView, clusterCities, landPaths, project, zoomView, type MapCluster, type MapView, type PlacedCity } from './europeMap.ts'
import { markMoreContent } from './moreContent.ts'
import { missingPostcard, piecesSpoken, stampLines, stampRow } from './stamps.ts'
import { sheetHeader, windowScreen } from './windowBar.ts'

export interface MapCity {
  city: CatalogCity
  knowledge: CityKnowledge
  card: CityCard
}

/** Every released city in catalog order with its questions answered right and its collection card. */
export function mapCities(progress: PlayerProgress, catalog: Catalog): MapCity[] {
  const knowledge = knowledgeMap(progress, catalog)
  return catalog.cities.map((city, index) => ({ city, knowledge: knowledge[index], card: cityCard(progress, city) }))
}

export interface MapOptions {
  cities: MapCity[]
  /** No question played yet: the map says how it fills. */
  isNewPlayer: boolean
  locale: Locale
  /** `returnFocusId` is the point or list row that opened the detail. */
  onOpenCity(cityId: string, returnFocusId: string): void
  onClose(): void
  onHome(): void
}

export const mapTitleId = 'map-title'

const postcardSrc = (city: CatalogCity) => `${import.meta.env.BASE_URL}${city.postcard.sceneAsset}`

/** "3 of 10 right", the words behind the visible "3/10". */
const correctSpoken = ({ knowledge }: MapCity) => t('map.correctSpoken', { correct: knowledge.correct, total: knowledge.total })

/** A complete card: the postcard and both stamps; the map marks it with a diamond instead of a round dot. */
const isComplete = (card: CityCard) => collectionPieces.every((piece) => card.pieces[piece].earned)

/** A city's number of right answers in its round mark, or in a diamond once its card is complete. */
function mapDot(correct: number, complete: boolean, hidden: boolean): HTMLSpanElement {
  return element('span', { class: 'map-dot', 'data-complete': String(complete), ...(hidden ? { 'aria-hidden': 'true' } : {}) }, element('span', { class: 'map-dot-number' }, String(correct)))
}

/** The three stamp dots under a city's number on the map, filled once collected. */
function mapPips(card: CityCard): HTMLSpanElement {
  return element(
    'span',
    { class: 'map-pips', 'aria-hidden': 'true' },
    ...collectionPieces.map((piece) => element('span', { class: 'map-pip', 'data-piece': piece, 'data-earned': String(card.pieces[piece].earned) })),
  )
}

/**
 * The knowledge map: the cut of Europe around the cities with a target per city (its right answers over its three stamp
 * dots) or per group of close cities (their count in words), the key, and below the map (beside it in landscape) the
 * list of all cities with the same facts. A group zooms the map in; "Zoom out" shows the whole cut again.
 */
export function mapScreen({ cities, isNewPlayer, locale, onOpenCity, onClose, onHome }: MapOptions): HTMLElement {
  const placed: PlacedCity[] = cities.map(({ city }) => ({ cityId: city.id, ...project(city.coordinates) }))
  const byId = new Map(cities.map((entry) => [entry.city.id, entry]))
  const overview = citiesView(placed)
  let view: MapView = overview
  let drawnKey = ''

  const land = landPaths.map((path) => `<path class="map-land" d="${path}" />`).join('')
  const outline = element('div', { class: 'map-art', role: 'img', 'aria-label': t('map.label') })
  // The land's paint, coloured by the stop classes from the tokens (see .map-land in screens.css).
  const paint = '<defs><linearGradient id="map-land-paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="map-land-top" /><stop offset="1" class="map-land-bottom" /></linearGradient></defs>'
  outline.innerHTML = `<svg viewBox="${overview.x} ${overview.y} ${overview.width} ${overview.height}" aria-hidden="true">${paint}${land}</svg>`
  const svg = outline.querySelector('svg') as SVGSVGElement
  const points = element('div', { class: 'map-points' })
  const tools = element('div', { class: 'map-tools' })
  const frame = element('div', { class: 'map-frame' }, outline, points, tools)

  const zoomOut = element('button', { class: 'map-zoom-out', type: 'button', 'data-focus-id': 'map-zoom-out' }, icon('zoomOut', { 'aria-hidden': 'true' }), t('map.zoomOut'))
  zoomOut.addEventListener('click', () => {
    const shownCityId = points.querySelector<HTMLElement>('.map-point')?.dataset.cityIds?.split(' ')[0]
    view = overview
    drawPoints(shownCityId)
  })

  /**
   * Every group's target is as wide as the longest count in words, so all groups are measured the same way, with room
   * on both sides for the focus ring drawn inside the target. Measured once per label style: one line, or compact.
   */
  const groupWidths = new Map<boolean, number>()
  function groupWidth(compact: boolean): number {
    const known = groupWidths.get(compact)
    if (known !== undefined) return known
    const compactBefore = points.classList.contains('is-compact')
    points.classList.toggle('is-compact', compact)
    const probes = Array.from({ length: cities.length - 1 }, (_, index) => element('span', { class: 'map-group', 'aria-hidden': 'true' }, plural('map.group', index + 2)))
    for (const probe of probes) {
      // Out of the flow, so it shrinks to its words instead of stretching across the map.
      probe.style.position = 'absolute'
      probe.style.visibility = 'hidden'
    }
    points.append(...probes)
    const widest = Math.max(...probes.map((probe) => probe.getBoundingClientRect().width))
    for (const probe of probes) probe.remove()
    points.classList.toggle('is-compact', compactBefore)
    const measured = Math.ceil(widest + 4 * cssPixels('--focus-ring'))
    groupWidths.set(compact, measured)
    return measured
  }

  function drawPoints(focusCityId?: string): void {
    const width = frame.clientWidth
    if (width === 0) return
    const target = cssPixels('--hit-target')
    // Wide group targets would chain close groups into one too wide to zoom apart: on a small map the count and its
    // word go on two lines.
    const compact = groupWidth(false) > width / 3
    points.classList.toggle('is-compact', compact)
    const groupTarget = Math.max(groupWidth(compact), target)
    // The zoom-out button is measured in place first, so no target is drawn under it.
    const zoomed = view !== overview
    if (zoomed && tools.firstElementChild !== zoomOut) tools.replaceChildren(zoomOut)
    else if (!zoomed) tools.replaceChildren()
    const gap = cssPixels('--space-1')
    const keepClear = zoomed ? { width: zoomOut.offsetLeft + zoomOut.offsetWidth + gap, height: zoomOut.offsetTop + zoomOut.offsetHeight + gap } : undefined
    const clusters = clusterCities(placed, view, { width, height: frame.clientHeight, target, groupWidth: groupTarget, keepClear })
    const key = JSON.stringify([view, clusters])
    if (key === drawnKey && focusCityId === undefined) return
    drawnKey = key
    // Redrawn on resize too, so the focused target is found again by its city.
    const focusedId = document.activeElement instanceof HTMLElement && points.contains(document.activeElement) ? document.activeElement.dataset.cityIds : undefined
    points.replaceChildren(...clusters.map((cluster) => pointButton(cluster, groupTarget)))
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`)
    if (zoomed) labelPoints(clusters)
    const wanted = focusCityId ?? focusedId?.split(' ')[0]
    if (wanted) [...points.querySelectorAll<HTMLElement>('.map-point')].find((point) => point.dataset.cityIds?.split(' ').includes(wanted))?.focus()
  }

  function pointButton(cluster: MapCluster, groupTarget: number): HTMLButtonElement {
    const single = cluster.cityIds.length === 1
    const entries = cluster.cityIds.map((cityId) => byId.get(cityId) as MapCity)
    const focusId = `map-point-${cluster.cityIds[0]}`
    const button = single
      ? element(
          'button',
          {
            class: 'map-point',
            type: 'button',
            'aria-label': t('map.point', { city: entries[0].city.name[locale], state: correctSpoken(entries[0]), pieces: piecesSpoken(entries[0].card) }),
            'data-city-ids': cluster.cityIds[0],
            'data-focus-id': focusId,
          },
          mapDot(entries[0].knowledge.correct, isComplete(entries[0].card), true),
          mapPips(entries[0].card),
        )
      : element(
          'button',
          {
            class: 'map-point map-cluster',
            type: 'button',
            'aria-label': plural('map.cluster', entries.length, { cities: entries.map(({ city }) => city.name[locale]).join(', ') }),
            'data-city-ids': cluster.cityIds.join(' '),
            'data-focus-id': focusId,
          },
          element('span', { class: 'map-group', 'aria-hidden': 'true' }, plural('map.group', entries.length)),
        )
    if (!single) button.style.width = `${groupTarget}px`
    button.style.left = `${cluster.x}px`
    button.style.top = `${cluster.y}px`
    button.addEventListener('click', () => (single ? onOpenCity(cluster.cityIds[0], focusId) : zoomTo(cluster)))
    return button
  }

  function cssPixels(token: string): number {
    return parseFloat(getComputedStyle(frame).getPropertyValue(token))
  }

  function zoomTo(cluster: MapCluster): void {
    const members = placed.filter((city) => cluster.cityIds.includes(city.cityId))
    view = zoomView(members, view, { width: frame.clientWidth, spacing: cssPixels('--hit-target') + cssPixels('--space-2') })
    drawPoints(cluster.cityIds[0])
  }

  /**
   * Zoomed in, each single city gets its name beside its target: right, left, below or above, whichever stays inside
   * the map and clear of every mark and earlier name. A name that fits nowhere is left out; the target still says it.
   */
  function labelPoints(clusters: MapCluster[]): void {
    const origin = points.getBoundingClientRect()
    const relative = (rect: DOMRect) => ({ left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top })
    const taken = [...points.querySelectorAll('.map-dot, .map-pips, .map-group')].map((mark) => relative(mark.getBoundingClientRect()))
    const zoomOut = tools.firstElementChild
    if (zoomOut) taken.push(relative(zoomOut.getBoundingClientRect()))
    // From the target's edge, so the ring of a focused target never covers the start of a name.
    const offset = cssPixels('--hit-target') / 2
    for (const cluster of clusters) {
      if (cluster.cityIds.length > 1) continue
      const label = element('span', { class: 'map-label', 'aria-hidden': 'true' }, (byId.get(cluster.cityIds[0]) as MapCity).city.name[locale])
      points.append(label)
      const { width, height } = label.getBoundingClientRect()
      const spots = [
        { left: cluster.x + offset, top: cluster.y - height / 2 },
        { left: cluster.x - offset - width, top: cluster.y - height / 2 },
        { left: cluster.x - width / 2, top: cluster.y + offset },
        { left: cluster.x - width / 2, top: cluster.y - offset - height },
      ].map(({ left, top }) => ({ left, top, right: left + width, bottom: top + height }))
      const free = spots.find(
        (spot) =>
          spot.left >= 0 &&
          spot.top >= 0 &&
          spot.right <= origin.width &&
          spot.bottom <= origin.height &&
          taken.every((box) => spot.right <= box.left || spot.left >= box.right || spot.bottom <= box.top || spot.top >= box.bottom),
      )
      if (!free) {
        label.remove()
        continue
      }
      label.style.left = `${free.left}px`
      label.style.top = `${free.top}px`
      taken.push(free)
    }
  }

  new ResizeObserver(() => drawPoints()).observe(frame)

  const rows = cities.map((entry) => {
    const focusId = `map-city-${entry.city.id}`
    const row = element(
      'button',
      { class: 'row city-row', type: 'button', 'data-focus-id': focusId },
      element('span', { class: 'city-name' }, entry.city.name[locale]),
      element(
        'span',
        { class: 'city-state' },
        element(
          'span',
          { class: 'city-count' },
          element('span', { 'aria-hidden': 'true' }, t('result.outOf', { count: entry.knowledge.correct, total: entry.knowledge.total })),
          element('span', { class: 'visually-hidden' }, `, ${correctSpoken(entry)}, `),
        ),
        stampRow(entry.card),
        icon('chevronRight', { class: 'city-chevron', 'aria-hidden': 'true' }),
      ),
    )
    row.addEventListener('click', () => onOpenCity(entry.city.id, focusId))
    return element('li', {}, row)
  })
  const keyItem = (mark: HTMLElement, text: string) => element('li', {}, element('span', { class: 'map-key-mark', 'aria-hidden': 'true' }, mark), element('span', {}, text))
  const key = element(
    'ul',
    { class: 'map-key', 'aria-label': t('map.legend') },
    keyItem(mapDot(3, false, false), t('map.keyCorrect')),
    // Six right answers are the fewest a complete card needs: two Easy, two Hard and both Expert questions.
    keyItem(mapDot(6, true, false), t('map.keyComplete')),
    keyItem(element('span', { class: 'map-pips' }, ...collectionPieces.map((piece, index) => element('span', { class: 'map-pip', 'data-piece': piece, 'data-earned': String(index === 0) }))), t('map.keyStamps')),
    keyItem(element('span', { class: 'map-group' }, plural('map.group', 4)), t('map.keyGroup')),
  )
  const legend = element('div', { class: 'screen-card map-legend' }, ...(isNewPlayer ? [element('p', { class: 'map-empty' }, t('map.empty'))] : []), key)
  // In landscape the rows scroll inside their card on their own; the card only fades, it has no ring.
  const cityRows = element('ol', { class: 'row-list city-list' }, ...rows)
  markMoreContent(cityRows, { ring: false })
  const list = element(
    'section',
    { class: 'screen-card map-list', 'aria-labelledby': 'map-list-title' },
    element('h3', { id: 'map-list-title', class: 'section-heading' }, t('map.list')),
    cityRows,
  )

  // On a landscape frame that is not a computer the whole column scrolls beside the map instead of the rows alone.
  const side = element('div', { class: 'map-side' }, legend, list)
  const layout = element('div', { class: 'map-layout' }, element('div', { class: 'screen-card map-sheet' }, frame), side)
  markMoreContent(side)
  return windowScreen({ className: 'map-screen', titleId: mapTitleId, title: t('map.title'), onClose, onHome, content: [layout] })
}

export interface CityDetailOptions {
  entry: MapCity
  locale: Locale
  /** `returnFocusId` is the tile that opened the question. */
  onOpenQuestion(questionId: string, returnFocusId: string): void
  onClose(): void
  onHome(): void
}

export const cityDetailTitleId = 'city-detail-title'

/** The postcard of a collected city, or its dashed place with "No postcard yet". */
function postcardOrBlank(city: CatalogCity, card: CityCard, locale: Locale): HTMLElement {
  if (card.pieces.postcard.earned) return element('img', { class: 'postcard-art', src: postcardSrc(city), alt: city.name[locale] })
  return missingPostcard()
}

/** "5/10" with the total smaller and softer, so the right answers are the number the eye reads. */
function cityScore(correct: number, total: number): HTMLElement {
  const [count, ...rest] = t('result.outOf', { count: correct, total }).split('/')
  return element('strong', {}, count, ...(rest.length > 0 ? [element('span', { class: 'city-score-total' }, `/${rest.join('/')}`)] : []))
}

function tileButton(tile: KnowledgeTile, level: Difficulty, number: number, onOpenQuestion: CityDetailOptions['onOpenQuestion']): HTMLElement {
  const levelName = t(`play.difficulty.${level}`)
  if (tile.state === 'unplayed') {
    return element('span', { class: 'tile', 'data-tile': 'unplayed' }, element('span', { 'aria-hidden': 'true' }, '?'), element('span', { class: 'visually-hidden' }, t('tile.unplayed', { level: levelName, number })))
  }
  const focusId = `tile-${tile.questionId}`
  const button = element(
    'button',
    { class: 'tile', type: 'button', 'data-tile': tile.state, 'data-focus-id': focusId },
    icon(tile.state === 'correct' ? 'check' : 'close', { 'aria-hidden': 'true' }),
    element('span', { class: 'visually-hidden' }, t(tile.state === 'correct' ? 'tile.correct' : 'tile.wrong', { level: levelName, number })),
  )
  button.addEventListener('click', () => onOpenQuestion(tile.questionId, focusId))
  return button
}

/**
 * The modal detail of a city: its postcard beside the questions answered right, the postcard and stamps with their
 * conditions and its ten questions as tiles by level. A played tile opens the question; an unplayed one gives nothing
 * away. Nothing is played from the map.
 */
export function cityDetailWindow({ entry, locale, onOpenQuestion, onClose, onHome }: CityDetailOptions): HTMLElement[] {
  const { city, card, knowledge } = entry
  const head = sheetHeader({ titleId: cityDetailTitleId, title: city.name[locale], onClose, onHome })
  const groups = levels.map((level) =>
    element(
      'div',
      { class: 'tile-group' },
      element('h3', { class: 'tile-level' }, t(`play.difficulty.${level}`)),
      element('ol', { class: 'tile-row' }, ...knowledge.tiles[level].map((tile, index) => element('li', {}, tileButton(tile, level, index + 1, onOpenQuestion)))),
    ),
  )
  const legend = element(
    'p',
    { class: 'tile-legend', 'aria-hidden': 'true' },
    element('span', {}, element('span', { class: 'tile-legend-mark', 'data-tile': 'correct' }, icon('check')), t('tile.legendCorrect')),
    element('span', {}, element('span', { class: 'tile-legend-mark', 'data-tile': 'wrong' }, icon('close')), t('tile.legendWrong')),
    element('span', {}, element('span', { class: 'tile-legend-mark', 'data-tile': 'unplayed' }, '?'), t('tile.legendUnplayed')),
  )
  const body = element(
    'div',
    { class: 'window-body' },
    element(
      'div',
      { class: 'city-detail' },
      element('div', { class: 'city-detail-art' }, postcardOrBlank(city, card, locale)),
      element('p', { class: 'city-score' }, cityScore(knowledge.correct, knowledge.total), ' ', t('city.right')),
      stampLines(card),
      element('div', { class: 'city-detail-rest' }, element('div', { class: 'tiles' }, ...groups), legend, element('p', { class: 'tile-hint' }, t('city.hint'))),
    ),
  )
  markMoreContent(body)
  return [head, body]
}

export const questionReviewTitleId = 'question-review-title'

export type QuestionReviewState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; stop: Stop; placeholder: boolean }

export interface QuestionReviewOptions {
  city: CatalogCity
  level: Difficulty
  correct: boolean
  state: QuestionReviewState
  locale: Locale
  onRetry(): void
  onClose(): void
  onHome(): void
}

/**
 * A played question from the city detail: its scene (with the description under a placeholder scene), whether it was
 * ever answered right, the question, the correct answer and the sentence after the answer. The route loads first.
 */
export function questionReviewWindow({ city, level, correct, state, locale, onRetry, onClose, onHome }: QuestionReviewOptions): HTMLElement[] {
  const head = sheetHeader({ titleId: questionReviewTitleId, title: t('review.title', { city: city.name[locale], level: t(`play.difficulty.${level}`) }), onClose, onHome })
  let content: HTMLElement
  if (state.status === 'loading') {
    content = element('div', { class: 'review review-loading', role: 'status' }, element('span', { class: 'review-skeleton', 'aria-hidden': 'true' }), element('p', { class: 'review-message' }, t('review.loading')))
  } else if (state.status === 'error') {
    const retry = element('button', { class: 'secondary', type: 'button', 'data-focus-id': 'review-retry' }, icon('retry', { 'aria-hidden': 'true' }), t('play.retry'))
    retry.addEventListener('click', onRetry)
    content = element('div', { class: 'review-error' }, element('p', { class: 'review-message', role: 'alert' }, t('review.error')), retry)
  } else {
    const { stop, placeholder } = state
    const correctLabel = stop.choices.find((choice) => choice.id === stop.correctChoiceId)?.label[locale] ?? ''
    content = element(
      'div',
      { class: 'review' },
      element(
        'figure',
        { class: 'review-scene' },
        element('img', { class: 'postcard-art', src: `${import.meta.env.BASE_URL}${stop.sceneAsset}`, alt: stop.sceneAlt[locale] }),
        ...(placeholder ? [element('figcaption', { class: 'scene-caption', 'aria-hidden': 'true' }, stop.sceneAlt[locale])] : []),
      ),
      element(
        'div',
        { class: 'review-info' },
        element('p', { class: 'review-status', 'data-correct': String(correct) }, element('span', { class: 'review-status-mark' }, icon(correct ? 'check' : 'close', { 'aria-hidden': 'true' })), t(correct ? 'review.correct' : 'review.wrong')),
        element('h3', { class: 'review-question' }, stop.question[locale]),
        element(
          'div',
          { class: 'review-answer' },
          element('span', { class: 'review-answer-mark', 'aria-hidden': 'true' }, icon('check')),
          element('span', { class: 'review-answer-text' }, element('span', { class: 'review-answer-label' }, t('play.correctChoice')), element('strong', {}, correctLabel)),
        ),
        element('p', { class: 'review-sentence' }, stop.feedback[locale]),
      ),
    )
  }
  const body = element('div', { class: 'window-body' }, content)
  markMoreContent(body)
  return [head, body]
}
