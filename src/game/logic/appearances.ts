import { mergeWallet, type Wallet } from './rewards.ts'

/** Where an appearance shows: the marker on the route, the frame around the scene, the theme of the question card. */
export type AppearanceSlot = 'marker' | 'frame' | 'cardTheme'

export const appearanceSlots: readonly AppearanceSlot[] = ['marker', 'frame', 'cardTheme']

export interface AppearanceItem {
  id: string
  slot: AppearanceSlot
  /** 0 for the default of its slot, which the player always owns. */
  price: number
}

/** In catalog order: slots as listed, the default first in each. Together the paid items cost 1 700 coins. */
export const appearanceItems: readonly AppearanceItem[] = [
  { id: 'plane', slot: 'marker', price: 0 },
  { id: 'train', slot: 'marker', price: 50 },
  { id: 'yacht', slot: 'marker', price: 200 },
  { id: 'cable-car', slot: 'marker', price: 400 },
  { id: 'white-border', slot: 'frame', price: 0 },
  { id: 'brass-rail', slot: 'frame', price: 100 },
  { id: 'airmail', slot: 'frame', price: 500 },
  { id: 'plain-card', slot: 'cardTheme', price: 0 },
  { id: 'ticket', slot: 'cardTheme', price: 150 },
  { id: 'meridians', slot: 'cardTheme', price: 300 },
]

/** The item used in each slot. */
export type Appearance = Record<AppearanceSlot, string>

export const defaultAppearance: Appearance = { marker: 'plane', frame: 'white-border', cardTheme: 'plain-card' }

export type PurchaseResult =
  | { status: 'bought'; wallet: Wallet; appearance: Appearance }
  | { status: 'owned' }
  | { status: 'insufficient'; missingCoins: number }

export interface RewardGoal {
  itemId: string
  price: number
  /** 0 when the balance already covers the price. */
  remainingCoins: number
}

export function appearanceItem(itemId: string): AppearanceItem {
  const item = appearanceItems.find((candidate) => candidate.id === itemId)
  if (item === undefined) throw new Error(`Appearance ${itemId} is not in the catalog.`)
  return item
}

/** The defaults and every item bought, in catalog order. */
export function ownedAppearanceIds(purchases: Readonly<Record<string, number>>): string[] {
  return appearanceItems.filter((item) => item.price === 0 || Object.hasOwn(purchases, item.id)).map((item) => item.id)
}

/**
 * Buys the item for the balance and uses it at once. An owned item costs nothing and changes nothing, so a second tab
 * that still shows the item for sale cannot charge twice. The price is what the catalog asks now.
 */
export function buyAppearance(wallet: Wallet, appearance: Appearance, itemId: string, balance: number): PurchaseResult {
  const item = appearanceItem(itemId)
  if (ownedAppearanceIds(wallet.purchases).includes(itemId)) return { status: 'owned' }
  if (balance < item.price) return { status: 'insufficient', missingCoins: item.price - balance }
  return {
    status: 'bought',
    wallet: mergeWallet(wallet, { earned: {}, helpSpent: {}, dailyClaims: {}, purchases: { [itemId]: item.price } }),
    appearance: { ...appearance, [item.slot]: itemId },
  }
}

/** Uses an owned item in its slot; `null` when the item is not owned. */
export function selectAppearance(appearance: Appearance, purchases: Readonly<Record<string, number>>, itemId: string): Appearance | null {
  const item = appearanceItem(itemId)
  return ownedAppearanceIds(purchases).includes(itemId) ? { ...appearance, [item.slot]: itemId } : null
}

/** The cheapest item not bought yet, the first in the catalog among equals; `null` when everything is bought. */
export function rewardGoal(purchases: Readonly<Record<string, number>>, balance: number): RewardGoal | null {
  const owned = ownedAppearanceIds(purchases)
  const candidates = appearanceItems.filter((item) => !owned.includes(item.id))
  const cheapest = candidates.reduce<AppearanceItem | null>((best, item) => (best === null || item.price < best.price ? item : best), null)
  return cheapest === null ? null : { itemId: cheapest.id, price: cheapest.price, remainingCoins: Math.max(0, cheapest.price - balance) }
}
