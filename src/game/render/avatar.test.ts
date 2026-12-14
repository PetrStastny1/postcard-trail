import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { clipFor } from './avatar.ts'

test('each reaction plays its clip of the photographer, rest shows the poster, and only the facepalm slaps', () => {
  assert.deepEqual(clipFor('correct'), { name: 'correct' })
  assert.deepEqual(clipFor('wrong'), { name: 'facepalm', slapAtMs: 700 })
  assert.deepEqual(clipFor('reward'), { name: 'reward' })
  assert.deepEqual(clipFor('lastSeconds'), { name: 'last' })
  assert.deepEqual(clipFor('gameEnd'), { name: 'hat' })
  assert.equal(clipFor('idle'), null)
})

test('every clip is served as WebM and MP4 beside its poster', () => {
  const folder = new URL('../../../public/avatars/fotografka/clips/', import.meta.url)
  for (const reaction of ['correct', 'wrong', 'reward', 'lastSeconds', 'gameEnd'] as const) {
    const clip = clipFor(reaction)
    for (const extension of ['webm', 'mp4']) assert.ok(existsSync(new URL(`${clip?.name}.${extension}`, folder)), `${reaction} ${extension}`)
  }
  assert.ok(existsSync(new URL('poster.webp', folder)))
})
