import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { exploreSpotlights } from '#services/explore_spotlights'
import { spotlightSchema } from '#services/admin/contracts'

test('Explorer selects three playable featured public playlists by creation date then ID', ({
  assert,
}) => {
  const playlists = [0, 3, 1, 3, 5, 6].map((day, id) => ({
    id,
    isFeatured: id !== 5,
    createdAt: DateTime.utc(2026, 12, day + 1),
  }))
  const cards = playlists.map(({ id }) => ({ id, itemCount: id === 4 ? 0 : 1 }))
  assert.deepEqual(exploreSpotlights(playlists, cards), [3, 1, 2])
})

test('the admin selection accepts only a boolean', ({ assert }) => {
  for (const featured of [true, false])
    assert.isTrue(spotlightSchema.safeParse({ featured }).success)
  for (const featured of [0, 'true', null])
    assert.isFalse(spotlightSchema.safeParse({ featured }).success)
})
