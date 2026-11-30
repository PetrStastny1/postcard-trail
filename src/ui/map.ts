import type { Catalog, CatalogCity, Locale } from '../content/types.ts'
import { cityCard, collectionPieces, knowledgeMap, type CityCard, type CityKnowledge } from '../game/logic/collection.ts'
import type { PlayerProgress } from '../game/logic/playerProgress.ts'
import { plural, t } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { clusterCities, fullMapView, landPaths, project, zoomView, type MapCluster, type MapView, type PlacedCity } from './europeMap.ts'
import { markMoreContent } from './moreContent.ts'
import { windowBar, windowScreen } from './windowBar.ts'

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
  locale: Locale
  /** `returnFocusId` is the point or list row that opened the detail. */
  onOpenCity(cityId: string, returnFocusId: string): void
  onClose(): void
  onHome(): void
}

export const mapTitleId = 'map-title'

/** Questions of the city ever answered right, "x/10 right". */
function stateWord({ knowledge }: MapCity): string {
  return t('map.correct', { correct: knowledge.correct, total: knowledge.total })
}

/** A city with its postcard shows a check on the map and in the list. */
const cityState = ({ card }: MapCity) => (card.pieces.postcard.earned ? 'completed' : 'unlocked')

/**
 * The city map: the schematic Europe with a target per city or per group of close cities, and below it (beside it in
 * landscape) the list of all cities in unlock order. A group zooms the map in; "Zoom out" shows the whole map again.
 */
export function mapScreen({ cities, locale, onOpenCity, onClose, onHome }: MapOptions): HTMLElement {
  const placed: PlacedCity[] = cities.map(({ city }) => ({ cityId: city.id, ...project(city.coordinates) }))
  const byId = new Map(cities.map((entry) => [entry.city.id, entry]))
  let view: MapView = fullMapView
  let drawnKey = ''

  const land = landPaths.map((path) => `<path class="map-land" d="${path}" />`).join('')
  const outline = element('div', { class: 'map-art', role: 'img', 'aria-label': t('map.label') })
  outline.innerHTML = `<svg viewBox="0 0 ${fullMapView.width} ${fullMapView.height}" aria-hidden="true">${land}</svg>`
  const svg = outline.querySelector('svg') as SVGSVGElement
  const points = element('div', { class: 'map-points' })
  const frame = element('div', { class: 'map-frame' }, outline, points)
  const tools = element('div', { class: 'map-tools' })

  function drawPoints(focusCityId?: string): void {
    const width = frame.clientWidth
    if (width === 0) return
    const target = cssPixels('--hit-target')
    const clusters = clusterCities(placed, view, { width, height: frame.clientHeight, target })
    const key = JSON.stringify([view, clusters])
    if (key === drawnKey && focusCityId === undefined) return
    drawnKey = key
    // Redrawn on resize too, so the focused target is found again by its city.
    const focusedId = document.activeElement instanceof HTMLElement && points.contains(document.activeElement) ? document.activeElement.dataset.cityIds : undefined
    points.replaceChildren(...clusters.map(pointButton))
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`)
    const zoomed = view !== fullMapView
    if (zoomed) labelPoints(clusters)
    tools.replaceChildren(...(zoomed ? [zoomOutButton()] : []))
    const wanted = focusCityId ?? focusedId?.split(' ')[0]
    if (wanted) [...points.querySelectorAll<HTMLElement>('.map-point')].find((point) => point.dataset.cityIds?.split(' ').includes(wanted))?.focus()
  }

  function pointButton(cluster: MapCluster): HTMLButtonElement {
    const single = cluster.cityIds.length === 1
    const entries = cluster.cityIds.map((cityId) => byId.get(cityId) as MapCity)
    const label = single
      ? t('map.point', { city: entries[0].city.name[locale], state: stateWord(entries[0]) })
      : plural('map.cluster', entries.length, { cities: entries.map(({ city }) => city.name[locale]).join(', ') })
    const focusId = `map-point-${cluster.cityIds[0]}`
    const dot = single
      ? element('span', { class: 'map-dot', 'aria-hidden': 'true' }, ...(cityState(entries[0]) === 'completed' ? [icon('check')] : []))
      : element('span', { class: 'map-dot', 'aria-hidden': 'true' }, String(entries.length))
    const button = element(
      'button',
      {
        class: single ? 'map-point' : 'map-point map-cluster',
        type: 'button',
        'aria-label': label,
        'data-state': single ? cityState(entries[0]) : undefined,
        'data-city-ids': cluster.cityIds.join(' '),
        'data-focus-id': focusId,
      },
      dot,
    )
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
   * Zoomed in, each single city gets its name beside the dot: right, left, below or above, whichever stays inside the
   * map and clear of every dot and earlier name. A name that fits nowhere is left out; the target still says it.
   */
  function labelPoints(clusters: MapCluster[]): void {
    const origin = points.getBoundingClientRect()
    const relative = (rect: DOMRect) => ({ left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top })
    const taken = [...points.querySelectorAll('.map-dot')].map((dot) => relative(dot.getBoundingClientRect()))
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

  function zoomOutButton(): HTMLButtonElement {
    const button = element('button', { class: 'secondary map-zoom-out', type: 'button', 'data-focus-id': 'map-zoom-out' }, t('map.zoomOut'))
    const shownCityId = points.querySelector<HTMLElement>('.map-point')?.dataset.cityIds?.split(' ')[0]
    button.addEventListener('click', () => {
      view = fullMapView
      drawPoints(shownCityId)
    })
    return button
  }

  new ResizeObserver(() => drawPoints()).observe(frame)

  const rows = cities.map((entry, index) => {
    const focusId = `map-city-${entry.city.id}`
    const row = element(
      'button',
      { class: 'city-row', type: 'button', 'data-state': cityState(entry), 'data-focus-id': focusId },
      element('span', { class: 'city-number', 'aria-hidden': 'true' }, String(index + 1)),
      element('span', { class: 'city-name' }, entry.city.name[locale]),
      element(
        'span',
        { class: 'city-state' },
        element('span', {}, stateWord(entry)),
      ),
    )
    row.addEventListener('click', () => onOpenCity(entry.city.id, focusId))
    return element('li', {}, row)
  })
  const list = element(
    'section',
    { class: 'map-list', 'aria-labelledby': 'map-list-title' },
    tools,
    element('h3', { id: 'map-list-title', class: 'section-title' }, t('map.list')),
    element('ol', { class: 'city-list' }, ...rows),
  )
  // In landscape the list scrolls beside the map on its own.
  markMoreContent(list)

  return windowScreen({
    className: 'map-screen',
    titleId: mapTitleId,
    title: t('map.title'),
    onClose,
    onHome,
    content: [element('div', { class: 'map-layout' }, frame, list)],
  })
}

export interface CityDetailOptions {
  entry: MapCity
  locale: Locale
  onClose(): void
  onHome(): void
}

export const cityDetailTitleId = 'city-detail-title'

/**
 * The modal detail of a city: its postcard scene, the questions answered right and the postcard and stamps with their
 * progress. Nothing is played from the map.
 */
export function cityDetailWindow({ entry, locale, onClose, onHome }: CityDetailOptions): HTMLElement[] {
  const { city, card } = entry
  const bar = windowBar({ titleId: cityDetailTitleId, title: city.name[locale], onClose, onHome })
  const art = element('img', { class: 'postcard-art', src: `${import.meta.env.BASE_URL}${city.postcard.sceneAsset}`, alt: '' })
  const pieces = collectionPieces.map((piece) => {
    const progress = card.pieces[piece]
    return element(
      'li',
      { 'data-earned': String(progress.earned) },
      t(`piece.${piece}`),
      ': ',
      progress.earned ? t('piece.earned') : t('result.outOf', { count: progress.correct, total: 2 }),
    )
  })
  const body = element(
    'div',
    { class: 'window-body' },
    element(
      'div',
      { class: 'city-detail' },
      art,
      element('div', { class: 'city-detail-info' }, element('p', { class: 'city-status' }, stateWord(entry)), element('ul', { class: 'city-pieces' }, ...pieces)),
    ),
  )
  markMoreContent(body)
  return [bar, body]
}
