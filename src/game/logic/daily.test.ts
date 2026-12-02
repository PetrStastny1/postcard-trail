import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog, CatalogCity } from '../../content/types.ts'
import { catalogVersionFor, dailyStreak, fnv1a32, utcDateOf } from './daily.ts'

const text = { en: 'x', cs: 'x' }

function city(id: string): CatalogCity {
  return {
    id,
    name: text,
    coordinates: { lat: 0, lon: 0 },
    postcard: { stopId: `${id}-01`, sceneAsset: `scenes/${id}-01.webp`, sentence: text },
    questionIds: { easy: [], hard: [], expert: [] },
  }
}

function cityIds(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `city${index + 1}`)
}

function catalogOf(versions: { effectiveUtcDate: string; orderedCityIds: string[] }[]): Catalog {
  return { cities: versions[versions.length - 1].orderedCityIds.map(city), versions }
}

/** Results by date as the route era and the mixed format both store them; only the dates count for the streak. */
function resultsOn(utcDates: string[]): Record<string, unknown> {
  return Object.fromEntries(utcDates.map((utcDate) => [utcDate, { correct: 2, questionCount: 5 }]))
}

test('fnv1a32 matches the published FNV-1a 32-bit vectors as an unsigned number', () => {
  assert.equal(fnv1a32(''), 2_166_136_261)
  assert.equal(fnv1a32('a'), 3_826_002_220)
  assert.equal(fnv1a32('foobar'), 3_214_735_720)
  assert.equal(fnv1a32('2026-12-01:paris:PAR01'), 881_135_748)
})

test('fnv1a32 hashes UTF-8 bytes, not UTF-16 code units', () => {
  assert.equal(fnv1a32('é'), 513_665_217)
  assert.equal(fnv1a32('2026-12-01:zurich:ZÜR01'), 3_626_356_452)
})

test('the last millisecond of a UTC day and the first of the next are two dates', () => {
  assert.equal(utcDateOf(Date.UTC(2026, 11, 31, 23, 59, 59, 999)), '2026-12-31')
  assert.equal(utcDateOf(Date.UTC(2027, 0, 1, 0, 0, 0, 0)), '2027-01-01')
})

test('the UTC date does not depend on the local time zone', () => {
  const originalTimeZone = process.env.TZ
  const instants = [Date.UTC(2026, 11, 31, 23, 59, 59, 999), Date.UTC(2027, 0, 1, 0, 0, 0, 0)]
  try {
    process.env.TZ = 'Pacific/Kiritimati'
    const ahead = instants.map(utcDateOf)
    process.env.TZ = 'Pacific/Pago_Pago'
    const behind = instants.map(utcDateOf)
    assert.deepEqual(ahead, ['2026-12-31', '2027-01-01'])
    assert.deepEqual(behind, ahead)
  } finally {
    if (originalTimeZone === undefined) delete process.env.TZ
    else process.env.TZ = originalTimeZone
  }
})

test('the version effective on a date is the last one not after it, and none exists before the first', () => {
  const catalog = catalogOf([
    { effectiveUtcDate: '2026-12-01', orderedCityIds: cityIds(20) },
    { effectiveUtcDate: '2027-06-01', orderedCityIds: cityIds(30) },
  ])
  assert.equal(catalogVersionFor(catalog, '2026-11-30'), null)
  assert.equal(catalogVersionFor(catalog, '2026-12-01')?.effectiveUtcDate, '2026-12-01')
  assert.equal(catalogVersionFor(catalog, '2027-05-31')?.effectiveUtcDate, '2026-12-01')
  assert.equal(catalogVersionFor(catalog, '2027-06-01')?.effectiveUtcDate, '2027-06-01')
  assert.equal(catalogVersionFor(catalog, '2030-01-01')?.effectiveUtcDate, '2027-06-01')
})

test('the day streak counts consecutive days ending today or yesterday', () => {
  assert.equal(dailyStreak(resultsOn(['2027-01-10', '2027-01-09', '2027-01-08']), '2027-01-10'), 3)
  assert.equal(dailyStreak(resultsOn(['2027-01-09', '2027-01-08']), '2027-01-10'), 2)
  assert.equal(dailyStreak(resultsOn(['2027-01-07']), '2027-01-10'), 0)
  assert.equal(dailyStreak(resultsOn(['2027-01-10', '2027-01-08']), '2027-01-10'), 1)
  assert.equal(dailyStreak({}, '2027-01-10'), 0)
})

test('the day streak does not depend on the order results were saved in', () => {
  const dates = ['2027-01-08', '2027-01-09', '2027-01-10']
  assert.equal(dailyStreak(resultsOn([...dates].reverse()), '2027-01-10'), dailyStreak(resultsOn(dates), '2027-01-10'))
  assert.equal(dailyStreak(resultsOn([...dates].reverse()), '2027-01-10'), 3)
})

test('the day streak crosses month, year and leap-day boundaries', () => {
  assert.equal(dailyStreak(resultsOn(['2026-12-30', '2026-12-31', '2027-01-01']), '2027-01-01'), 3)
  assert.equal(dailyStreak(resultsOn(['2027-02-27', '2027-02-28', '2027-03-01']), '2027-03-02'), 3)
  assert.equal(dailyStreak(resultsOn(['2028-02-28', '2028-02-29', '2028-03-01']), '2028-03-01'), 3)
  assert.equal(dailyStreak(resultsOn(['2028-02-28', '2028-03-01']), '2028-03-01'), 1)
})

test('the daily module uses no DOM, clock, randomness or storage', () => {
  const source = readFileSync(new URL('./daily.ts', import.meta.url), 'utf8')
  for (const forbidden of ['document', 'window', 'Date.now', 'Math.random', 'localStorage', 'sessionStorage', 'indexedDB']) {
    assert.ok(!source.includes(forbidden), `daily.ts must not use ${forbidden}`)
  }
  const dateUses = [...source.matchAll(/(new\s+)?\bDate\b(\.\w+)?\s*\(([^)]*)\)/g)]
  assert.ok(dateUses.length > 0)
  for (const [use, newKeyword, member, argument] of dateUses) {
    const allowed = (newKeyword !== undefined && member === undefined && argument.trim() !== '') || member === '.UTC'
    assert.ok(allowed, `daily.ts must only construct Date from a given time or use Date.UTC, found ${use}`)
  }
  assert.equal([...source.matchAll(/\bDate\b/g)].length, dateUses.length, 'every Date use is a checked call')
})
