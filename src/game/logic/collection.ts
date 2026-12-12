import type { Catalog, CatalogCity, Difficulty } from '../../content/types.ts'
import { dailyStreak } from './daily.ts'
import type { DailyScores } from './dailyChallenge.ts'
import type { GameKind, GameQuestion, GameState } from './game.ts'
import { levels } from './levelRounds.ts'
import { coinBreakdown, earnedCoins, type CoinBreakdown } from './rewards.ts'
import { isLevelUnlocked, starsFor, totalStars, type PlayerProgress, type Stars } from './playerProgress.ts'
import type { StopOutcome } from './run.ts'

/** Variant A: the postcard is the bronze stamp, then the silver and gold stamps. */
export type CollectionPiece = 'postcard' | 'silver' | 'gold'

export const collectionPieces: readonly CollectionPiece[] = ['postcard', 'silver', 'gold']

export const pieceForLevel: Record<Difficulty, CollectionPiece> = { easy: 'postcard', hard: 'silver', expert: 'gold' }

const levelOfPiece: Record<CollectionPiece, Difficulty> = { postcard: 'easy', silver: 'hard', gold: 'expert' }

/** Different questions of the city and level answered correctly; for gold these are both expert questions. */
export const correctPerPiece = 2

export interface PieceProgress {
  /** 0–2, the "x" of "x/2". */
  correct: number
  earned: boolean
}

export interface CityCard {
  cityId: string
  pieces: Record<CollectionPiece, PieceProgress>
  /** A stamp is on the card but the postcard is not earned yet ("čeká na pohlednici"). */
  awaitingPostcard: boolean
  /** The card's sentence may be shown: the player has played the postcard's stop (`postcard.stopId`). */
  sentenceRevealed: boolean
}

/** What the current answer plays for. `progress` is `null` for a flag question, where it could hint at the city. */
export interface Stake {
  piece: CollectionPiece
  progress: PieceProgress | null
}

export type TileState = 'correct' | 'wrong' | 'unplayed'

export interface KnowledgeTile {
  questionId: string
  state: TileState
}

export interface CityKnowledge {
  cityId: string
  /** Questions of the city answered correctly at least once ("Řím 6/10"). */
  correct: number
  total: number
  /** One tile per question in `questionIds` order. */
  tiles: Record<Difficulty, KnowledgeTile[]>
}

export interface TitleTotals {
  postcards: number
  cities: number
  /** Postcards and stamps together ("sbírka 9/60"). */
  pieces: number
  maxPieces: number
  stars: number
  dailyStreak: number
}

export interface CollectionGoal {
  cityId: string
  piece: CollectionPiece
}

export interface EarnedPiece {
  cityId: string
  piece: CollectionPiece
}

export interface GameSummary {
  kind: GameKind
  /** `null` for the daily challenge. */
  level: Difficulty | null
  correct: number
  questionCount: number
  /** `null` for the daily challenge, which adds no stars. */
  stars: Stars | null
  bestStreak: number
  /** In play order. */
  questions: { cityId: string; questionId: string; outcome: StopOutcome }[]
  /** Pieces earned since the game started, in catalog order and piece order. */
  newPieces: EarnedPiece[]
  newlyUnlockedLevel: Difficulty | null
  /** Coins the game earns; `doubled` is `false` here, the save knows whether the player doubled them. */
  coins: CoinBreakdown
  goals: CollectionGoal[]
}

const goalLimit = 3

export function cityCard(progress: PlayerProgress, city: CatalogCity): CityCard {
  const correct = new Set(progress.correctQuestionIds)
  const pieceProgress = (piece: CollectionPiece): PieceProgress => {
    const count = Math.min(city.questionIds[levelOfPiece[piece]].filter((questionId) => correct.has(questionId)).length, correctPerPiece)
    const legacy = piece === 'postcard' && progress.legacyPostcardCityIds.includes(city.id)
    return { correct: count, earned: count === correctPerPiece || legacy }
  }
  const pieces = { postcard: pieceProgress('postcard'), silver: pieceProgress('silver'), gold: pieceProgress('gold') }
  return {
    cityId: city.id,
    pieces,
    awaitingPostcard: !pieces.postcard.earned && (pieces.silver.earned || pieces.gold.earned),
    sentenceRevealed: progress.playedQuestionIds.includes(city.postcard.stopId),
  }
}

/** One card per released city, in catalog order. */
export function collection(progress: PlayerProgress, catalog: Catalog): CityCard[] {
  return catalog.cities.map((city) => cityCard(progress, city))
}

export function stakeFor(progress: PlayerProgress, question: GameQuestion, catalog: Catalog): Stake {
  const piece = pieceForLevel[question.level]
  if (question.hidesCityBeforeAnswer) return { piece, progress: null }
  return { piece, progress: cityCard(progress, catalogCity(catalog, question.cityId)).pieces[piece] }
}

export function knowledgeMap(progress: PlayerProgress, catalog: Catalog): CityKnowledge[] {
  const correct = new Set(progress.correctQuestionIds)
  const played = new Set(progress.playedQuestionIds)
  const tileState = (questionId: string): TileState => (correct.has(questionId) ? 'correct' : played.has(questionId) ? 'wrong' : 'unplayed')
  return catalog.cities.map((city) => {
    const levelTiles = (level: Difficulty) => city.questionIds[level].map((questionId) => ({ questionId, state: tileState(questionId) }))
    const tiles = { easy: levelTiles('easy'), hard: levelTiles('hard'), expert: levelTiles('expert') }
    const all = levels.flatMap((level) => tiles[level])
    return { cityId: city.id, correct: all.filter((tile) => tile.state === 'correct').length, total: all.length, tiles }
  })
}

export function titleTotals(progress: PlayerProgress, dailyScores: DailyScores, catalog: Catalog, todayUtcDate: string): TitleTotals {
  const cards = collection(progress, catalog)
  return {
    postcards: cards.filter((card) => card.pieces.postcard.earned).length,
    cities: cards.length,
    pieces: cards.reduce((sum, card) => sum + collectionPieces.filter((piece) => card.pieces[piece].earned).length, 0),
    maxPieces: cards.length * collectionPieces.length,
    stars: totalStars(progress),
    dailyStreak: dailyStreak(dailyScores, todayUtcDate),
  }
}

/** Pieces one correct answer away (1/2), postcards first, then silver and gold, each in catalog order; at most three. */
export function nearestGoals(progress: PlayerProgress, catalog: Catalog): CollectionGoal[] {
  const cards = collection(progress, catalog)
  return collectionPieces
    .flatMap((piece) =>
      cards
        .filter((card) => !card.pieces[piece].earned && card.pieces[piece].correct === correctPerPiece - 1)
        .map((card) => ({ cityId: card.cityId, piece })),
    )
    .slice(0, goalLimit)
}

/** Every earned piece, in catalog order and piece order. */
export function earnedPieces(progress: PlayerProgress, catalog: Catalog): EarnedPiece[] {
  return collection(progress, catalog).flatMap((card) =>
    collectionPieces.filter((piece) => card.pieces[piece].earned).map((piece) => ({ cityId: card.cityId, piece })),
  )
}

/**
 * `progress` is the progress after `applyGame` with the game. New pieces and the newly unlocked level are compared with
 * `game.progressAtStart`, so they are right however often `applyGame` ran and after a reload in the middle of the game.
 */
export function summarizeGame(progress: PlayerProgress, game: GameState, catalog: Catalog): GameSummary {
  const piecesAtStart = new Set(game.progressAtStart.pieces.map((earned) => `${earned.cityId}:${earned.piece}`))
  const newPieces = earnedPieces(progress, catalog).filter((earned) => !piecesAtStart.has(`${earned.cityId}:${earned.piece}`))
  const stars = game.kind === 'level' ? starsFor(game.correct) : null
  const newlyUnlockedLevel =
    levels.find((level) => isLevelUnlocked(progress, level) && level !== 'easy' && !game.progressAtStart.unlockedLevels.includes(level)) ?? null
  return {
    kind: game.kind,
    level: game.level,
    correct: game.correct,
    questionCount: game.stops.length,
    stars,
    bestStreak: game.bestStreak,
    questions: game.results.map((result, index) => ({
      cityId: game.stops[index].cityId,
      questionId: result.stopId,
      outcome: result.outcome,
    })),
    newPieces,
    newlyUnlockedLevel,
    coins: coinBreakdown(
      earnedCoins({ correct: game.correct, stars: stars ?? 0, newPieceCount: newPieces.length, unlockedLevel: newlyUnlockedLevel !== null }),
    ),
    goals: nearestGoals(progress, catalog),
  }
}

function catalogCity(catalog: Catalog, cityId: string): CatalogCity {
  const city = catalog.cities.find((candidate) => candidate.id === cityId)
  if (city === undefined) throw new Error(`City ${cityId} is not in the catalog.`)
  return city
}
