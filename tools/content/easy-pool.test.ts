import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, test } from 'node:test'
import type { Catalog, Route } from '../../src/content/types.ts'
import { firstGameOpenerIds, gameQuestionCount } from '../../src/game/logic/levelRounds.ts'

const repoRoot = path.resolve(import.meta.dirname, '../..')
const catalog = JSON.parse(readFileSync(path.join(repoRoot, 'src/content/catalog.json'), 'utf8')) as Catalog
const routesDir = path.join(repoRoot, 'src/content/routes')
const stops = readdirSync(routesDir).flatMap((file) => (JSON.parse(readFileSync(path.join(routesDir, file), 'utf8')) as Route).stops)
const stopById = new Map(stops.map((stop) => [stop.id, stop]))
const easyIds = catalog.cities.flatMap((city) => city.questionIds.easy)

/**
 * Easy questions that asked for an obscure canal, street, square, university, tram route or a lesser building among
 * look-alikes. They were moved to Hard on 17. 12. 2026 so that Easy holds only world-famous landmarks.
 */
const retieredToHard = [
  'AMS02', 'AMS04', 'ATH02', 'BER04', 'BRU04', 'B02', 'CPH04', 'DUB02', 'HEL04', 'LIS03', 'LIS04',
  'MAD02', 'OSL01', 'PAR04', 'P04', 'REY04', 'ROM02', 'ROM03', 'STO01', 'VIE03', 'WAW02', 'WAW04',
]

describe('the Easy pool', () => {
  test('every city has 4 Easy questions, enough for every game of an Easy round', () => {
    for (const city of catalog.cities) assert.equal(city.questionIds.easy.length, 4, city.id)
    assert.equal(easyIds.length, catalog.cities.length * 4)
    assert.ok(catalog.cities.length >= gameQuestionCount)
    for (const id of easyIds) assert.equal(stopById.get(id)?.difficulty, 'easy', id)
  })

  test('the re-tiered questions are Hard and no longer in the Easy pool', () => {
    for (const id of retieredToHard) {
      assert.equal(stopById.get(id)?.difficulty, 'hard', id)
      assert.ok(!easyIds.includes(id), id)
    }
  })

  test('DUB01 offers clearly different Dublin landmarks, not four universities', () => {
    const labels = stopById.get('DUB01')!.choices.map((choice) => choice.label.en)
    assert.ok(!labels.some((label) => /universit/i.test(label)), labels.join(', '))
  })
})

describe('the first-game opener', () => {
  test('is three Easy questions of three different cities that show their city', () => {
    assert.deepEqual(firstGameOpenerIds, ['PAR01', 'LON01', 'ROM01'])
    const cityIds = firstGameOpenerIds.map((id) => catalog.cities.find((city) => city.questionIds.easy.includes(id))?.id)
    assert.deepEqual(cityIds, ['paris', 'london', 'rome'])
    for (const id of firstGameOpenerIds) assert.equal(stopById.get(id)?.hidesCityBeforeAnswer, undefined, id)
  })

  test('asks for the Eiffel Tower, Big Ben and the Colosseum', () => {
    const answers = firstGameOpenerIds.map((id) => {
      const stop = stopById.get(id)!
      return stop.choices.find((choice) => choice.id === stop.correctChoiceId)!.label.en
    })
    assert.deepEqual(answers, ['Eiffel Tower', 'Big Ben', 'Colosseum'])
  })
})
