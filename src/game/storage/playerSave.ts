import type { Catalog, Locale } from '../../content/types.ts'
import type { KeyValueStore } from '../../platform/types.ts'
import { summarizeGame, type GameSummary } from '../logic/collection.ts'
import { mergeDailyScores, recordDailyGame, type DailyScores } from '../logic/dailyChallenge.ts'
import type { GameState } from '../logic/game.ts'
import { mergeLevelRounds } from '../logic/levelRounds.ts'
import { migrateRouteDailyResults, migrateRouteProgress } from '../logic/migration.ts'
import {
  applyGame,
  mergeGames,
  mergeIdSet,
  mergeLastPlayedCity,
  mergeLastPlayedLevel,
  mergeLegacyStars,
  mergeUnlockedLevels,
  type PlayerProgress,
} from '../logic/playerProgress.ts'
import { restoreRun } from '../logic/run.ts'
import {
  parseActiveGame,
  parseDailyScores,
  parseGames,
  parseIdSet,
  parseLastPlayedCity,
  parseLastPlayedLevel,
  parseLegacyStars,
  parseLevelRounds,
  parseRouteMigration,
  parseSettings,
  parseUnlockedLevels,
  playerSaveKeys,
  type ActiveGame,
  type PlayerSaveKey,
  type RouteMigration,
  type Settings,
} from './playerSaveSchema.ts'
import { applyCompletedCityRun, parseActiveRun, parseDailyResults, parseProgress, recordDailyRun, storageKeys } from './routeSave.ts'
import { SectionStore } from './sectionStore.ts'

/**
 * `notOwner`: another tab took the game over, or the game is no longer the active one; the stored game is untouched.
 * When the takeover happened while the results were being counted, those results stay counted, which merging allows.
 */
export type GameWriteResult = 'written' | 'notOwner'

/** `progress` is the merged stored progress after the game, `summary` what this game added to it. */
export type GameCompletion = { status: 'completed'; progress: PlayerProgress; summary: GameSummary } | { status: 'notOwner' }

const rewardKeys: readonly PlayerSaveKey[] = [
  playerSaveKeys.correctQuestions,
  playerSaveKeys.playedQuestions,
  playerSaveKeys.levelRounds,
  playerSaveKeys.games,
  playerSaveKeys.legacyStars,
  playerSaveKeys.unlockedLevels,
  playerSaveKeys.legacyPostcards,
  playerSaveKeys.lastPlayedCity,
  playerSaveKeys.lastPlayedLevel,
  playerSaveKeys.dailyScores,
]

/** The route-era sections the migration reads and the sections it writes. */
const routeMigrationKeys: readonly string[] = [
  storageKeys.progress,
  storageKeys.dailyResults,
  storageKeys.activeRun,
  playerSaveKeys.legacyStars,
  playerSaveKeys.unlockedLevels,
  playerSaveKeys.legacyPostcards,
  playerSaveKeys.dailyScores,
]

/**
 * The mixed-format save of one tab (NAVRH-MIX "Ukládání a dvě karty"). Every write of a progress section reads the
 * stored section and merges into it with the logic's merge function, so two tabs never lose or double anything. It
 * never throws on storage failures (see `SectionStore`).
 *
 * Constructing it opens the save: a route-era save is migrated once, and a stored game that already reached its
 * summary is completed, so its rewards are counted without the player confirming anything.
 */
export class PlayerSave {
  readonly #sections: SectionStore
  readonly #tabId: string
  readonly #catalog: Catalog

  constructor(store: KeyValueStore, tabId: string, catalog: Catalog) {
    this.#sections = new SectionStore(store)
    this.#tabId = tabId
    this.#catalog = catalog
    this.#migrateRouteSave()
    const stored = this.#activeGame()
    if (stored?.game.phase === 'summary') this.#complete(stored.game)
  }

  loadSettings(fallbackLocale?: Locale): Settings {
    return parseSettings(this.#sections.read(playerSaveKeys.settings), fallbackLocale)
  }

  /** Settings are not merged between tabs; the last write wins. */
  saveSettings(settings: Settings): void {
    this.#sections.write(playerSaveKeys.settings, settings)
  }

  loadProgress(): PlayerProgress {
    const read = (key: PlayerSaveKey) => this.#sections.read(key)
    return {
      correctQuestionIds: parseIdSet(read(playerSaveKeys.correctQuestions)),
      playedQuestionIds: parseIdSet(read(playerSaveKeys.playedQuestions)),
      levelRounds: parseLevelRounds(read(playerSaveKeys.levelRounds), this.#catalog),
      games: parseGames(read(playerSaveKeys.games)),
      legacyStars: parseLegacyStars(read(playerSaveKeys.legacyStars)),
      unlockedLevels: parseUnlockedLevels(read(playerSaveKeys.unlockedLevels)),
      legacyPostcardCityIds: parseIdSet(read(playerSaveKeys.legacyPostcards)),
      lastPlayedCity: parseLastPlayedCity(read(playerSaveKeys.lastPlayedCity)),
      lastPlayedLevel: parseLastPlayedLevel(read(playerSaveKeys.lastPlayedLevel)),
    }
  }

  /** Route-era "x/3" and mixed "x/5" scores by UTC date. */
  loadDailyScores(): DailyScores {
    return parseDailyScores(this.#sections.read(playerSaveKeys.dailyScores))
  }

  /** The migration discarded an unfinished route-era run; the app shows "Hra má nový formát…" until it confirms. */
  formatNoticePending(): boolean {
    return this.#routeMigration()?.formatNoticePending === true
  }

  confirmFormatNotice(): void {
    this.#sections.write(playerSaveKeys.routeMigration, { formatNoticePending: false } satisfies RouteMigration)
  }

  /** The stored game as saved, without taking it over, e.g. to offer "Continue". */
  loadActiveGame(): GameState | null {
    return this.#activeGame()?.game ?? null
  }

  isActiveGameOwner(): boolean {
    return this.#activeGame()?.ownerTabId === this.#tabId
  }

  /** Replaces any stored game and counts its start (the last played level); this tab becomes its owner. */
  startGame(game: GameState): void {
    this.#record(game)
    this.#writeActiveGame(game)
  }

  /** Takes the stored game over and returns it paused through `restoreRun`, or `null` when there is none. */
  resumeGame(): GameState | null {
    const stored = this.#activeGame()
    if (stored === null) return null
    const game = restoreRun(stored.game)
    this.#writeActiveGame(game)
    return game
  }

  /** Counts every result the game shows so far into the progress, then saves the game. */
  saveGameCheckpoint(game: GameState): GameWriteResult {
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#record(game)
    // Another tab may have started or resumed a game while the sections were merged.
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#writeActiveGame(game)
    return 'written'
  }

  /** Counts the results the player saw (the rest stays in its round) and removes the game; nothing else changes. */
  discardGame(game: GameState): GameWriteResult {
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#record(game)
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#removeActiveGame(game.gameId)
    return 'written'
  }

  /**
   * Counts the finished game (a level game's record and unlocking, a daily game's score) and only then removes it,
   * so a reload in between cannot lose or double anything.
   */
  completeGame(game: GameState): GameCompletion {
    if (game.phase !== 'summary') throw new Error('Only a finished game can be completed.')
    if (!this.#owns(game.gameId)) return { status: 'notOwner' }
    return this.#complete(game)
  }

  /** `true` exactly once per session after the store failed or a newer section was found. */
  takeUnavailableNotice(): boolean {
    return this.#sections.takeUnavailableNotice()
  }

  #complete(game: GameState): GameCompletion {
    const progress = this.#record(game)
    // Rewards that failed to reach the store leave the stored game in place, so a reload completes it again; the
    // session no longer sees it. A newer rewards section never takes this build's rewards, so there it is removed.
    if (rewardKeys.some((key) => this.#sections.failed(key))) this.#sections.detach(playerSaveKeys.activeGame)
    this.#removeActiveGame(game.gameId)
    return { status: 'completed', progress, summary: summarizeGame(progress, game, this.#catalog) }
  }

  /** `applyGame` over the stored progress, merged into each stored section; a finished daily game adds its score. */
  #record(game: GameState): PlayerProgress {
    const progress = applyGame(this.loadProgress(), game, this.#catalog)
    this.#merge(playerSaveKeys.correctQuestions, parseIdSet, mergeIdSet, progress.correctQuestionIds)
    this.#merge(playerSaveKeys.playedQuestions, parseIdSet, mergeIdSet, progress.playedQuestionIds)
    this.#merge(playerSaveKeys.levelRounds, (data) => parseLevelRounds(data, this.#catalog), mergeLevelRounds, progress.levelRounds)
    this.#merge(playerSaveKeys.games, parseGames, mergeGames, progress.games)
    this.#merge(playerSaveKeys.unlockedLevels, parseUnlockedLevels, mergeUnlockedLevels, progress.unlockedLevels)
    this.#merge(playerSaveKeys.lastPlayedCity, parseLastPlayedCity, mergeLastPlayedCity, progress.lastPlayedCity)
    this.#merge(playerSaveKeys.lastPlayedLevel, parseLastPlayedLevel, mergeLastPlayedLevel, progress.lastPlayedLevel)
    if (game.kind === 'daily' && game.phase === 'summary') {
      this.#merge(playerSaveKeys.dailyScores, parseDailyScores, mergeDailyScores, recordDailyGame({}, game))
    }
    return this.loadProgress()
  }

  /**
   * Route-era sections become the "from the previous version" sections once (K10): postcards, the sum of the best
   * stars, unlocked levels and the daily results. A finished run waiting for completion is counted first; an unfinished
   * run is dropped and leaves the format notice pending. The old keys stay untouched. Every value is merged, so a second
   * tab migrating the same save at the same time adds nothing.
   */
  #migrateRouteSave(): void {
    if (this.#routeMigration() !== null) return
    let routeProgress = parseProgress(this.#sections.read(storageKeys.progress))
    let routeDailyResults = parseDailyResults(this.#sections.read(storageKeys.dailyResults))
    const run = parseActiveRun(this.#sections.read(storageKeys.activeRun))?.run ?? null
    if (run?.phase === 'summary' && run.mode === 'city') routeProgress = applyCompletedCityRun(routeProgress, run)
    if (run?.phase === 'summary' && run.mode === 'daily') routeDailyResults = recordDailyRun(routeDailyResults, run)
    const migrated = migrateRouteProgress(routeProgress, this.#catalog)
    this.#merge(playerSaveKeys.legacyStars, parseLegacyStars, mergeLegacyStars, migrated.legacyStars)
    this.#merge(playerSaveKeys.unlockedLevels, parseUnlockedLevels, mergeUnlockedLevels, migrated.unlockedLevels)
    this.#merge(playerSaveKeys.legacyPostcards, parseIdSet, mergeIdSet, migrated.legacyPostcardCityIds)
    this.#merge(playerSaveKeys.dailyScores, parseDailyScores, mergeDailyScores, migrateRouteDailyResults(routeDailyResults))
    // Marking the save migrated after a failed read or write would lose the route-era data for good. The mark then stays
    // in this session's memory, so the format notice still shows, and the next session migrates again, which merging
    // makes harmless.
    if (routeMigrationKeys.some((key) => this.#sections.failed(key))) this.#sections.detach(playerSaveKeys.routeMigration)
    // A tab that opened the save at the same time may have migrated and the player confirmed the notice meanwhile.
    if (this.#routeMigration() !== null) return
    const migration: RouteMigration = { formatNoticePending: run !== null && run.phase !== 'summary' }
    this.#sections.write(playerSaveKeys.routeMigration, migration)
  }

  /** Writes the merge of the stored section and `incoming`, unless that is what the section already holds. */
  #merge<Section>(
    key: PlayerSaveKey,
    parse: (data: unknown) => Section,
    merge: (stored: Section, incoming: Section) => Section,
    incoming: Section,
  ): void {
    const stored = parse(this.#sections.read(key))
    const merged = merge(stored, incoming)
    if (JSON.stringify(merged) !== JSON.stringify(stored)) this.#sections.write(key, merged)
  }

  #routeMigration(): RouteMigration | null {
    return parseRouteMigration(this.#sections.read(playerSaveKeys.routeMigration))
  }

  #activeGame(): ActiveGame | null {
    return parseActiveGame(this.#sections.read(playerSaveKeys.activeGame))
  }

  #writeActiveGame(game: GameState): void {
    this.#sections.write(playerSaveKeys.activeGame, { ownerTabId: this.#tabId, game } satisfies ActiveGame)
  }

  /** A game another tab started meanwhile stays. */
  #removeActiveGame(gameId: string): void {
    if (this.#activeGame()?.game.gameId === gameId) this.#sections.write(playerSaveKeys.activeGame, null)
  }

  #owns(gameId: string): boolean {
    const stored = this.#activeGame()
    return stored !== null && stored.ownerTabId === this.#tabId && stored.game.gameId === gameId
  }
}
