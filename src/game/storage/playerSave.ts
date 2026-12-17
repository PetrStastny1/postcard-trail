import type { Catalog, Locale } from '../../content/types.ts'
import type { KeyValueStore } from '../../platform/types.ts'
import { buyAppearance, ownedAppearanceIds, rewardGoal, selectAppearance, type Appearance, type RewardGoal } from '../logic/appearances.ts'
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
import {
  answerCoins,
  claimDailyReward,
  claimedRewardDays,
  coinBreakdown,
  dailyRewardOffer,
  doublingBonus,
  earliestPlayedUtcDate,
  emptyWallet,
  mergeFirstPlayed,
  mergeWallet,
  playedUtcDate,
  walletBalance,
  type CoinBreakdown,
  type DailyRewardOffer,
  type GameCoins,
  type RewardMethod,
  type Wallet,
} from '../logic/rewards.ts'
import { restoreRun } from '../logic/run.ts'
import {
  parseActiveGame,
  parseAppearance,
  parseFirstPlayed,
  parseWallet,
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
  sectionFormatVersions,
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

/** What the player can do with the coins and the shop; the balance is derived from the wallet and the active game. */
export interface RewardsState {
  balance: number
  /** Defaults and bought items, in catalog order. */
  ownedItemIds: string[]
  appearance: Appearance
  /** `null` when everything is bought. */
  goal: RewardGoal | null
}

export type PurchaseOutcome =
  | { status: 'bought'; balance: number; appearance: Appearance }
  | { status: 'owned' }
  | { status: 'insufficient'; missingCoins: number }

/** `bonus` is the coins the doubling added; `unavailable` covers an unknown game, nothing to double and a repeat. */
export type DoubleOutcome = { status: 'doubled'; bonus: number; coins: CoinBreakdown; balance: number } | { status: 'unavailable' }

export type ClaimOutcome = { status: 'claimed'; coins: number; balance: number } | { status: 'unavailable' }

const rewardKeys: readonly PlayerSaveKey[] = [
  playerSaveKeys.wallet,
  playerSaveKeys.firstPlayed,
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
    this.#sections = new SectionStore(store, sectionFormatVersions)
    this.#tabId = tabId
    this.#catalog = catalog
    this.#migrateRouteSave()
    this.#recordFirstPlayedOfExistingSave()
    const stored = this.#activeGame()
    if (stored?.game.phase === 'summary') this.#complete(stored.game, stored.ownerTabId)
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

  /** The balance, the owned and used appearances and the next goal. */
  loadRewards(): RewardsState {
    const wallet = this.#loadWallet()
    const balance = this.#balance(wallet)
    return {
      balance,
      ownedItemIds: ownedAppearanceIds(wallet.purchases),
      appearance: parseAppearance(this.#sections.read(playerSaveKeys.appearance), wallet.purchases),
      goal: rewardGoal(wallet.purchases, balance),
    }
  }

  /** The coins a completed game earned, `null` for a game that is not completed. */
  loadGameCoins(gameId: string): CoinBreakdown | null {
    const earned = this.#loadWallet().earned[gameId]
    return earned === undefined ? null : coinBreakdown(earned)
  }

  /**
   * Buys the item and uses it at once, from the stored balance, so a second tab that shows the item for sale charges
   * nothing: it finds the item owned. An unaffordable item is refused with the coins that are missing.
   */
  buyAppearance(itemId: string): PurchaseOutcome {
    const wallet = this.#loadWallet()
    const result = buyAppearance(wallet, this.loadRewards().appearance, itemId, this.#balance(wallet))
    if (result.status !== 'bought') return result
    this.#mergeWallet(result.wallet)
    this.#sections.write(playerSaveKeys.appearance, result.appearance)
    return { status: 'bought', balance: this.#balance(this.#loadWallet()), appearance: result.appearance }
  }

  /** Uses an owned appearance in its slot; `false` when the item is not owned. */
  selectAppearance(itemId: string): boolean {
    const appearance = selectAppearance(this.loadRewards().appearance, this.#loadWallet().purchases, itemId)
    if (appearance === null) return false
    this.#sections.write(playerSaveKeys.appearance, appearance)
    return true
  }

  /**
   * Doubles the answers and stars part of a completed game's coins, once. The flag is saved with the game's coins, so a
   * reload or another tab finds it done. The caller has the rewarded video completed first.
   */
  doubleResult(gameId: string): DoubleOutcome {
    const earned = this.#loadWallet().earned[gameId]
    if (earned === undefined || doublingBonus(earned) === 0) return { status: 'unavailable' }
    const bonus = doublingBonus(earned)
    this.#mergeWallet({ ...emptyWallet, earned: { [gameId]: { ...earned, doubled: true } } })
    return { status: 'doubled', bonus, coins: coinBreakdown({ ...earned, doubled: true }), balance: this.#balance(this.#loadWallet()) }
  }

  /** The reward of `todayUtcDate`, `null` on the first day of playing and once it is claimed. */
  dailyRewardOffer(todayUtcDate: string): DailyRewardOffer | null {
    return dailyRewardOffer(this.#loadWallet(), this.#firstPlayed(), todayUtcDate)
  }

  /** How many days of the running daily reward series are claimed on `todayUtcDate` (0–7). */
  claimedRewardDays(todayUtcDate: string): number {
    return claimedRewardDays(this.#loadWallet(), todayUtcDate)
  }

  /** Claims today's reward from the stored wallet, so a second tab or a reload cannot claim it again. */
  claimDailyReward(todayUtcDate: string, method: RewardMethod): ClaimOutcome {
    const wallet = this.#loadWallet()
    const offer = dailyRewardOffer(wallet, this.#firstPlayed(), todayUtcDate)
    if (offer === null) return { status: 'unavailable' }
    this.#mergeWallet(claimDailyReward(wallet, offer, method))
    // Another tab may have claimed the day meanwhile; the stored claim, the higher one, is what the player gets.
    const stored = this.#loadWallet()
    return { status: 'claimed', coins: stored.dailyClaims[todayUtcDate].coins, balance: this.#balance(stored) }
  }

  /** Replaces any stored game and counts its start (the last played level); this tab becomes its owner. */
  startGame(game: GameState): void {
    const replaced = this.#activeGame()
    if (replaced !== null) this.#settleHelpSpending(replaced.game)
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

  /** Counts every result the game shows so far into the progress, then saves the game; a finished game goes first. */
  saveGameCheckpoint(game: GameState): GameWriteResult {
    if (!this.#owns(game.gameId)) return 'notOwner'
    if (game.phase === 'summary') {
      this.#storeSummary(game)
      return 'written'
    }
    this.#record(game)
    // Another tab may have started or resumed a game while the sections were merged.
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#writeActiveGame(game)
    return 'written'
  }

  /**
   * Counts the results the player saw (the rest stays in its round) and removes the game; paid helps stay paid and the
   * coins of its right answers, which the bar showed the moment they were earned, stay earned.
   */
  discardGame(game: GameState): GameWriteResult {
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#record(game)
    this.#settleHelpSpending(game)
    if (!this.#owns(game.gameId)) return 'notOwner'
    this.#removeActiveGame(game.gameId, this.#tabId)
    return 'written'
  }

  /**
   * Stores the finished game unless its summary is stored already, credits its coins, then counts it (a level game's
   * record and unlocking, a daily game's score), and only then removes it (`#storeSummary` explains the order).
   */
  completeGame(game: GameState): GameCompletion {
    if (game.phase !== 'summary') throw new Error('Only a finished game can be completed.')
    if (!this.#owns(game.gameId)) return { status: 'notOwner' }
    if (this.#activeGame()?.game.phase !== 'summary') this.#writeActiveGame(game)
    return this.#complete(game, this.#tabId)
  }

  /** `true` exactly once per session after the store failed or a newer section was found. */
  takeUnavailableNotice(): boolean {
    return this.#sections.takeUnavailableNotice()
  }

  /**
   * Stores the finished game before anything counts it, so from that write on a reload completes it (U8). Then its coins
   * go before its record, pieces and unlock: an interruption after any write never leaves the store showing the game
   * without its coins, and completing it again credits nothing twice.
   */
  #storeSummary(game: GameState): void {
    this.#writeActiveGame(game)
    this.#creditGame(game)
    this.#record(game)
  }

  /**
   * `ownerTabId` is the owner the game had when its completion started; when another tab took the same game over
   * meanwhile, that tab completes it, so it stays stored and the result is `notOwner` (its counted results stay counted).
   */
  #complete(game: GameState, ownerTabId: string): GameCompletion {
    const coins = this.#creditGame(game)
    const progress = this.#record(game)
    const summary = summarizeGame(progress, game, this.#catalog)
    // Rewards that failed to reach the store leave the stored game in place, so a reload completes it again; the
    // session no longer sees it. A newer rewards section never takes this build's rewards, so there it is removed.
    if (rewardKeys.some((key) => this.#sections.failed(key))) this.#sections.detach(playerSaveKeys.activeGame)
    if (!this.#removeActiveGame(game.gameId, ownerTabId)) return { status: 'notOwner' }
    return { status: 'completed', progress, summary: { ...summary, coins } }
  }

  /**
   * Credits the coins of the finished game under its ID, together with what its helps cost, in one write, before any
   * section counts the game. The coins are those of the summary over the stored progress with the game applied. A game
   * that is credited already (its summary checkpoint, or a completion that was interrupted) keeps its first amounts and
   * its doubling.
   */
  #creditGame(game: GameState): CoinBreakdown {
    const stored = this.#loadWallet().earned[game.gameId]
    const earned = stored ?? this.#earnedCoins(game)
    this.#mergeWallet({
      ...emptyWallet,
      earned: stored === undefined ? { [game.gameId]: earned } : {},
      helpSpent: game.coinsSpent > 0 ? { [game.gameId]: game.coinsSpent } : {},
    })
    // Coins that did not reach the store hold the game's progress back with them, so no tab sees the game counted
    // without its coins; the stored summary lets a reload complete it.
    if (this.#sections.failed(playerSaveKeys.wallet)) for (const key of rewardKeys) this.#sections.detach(key)
    return coinBreakdown(earned)
  }

  #earnedCoins(game: GameState): GameCoins {
    const { answers, stars, pieces, unlock } = summarizeGame(applyGame(this.loadProgress(), game, this.#catalog), game, this.#catalog).coins
    return { answers, stars, pieces, unlock, doubled: false }
  }

  /**
   * A game that ends without completion (discarded, replaced) keeps its payments and the coins of its right answers:
   * they move to the wallet. Until they
   * are stored there the stored game holds them, so when the wallet write fails the game stays in the store and this
   * session goes on without it (as `#complete` does); otherwise a reload would refund the payments.
   */
  #settleHelpSpending(game: GameState): void {
    const answered = game.correct > 0 && this.#loadWallet().earned[game.gameId] === undefined
    if (game.coinsSpent === 0 && !answered) return
    this.#mergeWallet({
      ...emptyWallet,
      earned: answered ? { [game.gameId]: answerCoins(game.correct) } : {},
      helpSpent: game.coinsSpent > 0 ? { [game.gameId]: game.coinsSpent } : {},
    })
    if (this.#sections.failed(playerSaveKeys.wallet)) this.#sections.detach(playerSaveKeys.activeGame)
  }

  #loadWallet(): Wallet {
    return parseWallet(this.#sections.read(playerSaveKeys.wallet))
  }

  #mergeWallet(incoming: Wallet): void {
    this.#merge(playerSaveKeys.wallet, parseWallet, mergeWallet, incoming)
  }

  #balance(wallet: Wallet): number {
    const active = this.#activeGame()?.game
    return walletBalance(wallet, active === undefined ? null : { gameId: active.gameId, coinsSpent: active.coinsSpent, correct: active.correct })
  }

  #firstPlayed(): string | null {
    return parseFirstPlayed(this.#sections.read(playerSaveKeys.firstPlayed))
  }

  #mergeFirstPlayed(utcDate: string | null): void {
    this.#merge(playerSaveKeys.firstPlayed, parseFirstPlayed, mergeFirstPlayed, utcDate)
  }

  /**
   * A player from before the rewards has no first-play date; the earliest date the save still shows, the unfinished game
   * included, stands for it, so the daily reward is offered from the next day on. Without any date the first game
   * started sets it (`#record`).
   */
  #recordFirstPlayedOfExistingSave(): void {
    if (this.#firstPlayed() !== null) return
    const activeGameStartedAtMs = this.#activeGame()?.game.startedAtMs ?? null
    this.#mergeFirstPlayed(earliestPlayedUtcDate(this.loadProgress(), this.loadDailyScores(), activeGameStartedAtMs))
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
    this.#mergeFirstPlayed(playedUtcDate(game.startedAtMs))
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

  /**
   * A game another tab started meanwhile stays. `false` when another tab took this game over, which then stays too.
   */
  #removeActiveGame(gameId: string, ownerTabId: string): boolean {
    const stored = this.#activeGame()
    if (stored?.game.gameId !== gameId) return true
    if (stored.ownerTabId !== ownerTabId) return false
    this.#sections.write(playerSaveKeys.activeGame, null)
    return true
  }

  #owns(gameId: string): boolean {
    const stored = this.#activeGame()
    return stored !== null && stored.ownerTabId === this.#tabId && stored.game.gameId === gameId
  }
}
