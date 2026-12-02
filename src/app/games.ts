import type { Stop } from '../content/types.ts'
import type { GameState } from '../game/logic/game.ts'
import type { PlayerProgress } from '../game/logic/playerProgress.ts'
import type { PlayerSave } from '../game/storage/playerSave.ts'

/**
 * A game saved in its summary phase is already finished; its completion was cut off before the rewards were stored,
 * in another tab. The app takes it over and completes it without "Continue", a summary or `game_started` (decision in
 * LOG.md, carried over to the new format). Completion is idempotent, so nothing is counted twice. Returns whether a
 * game was completed.
 */
export function completeFinishedGame(storage: PlayerSave): boolean {
  if (storage.loadActiveGame()?.phase !== 'summary') return false
  const game = storage.resumeGame()
  if (game === null) return false
  storage.completeGame(game)
  return true
}

/**
 * A saved game points at stops and choices by ID. A game saved by another build or edited by hand may name IDs the
 * loaded routes do not have; the game screen could not draw it, so it is never continued.
 */
export function gameMatchesStops(game: GameState, stops: ReadonlyMap<string, Stop>): boolean {
  const questionsMatch = game.stops.every((question) => {
    const stop = stops.get(question.stopId)
    if (!stop || stop.correctChoiceId !== question.correctChoiceId) return false
    const choiceIds = new Set(stop.choices.map((choice) => choice.id))
    return question.choiceIds.length === choiceIds.size && question.choiceIds.every((choiceId) => choiceIds.has(choiceId))
  })
  return questionsMatch && game.results.every((result, index) => result.chosenChoiceId === null || game.stops[index].choiceIds.includes(result.chosenChoiceId))
}

/**
 * The start time of a new game: now, but never earlier than 1 ms after the last stored game started, since the last
 * played city and level are ordered by it (API.md) and the device clock may go back.
 */
export function nextGameStart(progress: PlayerProgress, nowMs: number): number {
  const lastStart = Math.max(progress.lastPlayedLevel?.gameStartedAtMs ?? -1, progress.lastPlayedCity?.gameStartedAtMs ?? -1)
  return Math.max(Math.floor(nowMs), lastStart + 1)
}
