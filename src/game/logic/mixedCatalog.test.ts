// Shared test catalog of the mixed format: n cities with 4 easy, 4 hard and 2 expert questions each.
import type { Catalog, CatalogCity, Difficulty, Stop } from '../../content/types.ts'

const text = { en: 'x', cs: 'x' }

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
