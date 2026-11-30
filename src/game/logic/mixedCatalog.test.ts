// Shared test data of the mixed format: n cities with 4 easy, 4 hard and 2 expert questions each, and a way to play a game.
import type { Catalog, CatalogCity, Difficulty, Stop } from '../../content/types.ts'
import type { GameState } from './game.ts'
import { currentStop, reduceRun, type StopOutcome } from './run.ts'

const text = { en: 'x', cs: 'x' }

let lastStartMs = 1_000_000

/** A later game start time on each call, as the app's clock gives one game after another. */
export function nextStart(): number {
  lastStartMs += 60_000
  return lastStartMs
}

export const levelQuestionCounts: Record<Difficulty, number> = { easy: 4, hard: 4, expert: 2 }

const levelCodes: Record<Difficulty, string> = { easy: 'E', hard: 'H', expert: 'X' }

export function cityId(index: number): string {
  return `c${String(index).padStart(2, '0')}`
}

export function mixedCity(id: string): CatalogCity {
  const questionIds = (level: Difficulty) =>
    Array.from({ length: levelQuestionCounts[level] }, (_, index) => `${id}${levelCodes[level]}${index + 1}`)
  return {
    id,
    name: { en: id, cs: id },
    coordinates: { lat: 0, lon: 0 },
    postcard: { stopId: `${id}X2`, sceneAsset: `scenes/${id}X2.webp`, sentence: text },
    questionIds: { easy: questionIds('easy'), hard: questionIds('hard'), expert: questionIds('expert') },
  }
}

export function mixedCatalog(cityCount: number, effectiveUtcDate = '2026-12-01'): Catalog {
  const cities = Array.from({ length: cityCount }, (_, index) => mixedCity(cityId(index)))
  return { cities, versions: [{ effectiveUtcDate, orderedCityIds: cities.map((city) => city.id) }] }
}

export function mixedStop(id: string, difficulty: Difficulty, hidesCityBeforeAnswer = false): Stop {
  return {
    id,
    place: text,
    difficulty,
    sceneAsset: `scenes/${id}.webp`,
    sceneAlt: text,
    question: text,
    choices: [
      { id: `${id}-a`, label: text },
      { id: `${id}-b`, label: text },
      { id: `${id}-c`, label: text },
      { id: `${id}-d`, label: text },
    ],
    correctChoiceId: `${id}-b`,
    feedback: text,
    sourceUrls: ['https://example.org/source'],
    photoReferenceUrls: ['https://example.org/photo'],
    verifiedOn: '2026-11-30',
    stability: 'stable',
    ...(hidesCityBeforeAnswer ? { hidesCityBeforeAnswer: true as const } : {}),
  }
}

/** Every stop of the catalog; `flagStopIds` get `hidesCityBeforeAnswer`. */
export function mixedStops(catalog: Catalog, flagStopIds: string[] = []): Stop[] {
  return catalog.cities.flatMap((city) =>
    (['easy', 'hard', 'expert'] as const).flatMap((level) =>
      city.questionIds[level].map((questionId) => mixedStop(questionId, level, flagStopIds.includes(questionId))),
    ),
  )
}

/**
 * Plays the next questions of `game` through the reducer with the given outcomes and moves on after each, so the game
 * reaches the summary after its last question. A skip pauses and completes an ad, so it needs the third question or later.
 */
export function playOutcomes<State extends GameState>(game: State, outcomes: StopOutcome[]): State {
  let state = game
  for (const outcome of outcomes) {
    state = reduceRun(state, { type: 'sceneReady', round: state.round })
    const question = currentStop(state)
    if (outcome === 'skipped') {
      state = reduceRun(state, { type: 'pause', round: state.round, elapsedMs: 0 })
      state = reduceRun(state, { type: 'requestSkip', round: state.round, attemptId: `ad-${state.round}` })
      state = reduceRun(state, { type: 'adResult', result: { attemptId: `ad-${state.round}`, outcome: 'completed' } })
    } else if (outcome === 'timeout') {
      state = reduceRun(state, { type: 'tick', round: state.round, elapsedMs: question.timeLimitMs })
    } else {
      const wrongChoiceId = question.choiceIds.find((choiceId) => choiceId !== question.correctChoiceId) ?? ''
      const choiceId = outcome === 'correct' ? question.correctChoiceId : wrongChoiceId
      state = reduceRun(state, { type: 'choose', round: state.round, choiceId, elapsedMs: 0 })
    }
    if (state.results.length === 0 || state.results[state.results.length - 1].outcome !== outcome) {
      throw new Error(`The question did not end as ${outcome}.`)
    }
    state = reduceRun(state, { type: 'next', round: state.round })
  }
  return state
}
