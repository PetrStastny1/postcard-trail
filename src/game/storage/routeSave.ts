import type { DailyResults, Progress } from '../logic/migration.ts'
import { starsFor, type Stars } from '../logic/playerProgress.ts'
import type { DailyRunInfo, PlayState, PlayStop } from '../logic/run.ts'
import { isCount, isDailyRunInfo, isNonEmptyString, isPlayState, isRecord, isUtcDate, withHelpFields } from './playerSaveSchema.ts'

// The route-era save, which only the migration of `PlayerSave` still reads (it never writes these sections), and the
// route-era rules the migration applies to a run left finished in it.

const cityStopCount = 10
const dailyStopCount = 3

/** Keys without the `postcard-trail:` prefix, which the adapter adds. */
export const storageKeys = {
  progress: 'progress',
  dailyResults: 'daily-results',
  activeRun: 'active-run',
} as const

/** A stop of a route-era run: its position in the route on top of what the reducer plays. */
export interface RouteRunStop extends PlayStop {
  /** 1–10 */
  routeStopNumber: number
}

/** A route-era run of one city (ten stops) or its daily challenge (three stops). */
export interface RouteRun extends PlayState {
  runId: string
  mode: 'city' | 'daily'
  cityId: string
  daily: DailyRunInfo | null
  stops: RouteRunStop[]
}

/** The single run of the device and the tab that last explicitly started or resumed it. */
export interface ActiveRun {
  ownerTabId: string
  run: RouteRun
}

export const emptyProgress: Progress = { completedCityIds: [], bestStars: {}, postcardCityIds: [] }
export const emptyDailyResults: DailyResults = {}

/** Unions the cities and postcards and keeps the best stars per city, in one sorted JSON form. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const bestStars: Record<string, Stars> = {}
  for (const cityId of sortedUnion(Object.keys(a.bestStars), Object.keys(b.bestStars))) {
    const starsA = a.bestStars[cityId] ?? 0
    const starsB = b.bestStars[cityId] ?? 0
    bestStars[cityId] = starsA >= starsB ? starsA : starsB
  }
  return {
    completedCityIds: sortedUnion(a.completedCityIds, b.completedCityIds),
    bestStars,
    postcardCityIds: sortedUnion(a.postcardCityIds, b.postcardCityIds),
  }
}

/** The stored result wins for each date, so a second tab cannot replace the first saved result. */
export function mergeDailyResults(stored: DailyResults, incoming: DailyResults): DailyResults {
  const merged: DailyResults = {}
  for (const utcDate of [...new Set([...Object.keys(stored), ...Object.keys(incoming)])].sort()) {
    const { cityId, correct } = stored[utcDate] ?? incoming[utcDate]
    merged[utcDate] = { cityId, correct }
  }
  return merged
}

/** A finished city run counted as the route era did: the city completed, its best stars and its postcard. Idempotent. */
export function applyCompletedCityRun(progress: Progress, run: RouteRun): Progress {
  return mergeProgress(progress, { completedCityIds: [run.cityId], bestStars: { [run.cityId]: starsFor(run.correct) }, postcardCityIds: [run.cityId] })
}

/** Records a finished daily run under its start date; a date that already has a result keeps it. */
export function recordDailyRun(results: DailyResults, run: RouteRun): DailyResults {
  if (run.mode !== 'daily' || run.daily === null || run.phase !== 'summary') {
    throw new Error('Only a finished daily run has a daily result.')
  }
  return mergeDailyResults(results, { [run.daily.utcDate]: { cityId: run.cityId, correct: run.correct } })
}

function sortedUnion(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])].sort()
}

/** Keeps every valid city entry and returns the normalized form of `mergeProgress`. */
export function parseProgress(data: unknown): Progress {
  if (!isRecord(data)) return emptyProgress
  const bestStars: Record<string, Stars> = {}
  if (isRecord(data.bestStars)) {
    for (const [cityId, stars] of Object.entries(data.bestStars)) {
      if (cityId !== '' && isStars(stars)) bestStars[cityId] = stars
    }
  }
  return mergeProgress(emptyProgress, {
    completedCityIds: cityIdsOf(data.completedCityIds),
    bestStars,
    postcardCityIds: cityIdsOf(data.postcardCityIds),
  })
}

/** Keeps every valid date entry and returns the normalized form of `mergeDailyResults`. */
export function parseDailyResults(data: unknown): DailyResults {
  if (!isRecord(data)) return emptyDailyResults
  const results: DailyResults = {}
  for (const [utcDate, result] of Object.entries(data)) {
    if (isUtcDate(utcDate) && isRecord(result) && isNonEmptyString(result.cityId) && isDailyCorrect(result.correct)) {
      results[utcDate] = { cityId: result.cityId, correct: result.correct }
    }
  }
  return mergeDailyResults(emptyDailyResults, results)
}

/** `null` both for no active run and for a run that does not have the shape of `RouteRun`. */
export function parseActiveRun(data: unknown): ActiveRun | null {
  if (!isRecord(data) || !isNonEmptyString(data.ownerTabId)) return null
  // A route-era run has no paid-help fields; the migration only counts it.
  const run = withHelpFields(data.run)
  return isRunState(run) ? { ownerTabId: data.ownerTabId, run } : null
}

/** Checks the shape of `RouteRun` and the consistency between its fields that `reduceRun` keeps. */
function isRunState(value: unknown): value is RouteRun {
  if (!isRecord(value) || !isPlayState(value) || !value.stops.every(isRunStop)) return false
  const { stops } = value
  return (
    isNonEmptyString(value.runId) &&
    (value.mode === 'city'
      ? stops.length === cityStopCount && value.daily === null
      : value.mode === 'daily' && stops.length === dailyStopCount && isDailyRunInfo(value.daily)) &&
    isNonEmptyString(value.cityId)
  )
}

/** The route-specific field; `isPlayState` has checked the rest. */
function isRunStop(value: unknown): value is RouteRunStop {
  return isRecord(value) && isCount(value.routeStopNumber) && value.routeStopNumber >= 1 && value.routeStopNumber <= 10
}

function isStars(value: unknown): value is Stars {
  return value === 0 || value === 1 || value === 2 || value === 3
}

function isDailyCorrect(value: unknown): value is number {
  return isCount(value) && value <= 3
}

function cityIdsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isNonEmptyString) : []
}
