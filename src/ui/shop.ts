import { appearanceItems, appearanceSlots, type Appearance, type AppearanceItem, type AppearanceSlot } from '../game/logic/appearances.ts'
import { playIcon } from '../game/render/playIcons.ts'
import { plural, t, type MessageKey } from '../i18n/index.ts'
import { appearanceThumb, markerIcons } from './appearanceThumb.ts'
import { countUp } from './countUp.ts'
import { element, icon, iconButton } from './element.ts'
import { markMoreContent } from './moreContent.ts'

export const shopTitleId = 'shop-title'

/** What the shop shows of the save: the balance, what the player owns and what is used in each slot. */
export interface ShopState {
  balance: number
  ownedIds: readonly string[]
  used: Appearance
}

export interface ShopOptions extends ShopState {
  /** The item shown in the preview first. */
  selectedId: string
  /** The scene the preview shows the appearances on. */
  sceneSrc: string
  /** A tile was chosen for the preview. */
  onChoose(itemId: string): void
  onBuy(itemId: string): void
  onUse(itemId: string): void
  onClose(): void
}

export interface ShopUpdate {
  /** A line for a screen reader, e.g. what was bought. */
  announce?: string
  /** The tile jumps once: the item was bought. */
  boughtId?: string
  /** The balance runs to its new value; false sets it at once. */
  animate: boolean
}

export interface Shop {
  element: HTMLElement
  /** Draws the state in place, so the focus and the scroll stay where they are. A state already shown changes nothing. */
  update(state: ShopState, change: ShopUpdate): void
  /** The item in the preview. */
  select(itemId: string): void
  /** Stops a balance still running, for a screen that leaves. */
  stopNumbers(): void
}

type TileState = 'using' | 'owned' | 'affordable' | 'locked'

/** The balance runs over this long (FEEL § Odměny: obchod). */
const balanceCountMs = 400

const itemName = (itemId: string): string => t(`appearance.${itemId}` as MessageKey)
const slotKey = (slot: AppearanceSlot, family: 'slot' | 'kind'): MessageKey => `shop.${family}.${slot}`

/** Five stops of the route, the last the current one, drawn by the classes of the game screen. */
function previewTrail(marker: string): HTMLElement {
  const stops = [0, 1, 2, 3].map(() => element('li', { class: 'trail-stop is-correct' }, playIcon('check')))
  const now = element('li', { class: 'trail-stop current', 'aria-current': 'step' }, playIcon(markerIcons[marker] ?? 'plane'))
  return element('ol', { class: 'trail shop-trail', 'aria-hidden': 'true' }, ...stops, now)
}

/**
 * STYLE § Obchod: a preview of the chosen appearance on a real game situation, the catalog in three sections and a
 * footer with the one main button of the chosen item. The preview wears the appearances through the attributes and
 * classes the game screen uses, so there is one definition of each look.
 */
export function shopScreen(options: ShopOptions): Shop {
  let { balance, ownedIds, used } = options
  let selectedId = options.selectedId
  let stopCount = (): void => undefined
  let previewKey = ''
  const keyOf = (state: ShopState) => JSON.stringify([state.balance, state.ownedIds, state.used])
  let drawnState = keyOf(options)

  const balanceAmount = element('span', { class: 'wallet-amount', 'aria-hidden': 'true' })
  const wallet = element('span', { class: 'wallet shop-balance', role: 'img' }, playIcon('coin'), balanceAmount)
  const close = iconButton('close', t('window.close'), { 'data-focus-id': 'window-close' })
  close.addEventListener('click', options.onClose)
  const bar = element('header', { class: 'window-bar window-bar-glass shop-bar' }, close, element('h2', { id: shopTitleId, class: 'window-title' }, element('span', {}, t('shop.title')), wallet))

  const frameImage = element('img', { class: 'scene-art', src: options.sceneSrc, alt: '' })
  const trail = element('div', { class: 'shop-route' })
  const stage = element(
    'div',
    { class: 'shop-stage' },
    element('div', { class: 'shop-scene' }, element('figure', { class: 'scene-frame' }, frameImage)),
    trail,
    element(
      'div',
      { class: 'card shop-card' },
      element('p', { class: 'card-meta' }, element('span', { class: 'difficulty' }, t('play.difficulty.hard'))),
      element('p', { class: 'question' }, t('shop.previewQuestion')),
    ),
  )
  const preview = element('section', { class: 'shop-preview', 'aria-label': t('shop.preview') }, stage)

  const announcer = element('p', { class: 'visually-hidden', role: 'status' })
  const action = element('button', { class: 'primary shop-action', type: 'button', 'data-focus-id': 'shop-action' })
  const selectedName = element('b')
  const selectedKind = element('small')
  const footer = element('footer', { class: 'shop-footer' }, element('div', { class: 'shop-selected' }, selectedName, selectedKind), action)

  const tiles = new Map<string, HTMLButtonElement>()
  const sections = appearanceSlots.map((slot) => {
    const items = appearanceItems.filter((item) => item.slot === slot)
    const list = element(
      'ul',
      { class: 'shop-tiles' },
      ...items.map((item) => {
        const tile = element('button', { class: 'shop-tile', type: 'button', 'data-focus-id': `shop-${item.id}`, 'data-item': item.id })
        tile.addEventListener('click', () => {
          select(item.id)
          options.onChoose(item.id)
        })
        tiles.set(item.id, tile)
        return element('li', {}, tile)
      }),
    )
    return element('section', { class: 'shop-section' }, element('h3', { class: 'section-heading' }, t(slotKey(slot, 'slot'))), list)
  })
  const scroller = element('div', { class: 'shop-sections' }, ...sections)
  markMoreContent(scroller, { ring: false })
  const catalog = element('section', { class: 'screen-card shop-catalog' }, scroller, footer)

  const root = element('div', { class: 'window-screen shop-screen' }, bar, element('div', { class: 'window-body shop-body' }, preview, catalog, announcer))

  const stateOf = (item: AppearanceItem): TileState => {
    if (used[item.slot] === item.id) return 'using'
    if (ownedIds.includes(item.id)) return 'owned'
    return balance >= item.price ? 'affordable' : 'locked'
  }

  function drawTile(item: AppearanceItem): void {
    const tile = tiles.get(item.id) as HTMLButtonElement
    const state = stateOf(item)
    const name = itemName(item.id)
    const status =
      state === 'using'
        ? element('span', { class: 'shop-status', 'aria-hidden': 'true' }, icon('check'), t('shop.status.using'))
        : state === 'owned'
          ? element('span', { class: 'shop-status', 'aria-hidden': 'true' }, t('shop.status.owned'))
          : element('span', { class: 'shop-status', 'aria-hidden': 'true' }, state === 'locked' ? icon('lock') : playIcon('coin'), String(item.price))
    const spoken = state === 'affordable' || state === 'locked' ? t(state === 'locked' ? 'shop.spoken.locked' : 'shop.spoken.price', { price: item.price }) : t(`shop.spoken.${state}`)
    tile.dataset.state = state
    tile.setAttribute('aria-pressed', String(item.id === selectedId))
    tile.setAttribute('aria-label', `${name}, ${t(slotKey(item.slot, 'kind'))}, ${spoken}`)
    tile.replaceChildren(appearanceThumb(item.id, options.sceneSrc), element('span', { class: 'shop-name', 'aria-hidden': 'true' }, name), status)
  }

  function drawAction(item: AppearanceItem): void {
    const state = stateOf(item)
    action.dataset.state = state
    action.toggleAttribute('data-disabled', state === 'using' || state === 'locked')
    action.setAttribute('aria-disabled', String(state === 'using' || state === 'locked'))
    action.removeAttribute('aria-label')
    if (state === 'using') action.replaceChildren(t('shop.using'))
    else if (state === 'owned') action.replaceChildren(t('shop.use'))
    else if (state === 'affordable') {
      action.replaceChildren(t('shop.buyFor'), playIcon('coin'), element('span', { class: 'pay-price' }, String(item.price)))
      action.setAttribute('aria-label', t('shop.buyAria', { item: itemName(item.id), price: item.price }))
    } else action.replaceChildren(plural('help.missing', item.price - balance))
  }

  function drawPreview(item: AppearanceItem): void {
    const shown: Appearance = { ...used, [item.slot]: item.id }
    const key = `${shown.marker}|${shown.frame}|${shown.cardTheme}`
    if (key === previewKey) return
    previewKey = key
    stage.dataset.frame = shown.frame
    stage.dataset.card = shown.cardTheme
    trail.replaceChildren(previewTrail(shown.marker))
    // The preview changes by a short fade (FEEL § Odměny); the class is set anew so the fade starts again.
    stage.classList.remove('is-changing')
    void stage.offsetWidth
    stage.classList.add('is-changing')
  }

  function drawSelection(): void {
    const item = appearanceItems.find((candidate) => candidate.id === selectedId) as AppearanceItem
    selectedName.textContent = itemName(item.id)
    selectedKind.textContent = t(slotKey(item.slot, 'kind'))
    drawAction(item)
  }

  function drawAll(): void {
    for (const item of appearanceItems) drawTile(item)
    drawSelection()
  }

  function drawBalance(shown: number): void {
    balanceAmount.textContent = String(shown)
  }

  function select(itemId: string): void {
    selectedId = itemId
    drawAll()
    drawPreview(appearanceItems.find((candidate) => candidate.id === itemId) as AppearanceItem)
  }

  action.addEventListener('click', () => {
    if (action.getAttribute('aria-disabled') === 'true') return
    const item = appearanceItems.find((candidate) => candidate.id === selectedId) as AppearanceItem
    if (stateOf(item) === 'affordable') options.onBuy(item.id)
    else if (stateOf(item) === 'owned') options.onUse(item.id)
  })

  function setBalance(next: number, animate: boolean): void {
    const previous = balance
    balance = next
    wallet.setAttribute('aria-label', plural('summary.balanceSpoken', next))
    stopCount()
    if (animate && previous !== next) stopCount = countUp([previous], [next], { durationMs: balanceCountMs }, ([shown]) => drawBalance(shown))
    else drawBalance(next)
  }

  setBalance(balance, false)
  drawAll()
  drawPreview(appearanceItems.find((candidate) => candidate.id === selectedId) as AppearanceItem)

  return {
    element: root,
    update(state, { announce, boughtId, animate }) {
      if (announce) announcer.textContent = announce
      // Another tab saves its game every second: drawing the same state again would lose a click and stop the balance.
      if (keyOf(state) === drawnState) return
      drawnState = keyOf(state)
      ;({ ownedIds, used } = state)
      setBalance(state.balance, animate)
      drawAll()
      drawPreview(appearanceItems.find((candidate) => candidate.id === selectedId) as AppearanceItem)
      if (boughtId) {
        const tile = tiles.get(boughtId)
        tile?.classList.remove('is-bought')
        void tile?.offsetWidth
        if (animate) tile?.classList.add('is-bought')
      }
    },
    select,
    stopNumbers: () => stopCount(),
  }
}
