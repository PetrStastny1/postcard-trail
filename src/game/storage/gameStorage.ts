import type { Catalog } from '../../content/types.ts'
import type { KeyValueStore } from '../../platform/types.ts'
import { recordDailyRun, type DailyResults } from '../logic/daily.ts'
import { applyCompletedCityRun, type CityRunSummary, type Progress } from '../logic/progress.ts'
import { restoreRun, type RunState } from '../logic/run.ts'
import {
  parseActiveRun,
  parseDailyResults,
  parseProgress,
  parseSettings,
  storageKeys,
  type ActiveRun,
  type Settings,
  type StorageKey,
} from './schema.ts'
import { SectionStore } from './sectionStore.ts'

/** `notOwner`: another tab took the run over, or the run is no longer the active one. Nothing was written. */
export type RunWriteResult = 'written' | 'notOwner'

export type CityRunCompletion = { status: 'completed'; summary: CityRunSummary } | { status: 'notOwner' }

/** `dailyResults` are the merged stored results; the run's date keeps a result saved earlier by another tab. */
export type DailyRunCompletion = { status: 'completed'; dailyResults: DailyResults } | { status: 'notOwner' }

/**
 * The versioned save of one tab. It never throws on storage failures: a section whose `KeyValueStore` call
 * failed, or that a newer build wrote, is kept in memory for the rest of the session and never written to the store.
 */
export class GameStorage {
  readonly #sections: SectionStore
  readonly #tabId: string

  constructor(store: KeyValueStore, tabId: string) {
    this.#sections = new SectionStore(store)
    this.#tabId = tabId
  }

  loadSettings(): Settings {
    return parseSettings(this.#sections.read(storageKeys.settings))
  }

  /** Settings are not merged between tabs; the last write wins. */
  saveSettings(settings: Settings): void {
    this.#sections.write(storageKeys.settings, settings)
  }

  loadProgress(): Progress {
    return parseProgress(this.#sections.read(storageKeys.progress))
  }

  loadDailyResults(): DailyResults {
    return parseDailyResults(this.#sections.read(storageKeys.dailyResults))
  }

  /** The stored run as saved, without taking it over, e.g. to offer "Continue". */
  loadActiveRun(): RunState | null {
    return this.#activeRun()?.run ?? null
  }

  isActiveRunOwner(): boolean {
    return this.#activeRun()?.ownerTabId === this.#tabId
  }

  /** Replaces any stored run; this tab becomes its owner. */
  startRun(run: RunState): void {
    this.#sections.write(storageKeys.activeRun, { ownerTabId: this.#tabId, run } satisfies ActiveRun)
  }

  /** Takes the stored run over and returns it paused through `restoreRun`, or `null` when there is none. */
  resumeRun(): RunState | null {
    const activeRun = this.#activeRun()
    if (activeRun === null) return null
    const run = restoreRun(activeRun.run)
    this.#sections.write(storageKeys.activeRun, { ownerTabId: this.#tabId, run } satisfies ActiveRun)
    return run
  }

  saveRunCheckpoint(run: RunState): RunWriteResult {
    if (!this.#ownsRun(run.runId)) return 'notOwner'
    this.#sections.write(storageKeys.activeRun, { ownerTabId: this.#tabId, run } satisfies ActiveRun)
    return 'written'
  }

  /** Removes only the active run; rewards and settings stay. */
  discardRun(runId: string): RunWriteResult {
    if (!this.#ownsRun(runId)) return 'notOwner'
    this.#sections.write(storageKeys.activeRun, null)
    return 'written'
  }

  /** Merges the rewards into the stored progress first, then removes the run, so a reload in between cannot duplicate them. */
  completeCityRun(run: RunState, catalog: Catalog): CityRunCompletion {
    if (run.mode !== 'city' || run.phase !== 'summary') throw new Error('Only a finished city run can be completed.')
    if (!this.#ownsRun(run.runId)) return { status: 'notOwner' }
    const summary = applyCompletedCityRun(this.loadProgress(), { cityId: run.cityId, correct: run.correct }, catalog)
    this.#sections.write(storageKeys.progress, summary.progress)
    this.#removeCompletedRun(storageKeys.progress)
    return { status: 'completed', summary }
  }

  completeDailyRun(run: RunState): DailyRunCompletion {
    const dailyResults = recordDailyRun(this.loadDailyResults(), run)
    if (!this.#ownsRun(run.runId)) return { status: 'notOwner' }
    this.#sections.write(storageKeys.dailyResults, dailyResults)
    this.#removeCompletedRun(storageKeys.dailyResults)
    return { status: 'completed', dailyResults }
  }

  /** `true` exactly once per session after the store failed or a newer save was found. */
  takeUnavailableNotice(): boolean {
    return this.#sections.takeUnavailableNotice()
  }

  #activeRun(): ActiveRun | null {
    return parseActiveRun(this.#sections.read(storageKeys.activeRun))
  }

  /**
   * Rewards that failed to reach the store leave the stored run in place, so a reload can complete it again;
   * the run is then removed only from this session's memory. A newer rewards section would never take this
   * build's rewards, so there the run is removed as usual.
   */
  #removeCompletedRun(rewardsKey: StorageKey): void {
    if (this.#sections.failed(rewardsKey)) this.#sections.detach(storageKeys.activeRun)
    this.#sections.write(storageKeys.activeRun, null)
  }

  #ownsRun(runId: string): boolean {
    const activeRun = this.#activeRun()
    return activeRun !== null && activeRun.ownerTabId === this.#tabId && activeRun.run.runId === runId
  }
}
