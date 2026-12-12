import type { Catalog, CatalogVersion } from '../../content/types.ts'

// Dates and hashing shared by the daily challenge (`dailyChallenge.ts`), its streak and the save.

const dayMs = 86_400_000
const fnvOffsetBasis = 2_166_136_261
const fnvPrime = 16_777_619

export function fnv1a32(text: string): number {
  let hash = fnvOffsetBasis
  for (const byte of new TextEncoder().encode(text)) {
    hash = Math.imul(hash ^ byte, fnvPrime) >>> 0
  }
  return hash
}

export function utcDateOf(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10)
}

/** The last version effective on `utcDate`, or `null` before the first version, when no daily challenge is offered. */
export function catalogVersionFor(catalog: Catalog, utcDate: string): CatalogVersion | null {
  return catalog.versions.findLast((version) => version.effectiveUtcDate <= utcDate) ?? null
}

/** Takes the route-era daily results and the mixed-format `DailyScores` alike; only the dates count. */
export function hasDailyResult(results: Readonly<Record<string, unknown>>, utcDate: string): boolean {
  return Object.hasOwn(results, utcDate)
}

/** Consecutive days with a result ending today, or yesterday when today has none yet. */
export function dailyStreak(results: Readonly<Record<string, unknown>>, todayUtcDate: string): number {
  const today = dayNumber(todayUtcDate)
  let day = hasDailyResult(results, todayUtcDate) ? today : today - 1
  let streak = 0
  while (hasDailyResult(results, utcDateOf(day * dayMs))) {
    streak++
    day--
  }
  return streak
}

/** Whole days since the epoch of a `YYYY-MM-DD` UTC date. */
export function dayNumber(utcDate: string): number {
  const [year, month, day] = utcDate.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / dayMs
}

export function previousUtcDate(utcDate: string): string {
  return utcDateOf((dayNumber(utcDate) - 1) * dayMs)
}
