import { test } from '@japa/runner'
import env from '#start/env'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import Playlist from '#models/playlist'
import PlaylistItem from '#models/playlist_item'
import { readSeo } from '#services/site_seo'
import { randomUUID } from 'node:crypto'

const base = 'http://localhost:3333'
const save = 'Enregistrer le référencement'

if (process.env.EDITORIAL_DB_TESTS === '1') {
  test.group('Editable site SEO', (group) => {
    let admin: User
    let member: User
    let playable: Playlist
    let related: Playlist
    let privatePlaylist: Playlist
    let empty: Playlist

    group.each.setup(async () => {
      if (env.get('DB_DATABASE') !== 'passorsmash_editorial_test') {
        throw new Error('Dedicated test database required.')
      }
      await db.from('site_seo').delete()
      const key = randomUUID().slice(0, 10)
      admin = await User.create({
        email: `seo-admin-${key}@example.com`,
        password: 'test-password',
        discordId: `seo-admin-${key}`,
      })
      member = await User.create({
        email: `seo-member-${key}@example.com`,
        password: 'test-password',
      })
      env.set('EDITORIAL_ADMIN_DISCORD_IDS', admin.discordId!)
      const create = async (label: string, isPublic: boolean, withItems: boolean) => {
        const playlist = await Playlist.create({
          title: `Sélection ${label}`,
          slug: `seo-${label}:${key}`,
          userId: member.id,
          isPublic,
          accent: 'lime',
        })
        if (withItems) {
          await PlaylistItem.create({
            title: 'Carte test',
            imageUrl: `${base}/favicon.svg`,
            playlistId: playlist.id,
            position: 0,
          })
        }
        return playlist
      }
      playable = await create('principale', true, true)
      related = await create('liée', true, true)
      privatePlaylist = await create('privée', false, true)
      empty = await create('vide', true, false)
    })

    test('an administrator changes the guide, main pages and playlist metadata', async ({
      browserContext,
      assert,
    }) => {
      await browserContext.loginAs(admin)
      const page = await browserContext.newPage()
      await page.addInitScript(() =>
        localStorage.setItem('passorsmash_analytics_consent', 'refused')
      )
      const adminPage = await page.goto(`${base}/admin/seo`)
      assert.equal(adminPage?.status(), 200)
      assert.equal(page.url(), `${base}/admin/seo`)
      await page
        .getByLabel('Titre SEO', { exact: true })
        .fill('Smash or Pass : mes choix à la carte')
      await page.getByLabel('Titre visible du guide').fill('Joue à Smash or Pass')
      await page
        .getByLabel('Introduction visible')
        .fill('Un titre et des cartes choisis dans le panneau.')
      await page
        .getByLabel('Description SEO')
        .fill('Une description Google modifiable depuis le panneau.')
      await page
        .getByLabel('Image de partage (URL HTTPS)')
        .fill('https://passorsmash.fr/social-preview.png')
      await page.getByLabel('Playlist proposée 1').selectOption(String(playable.id))
      await page.getByLabel('Destination du bouton de jeu').selectOption(String(related.id))
      await page.getByLabel('Texte du bouton de jeu').fill('Tester la sélection liée')
      await page.getByRole('button', { name: save }).click()
      await page.getByText('Référencement enregistré.').waitFor()
      const savedGuide = await readSeo('guide')
      assert.equal(savedGuide.title, 'Smash or Pass : mes choix à la carte')
      const screenshots = process.env.POS_SEO_SCREENSHOTS
      if (screenshots) {
        await page.setViewportSize({ width: 1440, height: 1100 })
        await page.screenshot({
          path: `${screenshots}/administration-referencement-1440.png`,
          fullPage: true,
        })
      }
      await page.goto(`${base}/jeu-smash-or-pass?utm_source=local`)
      await page.getByRole('heading', { name: 'Joue à Smash or Pass' }).waitFor()
      assert.include(await page.title(), 'mes choix à la carte')
      assert.equal(
        await page.locator('link[rel=canonical]').getAttribute('href'),
        'https://passorsmash.fr/jeu-smash-or-pass'
      )
      assert.equal(
        await page.locator('meta[name=description]').getAttribute('content'),
        'Une description Google modifiable depuis le panneau.'
      )
      assert.equal(
        await page.getByRole('link', { name: /Tester la sélection liée/ }).getAttribute('href'),
        `/p/${encodeURIComponent(related.slug)}`
      )
      const recommended = page.getByRole('link', { name: playable.title, exact: true })
      await recommended.waitFor()
      if (screenshots) {
        for (const width of [320, 1440]) {
          await page.setViewportSize({ width, height: 1000 })
          assert.isTrue(
            await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
          )
          await page.screenshot({ path: `${screenshots}/jeu-smash-or-pass-admin-${width}.png` })
        }
      }
      assert.equal(
        await recommended.getAttribute('href'),
        `/p/${encodeURIComponent(playable.slug)}`
      )
      await page.goto(`${base}/admin/seo?cible=playlist%3A${playable.id}`)
      await page
        .getByLabel('Titre SEO', { exact: true })
        .fill('Titre SEO personnalisé de la playlist')
      await page
        .getByLabel('Introduction visible sous le jeu')
        .fill('Contexte éditorial choisi depuis le panneau.')
      await page.getByLabel('Playlist proposée 1').selectOption(String(related.id))
      await page.getByRole('button', { name: save }).click()
      await page.getByText('Référencement enregistré.').waitFor()
      await page.goto(`${base}/p/${encodeURIComponent(playable.slug)}`)
      assert.include(await page.title(), 'Titre SEO personnalisé de la playlist')
      await page.getByText('Contexte éditorial choisi depuis le panneau.').waitFor()
      await page
        .getByRole('navigation', { name: 'Autres jeux Smash or Pass' })
        .getByRole('link', { name: related.title })
        .waitFor()
      await page.goto(`${base}/admin/seo?cible=explore`)
      await page.getByLabel('Playlist à la une du catalogue').selectOption(String(playable.id))
      await page.getByRole('button', { name: save }).click()
      await page.getByText('Référencement enregistré.').waitFor()
      await page.goto(`${base}/explore`)
      await page.getByRole('link', { name: /À la une.*Sélection principale/ }).waitFor()
      await page.goto(`${base}/admin/seo?cible=home`)
      await page.getByLabel('Texte du bouton de jeu').fill('Commencer un jeu')
      await page.getByRole('button', { name: save }).click()
      await page.getByText('Référencement enregistré.').waitFor()
      await page.goto(base)
      await page.getByRole('link', { name: 'Commencer un jeu' }).waitFor()
    })

    test('anonymous or non-admin requests cannot modify SEO; invalid suggestions are rejected and stale ones vanish', async ({
      browser,
      browserContext,
      assert,
    }) => {
      const guest = await browser.newContext()
      try {
        const page = await guest.visit(`${base}/admin/seo`)
        assert.include(page.url(), '/login')
      } finally {
        await guest.close()
      }
      const ordinary = await browser.newContext()
      try {
        await ordinary.loginAs(member)
        await ordinary.visit(base)
        const ordinaryCookies = await ordinary.cookies(base)
        const token = ordinaryCookies.find(({ name }) => name === 'XSRF-TOKEN')!
        const denied = await ordinary.request.post(`${base}/admin/seo`, {
          data: { target: 'guide', content: { title: 'Interdit' } },
          headers: { 'X-XSRF-TOKEN': decodeURIComponent(token.value) },
          maxRedirects: 0,
        })
        assert.equal(denied.status(), 403)
        assert.deepEqual(await readSeo('guide'), {})
      } finally {
        await ordinary.close()
      }

      await browserContext.loginAs(admin)
      const page = await browserContext.visit(`${base}/admin/seo`)
      const option = page.getByLabel('Playlist proposée 1').getByRole('option')
      const labels = await option.allTextContents()
      assert.isFalse(labels.some((label) => label.includes(privatePlaylist.title)))
      assert.isFalse(labels.some((label) => label.includes(empty.title)))
      const adminCookies = await browserContext.cookies(base)
      const token = adminCookies.find(({ name }) => name === 'XSRF-TOKEN')!
      await browserContext.request.post(`${base}/admin/seo`, {
        data: { target: 'guide', content: { relatedIds: [privatePlaylist.id, empty.id] } },
        headers: { 'X-XSRF-TOKEN': decodeURIComponent(token.value) },
        maxRedirects: 0,
      })
      assert.deepEqual(await readSeo('guide'), {})
      await page.getByLabel('Playlist proposée 1').selectOption(String(playable.id))
      await page.getByRole('button', { name: save }).click()
      await page.getByText('Référencement enregistré.').waitFor()
      await page.goto(`${base}/jeu-smash-or-pass`)
      await page.getByRole('link', { name: playable.title, exact: true }).waitFor()
      playable.isPublic = false
      await playable.save()
      await page.reload()
      assert.equal(await page.getByRole('link', { name: playable.title, exact: true }).count(), 0)
      const sitemapResponse = await fetch(`${base}/sitemap.xml`)
      const sitemap = await sitemapResponse.text()
      for (const omitted of [playable, empty, privatePlaylist]) {
        assert.notInclude(sitemap, encodeURIComponent(omitted.slug))
      }
    })
  })
}
