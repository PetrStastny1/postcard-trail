import type { Catalog, Difficulty, Locale } from '../../content/types.ts'
import type { LifelineKind } from '../../platform/types.ts'
import { appearanceItems, appearanceSlots, defaultAppearance, ownedAppearanceIds, type Appearance } from '../logic/appearances.ts'
import { collectionPieces, type CollectionPiece, type EarnedPiece } from '../logic/collection.ts'
import { utcDateOf } from '../logic/daily.ts'
import { dailySlotLevels, mergeDailyScores, type DailyQuestionResult, type DailyScore, type DailyScores } from '../logic/dailyChallenge.ts'
import type { GameQuestion, GameState, ProgressAtStart } from '../logic/game.ts'
import { firstLevelRound, gameQuestionCount, levels, mergeLevelRound, type LevelRound, type LevelRounds } from '../logic/levelRounds.ts'
import {
  mergeGames,
  mergeIdSet,
  mergeUnlockedLevels,
  type GameRecord,
  type LastPlayedCity,
  type LastPlayedLevel,
} from '../logic/playerProgress.ts'
import { dailyRewardSeries, mergeWallet, type DailyClaim, type GameCoins, type Wallet } from '../logic/rewards.ts'
import type { DailyRunInfo, HelpAttempt, PlayState, PlayStop, QuestionHelp, RunPhase, StopOutcome, StopResult } from '../logic/run.ts'
import { defaultTraveller, isTraveller, type TravellerId } from '../logic/travellers.ts'
import { decodeSection } from './sectionStore.ts'

const dailyQuestionCount = dailySlotLevels.length

/**
 * Keys of the mixed-format save without the `postcard-trail:` prefix, which the adapter adds. Each `PlayerProgress`
 * field is its own section (NAVRH-MIX "Ukládání a dvě karty"), so a damaged one falls back alone. `settings` is the
 * route-era section, kept unchanged.
 */
export const playerSaveKeys = {
  settings: 'settings',
  correctQuestions: 'correct-questions',
  playedQuestions: 'played-questions',
  levelRounds: 'level-rounds',
  games: 'games',
  legacyStars: 'legacy-stars',
  unlockedLevels: 'unlocked-levels',
  legacyPostcards: 'legacy-postcards',
  lastPlayedCity: 'last-played-city',
  lastPlayedLevel: 'last-played-level',
  dailyScores: 'daily-scores',
  wallet: 'wallet',
  appearance: 'appearance',
  firstPlayed: 'first-played',
  activeGame: 'active-game',
  routeMigration: 'route-migration',
} as const

export type PlayerSaveKey = (typeof playerSaveKeys)[keyof typeof playerSaveKeys]

/**
 * The sections whose format is version 2 (`SectionStore`): the reward sections, which version 1 does not know. Every
 * other section keeps format 1, so a player who goes back to a version 1 build keeps progress and settings; the active
 * game only gained fields, which version 1 accepts and carries along.
 */
export const sectionFormatVersions: Readonly<Record<string, number>> = {
  [playerSaveKeys.wallet]: 2,
  [playerSaveKeys.appearance]: 2,
  [playerSaveKeys.firstPlayed]: 2,
}

export interface Settings {
  locale: Locale
  soundEnabled: boolean
  musicEnabled: boolean
  /** 0–1 */
  volume: number
  vibrationEnabled: boolean
  reducedMotion: boolean
  untimed: boolean
  /** One-time hints the player has already seen. */
  shownHintIds: string[]
  /** The avatar. A save from before the choice of travellers has none and gets the default. */
  traveller: TravellerId
}

export const defaultSettings: Settings = {
  locale: 'en',
  soundEnabled: true,
  musicEnabled: true,
  volume: 0.6,
  vibrationEnabled: true,
  reducedMotion: false,
  untimed: false,
  shownHintIds: [],
  traveller: defaultTraveller,
}

/** The single game of the device and the tab that last explicitly started or resumed it. */
export interface ActiveGame {
  ownerTabId: string
  game: GameState
}

/** The route-era save was migrated; the format notice stays pending until the app confirms it was shown. */
export interface RouteMigration {
  formatNoticePending: boolean
}

/**
 * Each field falls back to its default on its own, so one bad field keeps the others. A player who never chose a
 * language gets `fallbackLocale`, the browser's.
 */
export function parseSettings(data: unknown, fallbackLocale: Locale = defaultSettings.locale): Settings {
  const fields = isRecord(data) ? data : {}
  const { locale, soundEnabled, musicEnabled, volume, vibrationEnabled, reducedMotion, untimed, shownHintIds, traveller } = fields
  return {
    locale: locale === 'en' || locale === 'cs' ? locale : fallbackLocale,
    soundEnabled: typeof soundEnabled === 'boolean' ? soundEnabled : defaultSettings.soundEnabled,
    musicEnabled: typeof musicEnabled === 'boolean' ? musicEnabled : defaultSettings.musicEnabled,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : defaultSettings.volume,
    vibrationEnabled: typeof vibrationEnabled === 'boolean' ? vibrationEnabled : defaultSettings.vibrationEnabled,
    reducedMotion: typeof reducedMotion === 'boolean' ? reducedMotion : defaultSettings.reducedMotion,
    untimed: typeof untimed === 'boolean' ? untimed : defaultSettings.untimed,
    shownHintIds: isStringArray(shownHintIds) ? [...new Set(shownHintIds)] : [...defaultSettings.shownHintIds],
    traveller: isTraveller(traveller) ? traveller : defaultSettings.traveller,
  }
}

/** Correct and played question IDs and the route-era postcard cities: valid IDs kept, unique and sorted. */
export function parseIdSet(data: unknown): string[] {
  return mergeIdSet(Array.isArray(data) ? data.filter(isNonEmptyString) : [], [])
}

/** A level whose round is invalid starts at round 1 of `catalog`; the other levels keep theirs. */
export function parseLevelRounds(data: unknown, catalog: Catalog): LevelRounds {
  const fields = isRecord(data) ? data : {}
  const round = (level: Difficulty) => parseLevelRound(fields[level]) ?? firstLevelRound(catalog)
  return { easy: round('easy'), hard: round('hard'), expert: round('expert') }
}

/** Keeps every valid game entry, keys sorted. */
export function parseGames(data: unknown): Record<string, GameRecord> {
  if (!isRecord(data)) return {}
  const games: Record<string, GameRecord> = {}
  for (const [gameId, game] of Object.entries(data)) {
    if (gameId !== '' && isRecord(game) && isLevel(game.level) && isCount(game.correct) && game.correct <= gameQuestionCount) {
      games[gameId] = { level: game.level, correct: game.correct }
    }
  }
  return mergeGames(games, {})
}

export function parseLegacyStars(data: unknown): number {
  return isCount(data) ? data : 0
}

/** Easy is always unlocked; unknown levels are dropped and the rest is in level order. */
export function parseUnlockedLevels(data: unknown): Difficulty[] {
  return mergeUnlockedLevels(Array.isArray(data) ? data.filter(isLevel) : [], ['easy'])
}

export function parseLastPlayedCity(data: unknown): LastPlayedCity | null {
  if (!isRecord(data)) return null
  const { cityId, gameStartedAtMs, questionNumber } = data
  if (!isNonEmptyString(cityId) || !isCount(gameStartedAtMs) || !isCount(questionNumber)) return null
  if (questionNumber < 1 || questionNumber > gameQuestionCount) return null
  return { cityId, gameStartedAtMs, questionNumber }
}

export function parseLastPlayedLevel(data: unknown): LastPlayedLevel | null {
  if (!isRecord(data) || !isLevel(data.level) || !isCount(data.gameStartedAtMs)) return null
  return { level: data.level, gameStartedAtMs: data.gameStartedAtMs }
}

/**
 * Keeps every valid date entry, both "x/3" route-era and "x/5" mixed scores, keys sorted. A score keeps its slot results
 * only when they are five valid results whose right answers match the score; otherwise it stays without them, so the
 * overview never shows a verdict the score contradicts.
 */
export function parseDailyScores(data: unknown): DailyScores {
  if (!isRecord(data)) return {}
  const scores: DailyScores = {}
  for (const [utcDate, score] of Object.entries(data)) {
    if (!isUtcDate(utcDate) || !isDailyScore(score)) continue
    const { correct, questionCount, questions } = score
    scores[utcDate] = areDailyQuestionsOf(questions, score) ? { correct, questionCount, questions } : { correct, questionCount }
  }
  return mergeDailyScores(scores, {})
}

/** Coins earned and spent: every entry that is valid is kept, keys sorted. */
export function parseWallet(data: unknown): Wallet {
  const fields = isRecord(data) ? data : {}
  return mergeWallet(
    {
      earned: validEntries(fields.earned, isNonEmptyString, parseGameCoins),
      helpSpent: validEntries(fields.helpSpent, isNonEmptyString, (value) => (isCount(value) ? value : null)),
      dailyClaims: validEntries(fields.dailyClaims, isUtcDate, parseDailyClaim),
      purchases: validEntries(
        fields.purchases,
        (itemId) => appearanceItems.some((item) => item.id === itemId && item.price > 0),
        (value) => (isCount(value) ? value : null),
      ),
    },
    { earned: {}, helpSpent: {}, dailyClaims: {}, purchases: {} },
  )
}

/** A slot whose item is unknown, of another slot or not owned uses the default of the slot. */
export function parseAppearance(data: unknown, purchases: Readonly<Record<string, number>>): Appearance {
  const fields = isRecord(data) ? data : {}
  const owned = ownedAppearanceIds(purchases)
  const appearance = { ...defaultAppearance }
  for (const slot of appearanceSlots) {
    const itemId = fields[slot]
    if (typeof itemId === 'string' && owned.includes(itemId) && appearanceItems.some((item) => item.id === itemId && item.slot === slot)) {
      appearance[slot] = itemId
    }
  }
  return appearance
}

/** The first UTC date the player played, `null` before the first game. */
export function parseFirstPlayed(data: unknown): string | null {
  return isUtcDate(data) ? data : null
}

/** `null` both for no active game and for a game that does not have the shape of `GameState`. */
export function parseActiveGame(data: unknown): ActiveGame | null {
  if (!isRecord(data) || !isNonEmptyString(data.ownerTabId)) return null
  const game = withHelpFields(data.game)
  return isGameState(game) ? { ownerTabId: data.ownerTabId, game } : null
}

/**
 * A game saved by version 1, or a route-era run, has no help fields, and a version 1 build that played on a game of
 * version 2 carried them along without keeping them up to date. The game gets none spent if it has none, and as used on
 * the question also the 50:50 its hidden choices show and the +10 s its time above the question's limit shows (a +10 s
 * whose time already ran below the limit leaves no trace, so it counts as not used there). A help video that version 1
 * left pending next to its own skip attempt is dropped, as any pending attempt is when a game is resumed.
 */
export function withHelpFields(game: unknown): unknown {
  if (!isRecord(game) || !isRunShape(game)) return game
  const shown: QuestionHelp[] = []
  if (game.hiddenChoiceIds.length > 0) shown.push('fiftyFifty')
  if (game.remainingMs > game.stops[game.stopIndex].timeLimitMs) shown.push('extraTime')
  const { questionHelp, helpAttempt } = game
  return {
    ...game,
    questionHelp: questionHelp === undefined ? shown : Array.isArray(questionHelp) ? [...new Set([...questionHelp, ...shown])] : questionHelp,
    coinsSpent: game.coinsSpent ?? 0,
    helpAttempt: game.skipAttemptId === null ? (helpAttempt ?? null) : null,
  }
}

/** `null` when the route-era save has not been migrated yet, or the marker is damaged. */
export function parseRouteMigration(data: unknown): RouteMigration | null {
  if (!isRecord(data) || typeof data.formatNoticePending !== 'boolean') return null
  return { formatNoticePending: data.formatNoticePending }
}

/** Pure check over the stored active-game value, e.g. `StorageEvent.newValue` of the `active-game` key. */
export function ownsActiveGame(storedActiveGame: string | null, tabId: string): boolean {
  const section = decodeSection(storedActiveGame)
  return section.status === 'usable' && parseActiveGame(section.data)?.ownerTabId === tabId
}

/**
 * The shape and the consistency `reduceRun` keeps between the fields every played state shares. The caller checks the
 * number of stops and its own stop fields.
 */
export function isPlayState(value: Record<string, unknown>): value is Record<string, unknown> & PlayState {
  return isRunShape(value) && hasConsistentHelp(value)
}

/** The fields of `PlayState` from before paid helps. */
type RunShape = Omit<PlayState, 'questionHelp' | 'coinsSpent' | 'helpAttempt'>

function isRunShape(value: Record<string, unknown>): value is Record<string, unknown> & RunShape {
  const { stops, stopIndex, phase, results, hiddenChoiceIds } = value
  if (!Array.isArray(stops) || !stops.every(isPlayStop) || !isCount(stopIndex) || stopIndex >= stops.length) return false
  if (!isRunPhase(phase) || !Array.isArray(results) || !results.every(isStopResult)) return false
  const stop = stops[stopIndex]
  const answeredStops = phase === 'loading' || phase === 'question' ? stopIndex : stopIndex + 1
  return (
    typeof value.untimed === 'boolean' &&
    isCount(value.round) &&
    value.round >= 1 &&
    typeof value.remainingMs === 'number' &&
    value.remainingMs >= 0 &&
    typeof value.paused === 'boolean' &&
    isStringArray(hiddenChoiceIds) &&
    hiddenChoiceIds.every((choiceId) => stop.choiceIds.includes(choiceId) && choiceId !== stop.correctChoiceId) &&
    Array.isArray(value.usedLifelines) &&
    value.usedLifelines.every(isLifelineKind) &&
    new Set(value.usedLifelines).size === value.usedLifelines.length &&
    (value.skipAttemptId === null || isNonEmptyString(value.skipAttemptId)) &&
    results.length === answeredStops &&
    results.every((result, index) => result.stopId === stops[index].stopId) &&
    (phase !== 'summary' || stopIndex === stops.length - 1) &&
    value.correct === results.filter((result) => result.outcome === 'correct').length &&
    isCount(value.streak) &&
    isCount(value.bestStreak)
  )
}

/** `questionHelp` only holds helps the game used, 50:50 shows hidden choices, and at most one video is pending. */
function hasConsistentHelp(value: Record<string, unknown> & RunShape): boolean {
  const { questionHelp, coinsSpent, helpAttempt } = value
  return (
    Array.isArray(questionHelp) &&
    questionHelp.every((help) => isQuestionHelp(help) && value.usedLifelines.includes(help)) &&
    new Set(questionHelp).size === questionHelp.length &&
    (value.hiddenChoiceIds.length === 0 || questionHelp.includes('fiftyFifty')) &&
    isCount(coinsSpent) &&
    isHelpAttempt(helpAttempt) &&
    (helpAttempt === null || value.skipAttemptId === null)
  )
}

/** A level game has ten questions of its level, each from a level round; the daily game five in the slot levels. */
function isGameState(value: unknown): value is GameState {
  if (!isRecord(value) || !isPlayState(value)) return false
  const { stops } = value
  if (!stops.every(isGameQuestion)) return false
  const common = isNonEmptyString(value.gameId) && isCount(value.startedAtMs) && isProgressAtStart(value.progressAtStart)
  if (value.kind === 'level') {
    return (
      common &&
      isLevel(value.level) &&
      value.daily === null &&
      stops.length === gameQuestionCount &&
      stops.every((question) => question.level === value.level && isCount(question.levelRoundNumber) && question.levelRoundNumber >= 1)
    )
  }
  return (
    common &&
    value.kind === 'daily' &&
    value.level === null &&
    isDailyRunInfo(value.daily) &&
    stops.length === dailyQuestionCount &&
    stops.every((question, index) => question.level === dailySlotLevels[index] && question.levelRoundNumber === null)
  )
}

/** The game-specific fields; `isPlayState` has checked the rest. */
function isGameQuestion(value: unknown): value is GameQuestion {
  return (
    isRecord(value) &&
    isNonEmptyString(value.cityId) &&
    isLevel(value.level) &&
    (value.levelRoundNumber === null || typeof value.levelRoundNumber === 'number') &&
    typeof value.hidesCityBeforeAnswer === 'boolean'
  )
}

function isProgressAtStart(value: unknown): value is ProgressAtStart {
  return (
    isRecord(value) &&
    Array.isArray(value.pieces) &&
    value.pieces.every(isEarnedPiece) &&
    Array.isArray(value.unlockedLevels) &&
    value.unlockedLevels.every(isLevel)
  )
}

function parseGameCoins(value: unknown): GameCoins | null {
  if (!isRecord(value)) return null
  const { answers, stars, pieces, unlock, doubled } = value
  if (!isCount(answers) || !isCount(stars) || !isCount(pieces) || !isCount(unlock) || typeof doubled !== 'boolean') return null
  return { answers, stars, pieces, unlock, doubled }
}

function parseDailyClaim(value: unknown): DailyClaim | null {
  if (!isRecord(value)) return null
  const { day, coins, video } = value
  if (!isCount(day) || day < 1 || day > dailyRewardSeries.length || !isCount(coins) || typeof video !== 'boolean') return null
  return { day, coins, video }
}

/** The entries whose key and value are valid; the rest of the section stays. */
function validEntries<Entry>(
  data: unknown,
  isKey: (key: string) => boolean,
  parseEntry: (value: unknown) => Entry | null,
): Record<string, Entry> {
  const entries: Record<string, Entry> = {}
  if (!isRecord(data)) return entries
  for (const [key, value] of Object.entries(data)) {
    const entry = isKey(key) ? parseEntry(value) : null
    if (entry !== null) entries[key] = entry
  }
  return entries
}

function isQuestionHelp(value: unknown): value is QuestionHelp {
  return value === 'fiftyFifty' || value === 'extraTime'
}

function isHelpAttempt(value: unknown): value is HelpAttempt | null {
  return value === null || (isRecord(value) && isNonEmptyString(value.attemptId) && isQuestionHelp(value.help))
}

function isEarnedPiece(value: unknown): value is EarnedPiece {
  return isRecord(value) && isNonEmptyString(value.cityId) && collectionPieces.includes(value.piece as CollectionPiece)
}

function parseLevelRound(value: unknown): LevelRound | null {
  if (!isRecord(value) || !isCount(value.number) || value.number < 1) return null
  const ids = (field: unknown) => (Array.isArray(field) ? field.filter(isNonEmptyString) : [])
  const round = { number: value.number, cityIds: ids(value.cityIds), playedIds: ids(value.playedIds), nextRoundPlayedIds: ids(value.nextRoundPlayedIds) }
  // Merging a round with itself sorts its ID arrays and drops duplicates.
  return mergeLevelRound(round, round)
}

/** Only the score; its slot results are checked by `areDailyQuestionsOf`. */
function isDailyScore(value: unknown): value is Record<string, unknown> & Pick<DailyScore, 'correct' | 'questionCount'> {
  return (
    isRecord(value) &&
    (value.questionCount === 3 || value.questionCount === 5) &&
    isCount(value.correct) &&
    value.correct <= value.questionCount
  )
}

/** Five valid slot results of a mixed score, as many right as the score. */
function areDailyQuestionsOf(questions: unknown, score: DailyScore): questions is DailyQuestionResult[] {
  return (
    score.questionCount === dailyQuestionCount &&
    Array.isArray(questions) &&
    questions.length === dailyQuestionCount &&
    questions.every(isDailyQuestionResult) &&
    questions.filter((question) => question.outcome === 'correct').length === score.correct
  )
}

function isDailyQuestionResult(value: unknown): value is DailyQuestionResult {
  return isRecord(value) && isNonEmptyString(value.cityId) && isNonEmptyString(value.questionId) && isStopOutcome(value.outcome)
}

export function isDailyRunInfo(value: unknown): value is DailyRunInfo {
  return isRecord(value) && isUtcDate(value.utcDate) && isUtcDate(value.catalogEffectiveUtcDate)
}

function isPlayStop(value: unknown): value is PlayStop {
  if (!isRecord(value)) return false
  const { choiceIds } = value
  return (
    isNonEmptyString(value.stopId) &&
    typeof value.timeLimitMs === 'number' &&
    value.timeLimitMs > 0 &&
    isStringArray(choiceIds) &&
    choiceIds.length === 4 &&
    new Set(choiceIds).size === 4 &&
    isNonEmptyString(value.correctChoiceId) &&
    choiceIds.includes(value.correctChoiceId)
  )
}

function isStopResult(value: unknown): value is StopResult {
  return (
    isRecord(value) &&
    isNonEmptyString(value.stopId) &&
    isStopOutcome(value.outcome) &&
    (value.chosenChoiceId === null || isNonEmptyString(value.chosenChoiceId))
  )
}

function isRunPhase(value: unknown): value is RunPhase {
  return value === 'loading' || value === 'question' || value === 'feedback' || value === 'summary'
}

function isStopOutcome(value: unknown): value is StopOutcome {
  return value === 'correct' || value === 'wrong' || value === 'timeout' || value === 'skipped'
}

function isLifelineKind(value: unknown): value is LifelineKind {
  return value === 'fiftyFifty' || value === 'extraTime' || value === 'skipVideo'
}

function isLevel(value: unknown): value is Difficulty {
  return levels.includes(value as Difficulty)
}

export function isUtcDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  // A date such as 2026-02-30 rolls over to another day and fails the round trip.
  return utcDateOf(Date.UTC(year, month - 1, day)) === value
}

export function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
