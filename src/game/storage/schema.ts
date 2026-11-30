import { emptyDailyResults, mergeDailyResults, type DailyResults } from '../logic/daily.ts'
import { emptyProgress, mergeProgress, type Progress, type Stars } from '../logic/progress.ts'
import type { RunState, RunStop } from '../logic/run.ts'
import {
  isCount,
  isDailyRunInfo,
  isNonEmptyString,
  isPlayState,
  isRecord,
  isUtcDate,
  parseSettings,
  defaultSettings,
  type Settings,
} from './playerSaveSchema.ts'
import { decodeSection, encodeSection, schemaVersion, type DecodedSection } from './sectionStore.ts'

// The route-era save, which the app uses until WP4 switches it to `PlayerSave`. Settings and the section codec moved to
// the modules of the mixed-format save and are re-exported here for the route-era callers.
export { decodeSection, defaultSettings, encodeSection, parseSettings, schemaVersion, type DecodedSection, type Settings }

const cityStopCount = 10
const dailyStopCount = 3

/** Keys without the `postcard-trail:` prefix, which the adapter adds. */
export const storageKeys = {
  settings: 'settings',
  progress: 'progress',
  dailyResults: 'daily-results',
  activeRun: 'active-run',
} as const

export type StorageKey = (typeof storageKeys)[keyof typeof storageKeys]

/** The single run of the device and the tab that last explicitly started or resumed it. */
export interface ActiveRun {
  ownerTabId: string
  run: RunState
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

/** `null` both for no active run and for a run that does not have the shape of `RunState`. */
export function parseActiveRun(data: unknown): ActiveRun | null {
  if (!isRecord(data) || !isNonEmptyString(data.ownerTabId) || !isRunState(data.run)) return null
  return { ownerTabId: data.ownerTabId, run: data.run }
}

/** Pure check over the stored active-run value, e.g. `StorageEvent.newValue` of the active-run key. */
export function ownsActiveRun(storedActiveRun: string | null, tabId: string): boolean {
  const section = decodeSection(storedActiveRun)
  return section.status === 'usable' && parseActiveRun(section.data)?.ownerTabId === tabId
}

/** Checks the shape of `RunState` and the consistency between its fields that `reduceRun` keeps. */
function isRunState(value: unknown): value is RunState {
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
function isRunStop(value: unknown): value is RunStop {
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
