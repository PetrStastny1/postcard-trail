import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { avatarCharacters, clipFor } from './avatar.ts'

test('each reaction plays its clip, rest shows the poster, and only the facepalm slaps', () => {
  assert.deepEqual(clipFor('correct'), { name: 'correct' })
  assert.deepEqual(clipFor('wrong'), { name: 'facepalm', slapAtMs: 700 })
  assert.deepEqual(clipFor('reward'), { name: 'reward' })
  assert.deepEqual(clipFor('lastSeconds'), { name: 'last' })
  assert.deepEqual(clipFor('gameEnd'), { name: 'hat' })
  assert.equal(clipFor('idle'), null)
})

test('the photographer and seven more travellers can be chosen, the photographer first as the default', () => {
  assert.deepEqual(avatarCharacters, ['fotografka', 'pilotka', 'batuzkar', 'profesor', 'dama-satek', 'cestovatel', 'strib-dama', 'trpaslik'])
})

for (const character of avatarCharacters) {
  test(`every clip of ${character} is served as WebM and MP4 beside the poster`, () => {
    const folder = new URL(`../../../public/avatars/${character}/clips/`, import.meta.url)
    for (const reaction of ['correct', 'wrong', 'reward', 'lastSeconds', 'gameEnd'] as const) {
      const clip = clipFor(reaction)
      for (const extension of ['webm', 'mp4']) assert.ok(existsSync(new URL(`${clip?.name}.${extension}`, folder)), `${reaction} ${extension}`)
    }
    assert.ok(existsSync(new URL('poster.webp', folder)))
  })
}
