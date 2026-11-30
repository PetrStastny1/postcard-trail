import type { Catalog, Difficulty } from '../../content/types.ts'
import type { DailyResults } from './daily.ts'
import type { DailyScores } from './dailyChallenge.ts'
import { firstPlayerProgress, type PlayerProgress } from './playerProgress.ts'
import type { Progress } from './progress.ts'

/**
 * The route-era progress in the mixed format (NAVRH-MIX "Uložený postup dnešních hráčů"): earned postcards stay earned
 * (bronze), the sum of the best stars becomes one entry "from the previous version", any completed city unlocks Hard and
 * a city completed with at least 2 ★ unlocks Expert too. Questions answered correctly were not saved, so the map and
 * the stamps start empty. `progress` is the validated output of the storage, sorted as `mergeProgress` leaves it.
 */
export function migrateRouteProgress(progress: Progress, catalog: Catalog): PlayerProgress {
  const stars = Object.values(progress.bestStars)
  const unlockedLevels: Difficulty[] = ['easy']
  if (progress.completedCityIds.length > 0) unlockedLevels.push('hard')
  if (stars.some((cityStars) => cityStars >= 2)) unlockedLevels.push('expert')
  return {
    ...firstPlayerProgress(catalog),
    legacyStars: stars.reduce<number>((sum, cityStars) => sum + cityStars, 0),
    unlockedLevels,
    legacyPostcardCityIds: progress.postcardCityIds,
  }
}

/** Route-era daily results stay as "x/3" scores and keep counting towards the streak. */
export function migrateRouteDailyResults(results: DailyResults): DailyScores {
  const scores: DailyScores = {}
  for (const utcDate of Object.keys(results).sort()) scores[utcDate] = { correct: results[utcDate].correct, questionCount: 3 }
  return scores
}
