import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  analyticsLocation,
  analyticsPlaylistDimensions,
  analyticsPlaylistPath,
  referrerOrigin,
} from '../../inertia/lib/analytics_location.ts'

test('allows only short unambiguous campaign slugs on a clean page', () => {
  assert.equal(
    analyticsLocation(
      'https://passorsmash.fr',
      '/p/Chiens-adorables',
      '?utm_source=youtube&utm_medium=social&utm_campaign=steam_awards_2026&utm_content=short-1&email=someone%40example.org&gclid=123&utm_term=ignore'
    ),
    'https://passorsmash.fr/p/Chiens-adorables?utm_source=youtube&utm_medium=social&utm_campaign=steam_awards_2026&utm_content=short-1'
  )
})

test('ignores repeated, unsafe or excessively long campaign values', () => {
  assert.equal(
    analyticsLocation(
      'https://passorsmash.fr',
      '/explore',
      '?utm_source=yt&utm_source=x&utm_medium=%3Cimg%3E&utm_campaign=private%40example.org&utm_content=' +
        'a'.repeat(65)
    ),
    'https://passorsmash.fr/explore'
  )
})

test('strips paths, queries and credentials from the external referrer', () => {
  assert.equal(
    referrerOrigin('https://person:password@example.org/private?q=private#secret'),
    'https://example.org'
  )
  assert.equal(referrerOrigin('file:///home/test'), '')
  assert.equal(referrerOrigin('invalid'), '')
})

test('measures playlist behavior by stable public ID, never by title or slug', () => {
  assert.equal(analyticsPlaylistPath, '/p/playlist')
  assert.deepEqual(analyticsPlaylistDimensions(248), { playlist_id: '248' })
})
