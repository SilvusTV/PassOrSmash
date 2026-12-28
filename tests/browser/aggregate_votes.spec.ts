import { test } from '@japa/runner'
import env from '#start/env'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import Playlist from '#models/playlist'
import PlaylistItem from '#models/playlist_item'
import { randomUUID } from 'node:crypto'
import AdminManagement from '#services/admin/management'

const base = 'http://localhost:3333'

if (process.env.EDITORIAL_DB_TESTS === '1') {
  test('aggregate votes update counters without storing voter identities or sending GA4', async ({
    browserContext,
    assert,
  }) => {
    if (env.get('DB_DATABASE') !== 'passorsmash_editorial_test')
      throw new Error('Dedicated test database required.')
    const key = randomUUID().slice(0, 20)
    const admin = await User.create({
      email: `aggregate-${key}@example.com`,
      password: 'test-password',
      discordId: key,
    })
    env.set('EDITORIAL_ADMIN_DISCORD_IDS', key)
    env.set('VITE_GOOGLE_ANALYTICS_ID', 'G-TEST123')
    const playlist = await Playlist.create({
      userId: admin.id,
      title: 'Jeu de test',
      slug: `aggregate-${key}`,
      isPublic: false,
      accent: 'violet',
    })
    const entries = await PlaylistItem.createMany(
      ['Carte alpha', 'Carte bravo'].map((title, position) => ({
        title,
        playlistId: playlist.id,
        position,
        imageUrl: `${base}/favicon.svg`,
      }))
    )
    const page = await browserContext.newPage()
    await page.addInitScript((publicPath) => {
      const browserLocation = Reflect.get(globalThis, 'location') as { pathname: string }
      localStorage.setItem(
        'passorsmash_analytics_consent',
        browserLocation.pathname === publicPath ? 'accepted' : 'refused'
      )
    }, `/p/${playlist.slug}`)
    const metrics: string[] = []
    const payloads: unknown[] = []
    page.on('request', (req) => {
      if (/googletagmanager|google-analytics/.test(req.url())) metrics.push(req.url())
      if (new URL(req.url()).pathname === '/vote/aggregate') payloads.push(req.postDataJSON())
    })
    await page.goto(`${base}/login`)
    await page.getByLabel('Adresse e-mail').fill(admin.email)
    await page.getByLabel('Mot de passe').fill('test-password')
    await page.getByRole('button', { name: 'Se connecter par e-mail' }).click()
    await page.waitForURL(`${base}/`)
    await page.setViewportSize({ width: 1440, height: 1220 })
    await page.goto(`${base}/admin/playlists/${playlist.id}`)
    const tracking = page.getByRole('checkbox', { name: 'Suivi individuel des votes' })
    assert.isTrue(await tracking.isChecked())
    await tracking.uncheck()
    await page.getByLabel('Visibilité', { exact: true }).selectOption('public')
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
    await page.getByText('Action d’administration enregistrée.').waitFor()
    assert.isFalse(await tracking.isChecked())
    if (process.env.POS_TRACKING_SCREENSHOT) {
      await page.evaluate('window.scrollTo(0, 0)')
      await page.screenshot({ path: process.env.POS_TRACKING_SCREENSHOT, animations: 'disabled' })
    }
    await playlist.refresh()
    assert.isTrue(playlist.aggregateVotes)
    assert.isTrue(playlist.isPublic)
    const result = await page.goto(`${base}/p/${playlist.slug}`)
    assert.equal(result?.status(), 200)
    assert.equal(result?.headers()['referrer-policy'], 'no-referrer')
    assert.isFalse((await browserContext.cookies()).some((cookie) => cookie.name === 'pos_visitor'))
    await page.getByRole('button', { name: /validé.*smash/i }).click()
    await page.getByRole('heading', { name: 'Carte bravo', exact: true }).waitFor()
    await page.getByRole('button', { name: /non merci.*pass/i }).click()
    await page.getByRole('heading', { name: 'Le classement.' }).waitFor()
    assert.deepEqual(payloads, [
      { itemId: entries[0].id, choice: 'smash' },
      { itemId: entries[1].id, choice: 'pass' },
    ])
    await Promise.all(entries.map((item) => item.refresh()))
    assert.deepEqual(
      entries.map((i) => [i.smashes, i.passes]),
      [
        [1, 0],
        [0, 1],
      ]
    )
    assert.isEmpty(
      await db.from('votes').whereIn(
        'playlist_item_id',
        entries.map((i) => i.id)
      )
    )
    assert.isEmpty(metrics)
    assert.equal(await page.getByText('TON CHOIX').count(), 0)
    // An outdated frontend cannot fall back to the individually tracked endpoint.
    const csrf =
      (await browserContext.cookies()).find((cookie) => cookie.name === 'XSRF-TOKEN')?.value || ''
    const rejected = await page.evaluate(
      async ({ itemId, sessionId, csrf }) => {
        const res = await fetch('/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(csrf) },
          body: JSON.stringify({ itemId, choice: 'smash', sessionId }),
        })
        return res.status
      },
      { itemId: entries[0].id, sessionId: randomUUID(), csrf }
    )
    assert.equal(rejected, 404)
    // Re-enabling tracking does not erase the existing counters.
    const service = new AdminManagement()
    const { revision, items } = await service.playlist(admin, playlist.id)
    await service.updatePlaylist(admin, playlist.id, {
      expected_revision: revision,
      aggregate_votes: false,
      title: playlist.title,
      description: '',
      visibility: 'public',
      accent: 'violet',
      items: items.map(({ id, title, description, image_url }) => ({
        id,
        title,
        description,
        image_url,
      })),
    })
    await playlist.refresh()
    assert.isFalse(playlist.aggregateVotes)
    await entries[0].refresh()
    assert.equal(entries[0].smashes, 1)
  })
}
