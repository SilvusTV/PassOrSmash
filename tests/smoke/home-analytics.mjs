// Run against a local disposable database containing Chiens-adorables with two cards.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.POS_TEST_ORIGIN || 'http://localhost:3333'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  for (const [width, accepted] of [
    [320, true],
    [1440, true],
    [390, false],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    // Reuse a round ID on replay to exercise PostgreSQL's conflict handling.
    await context.addInitScript(() => {
      const fixed = crypto.randomUUID()
      crypto.randomUUID = () => fixed
    })
    const page = await context.newPage()
    const events = []
    let loads = 0
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.hostname === 'www.googletagmanager.com') {
        loads++
        await route.fulfill({
          contentType: 'application/javascript',
          body: `
            const collect = command => {
              if (command[0] === 'event') fetch('/mock-collect', {
                method: 'POST', body: JSON.stringify([command[1], command[2]])
              })
            }
            dataLayer.forEach(collect)
            const push = dataLayer.push.bind(dataLayer)
            dataLayer.push = command => { collect(command); return push(command) }
          `,
        })
      } else if (url.origin === base && url.pathname === '/mock-collect') {
        events.push(route.request().postDataJSON())
        await route.fulfill({ status: 204 })
      } else if (url.hostname === 'localhost') await route.continue()
      else await route.abort()
    })
    const campaign =
      '?utm_source=youtube&utm_medium=social&utm_campaign=steam_awards_2026&utm_content=short_1'
    await page.goto(base + '/' + campaign + '&test=private&gclid=discard&email=hugo%40example.com')
    await page.getByRole('button', { name: 'Accepter' }).waitFor()
    assert.equal(loads, 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByRole('button', { name: accepted ? 'Accepter' : 'Refuser' }).click()
    await page.getByRole('link', { name: 'Choisir une playlist' }).click()
    await page.waitForURL('**/explore')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const featured = page.getByRole('link', { name: /Chiens adorables/ })
    assert.equal(await featured.count(), 1)
    await featured.click()
    const pass = page.locator('.vote-pass')
    await pass.waitFor()
    await page.getByRole('button', { name: 'Partager' }).click()
    await page.getByText('Lien copié').waitFor()
    await page.route('**/vote', (route) => route.abort())
    await Promise.all([
      page.waitForEvent('requestfailed', (r) => r.url() === base + '/vote'),
      pass.click(),
    ])
    await page.unroute('**/vote')
    await pass.evaluate((button) => {
      button.click()
      button.click()
    })
    await page.locator('.item-count').filter({ hasText: '02 / 02' }).waitFor()
    await page.locator('.vote-smash').click()
    await page.getByRole('heading', { name: 'Le classement.' }).waitFor()
    await page.getByRole('button', { name: 'Rejouer' }).click()
    await pass.click()
    await page.locator('.item-count').filter({ hasText: '02 / 02' }).waitFor()
    const names = events.map(([name]) => name)
    assert.deepEqual(
      names,
      accepted
        ? [
            'page_view',
            'home_play_click',
            'page_view',
            'play_cta_click',
            'page_view',
            'playlist_start',
            'playlist_link_copy',
            'playlist_first_vote',
            'playlist_vote',
            'playlist_vote',
            'playlist_complete',
            'playlist_start',
          ]
        : []
    )
    assert.deepEqual(
      events.filter(([name]) => name === 'playlist_vote').map(([, params]) => params.position),
      accepted ? [1, 2] : []
    )
    const raw = JSON.stringify(events)
    assert.ok(!raw.includes('test=private'))
    assert.ok(!raw.includes('gclid'))
    assert.ok(!raw.includes('example.com'))
    assert.ok(!raw.includes('sessionId'))
    assert.ok(!raw.includes('visitor_id'))
    if (accepted) {
      const views = events.filter(([name]) => name === 'page_view').map(([, params]) => params)
      assert.equal(views[0].page_location, base + '/' + campaign)
      assert.equal(views[1].page_referrer, base + '/')
      assert.equal(views[2].page_location, base + '/p/playlist')
      assert.equal(events.filter(([name]) => name === 'playlist_first_vote').length, 1)
      const click = events.find(([name]) => name === 'home_play_click')[1]
      assert.deepEqual(click, { origin: 'home', destination: 'explore' })
      assert.equal(events.find(([name]) => name === 'playlist_start')[1].origin, 'explore')
    }
    assert.equal(loads, accepted ? 1 : 0)
    if (accepted) {
      await page.getByRole('button', { name: 'Gérer les cookies' }).click()
      await page.getByRole('button', { name: 'Refuser' }).click()
      await page.waitForLoadState('load')
      await page.getByRole('heading', { name: 'Chiens adorables', exact: true }).first().waitFor()
      assert.equal(
        await page.evaluate(() => localStorage.getItem('passorsmash_analytics_consent')),
        'refused'
      )
      assert.equal(events.length, names.length)
      assert.equal(loads, 1)
    }
    await context.close()
    console.log(width, accepted ? 'accordé' : 'refusé', 'OK')
  }

  const context = await browser.newContext({ viewport: { width: 390, height: 900 } })
  const page = await context.newPage()
  const direct = []
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === 'www.googletagmanager.com')
      await route.fulfill({ contentType: 'application/javascript', body: '/* mock */' })
    else if (url.origin === base) await route.continue()
    else await route.abort()
  })
  await page.goto(
    base + '/p/Chiens-adorables?utm_source=tiktok&utm_medium=social&utm_campaign=test'
  )
  assert.equal(
    await page.locator('link[rel=canonical]').getAttribute('href'),
    'https://passorsmash.fr/p/Chiens-adorables'
  )
  await page.getByRole('button', { name: 'Accepter' }).click()
  await page.waitForFunction(() => window.dataLayer?.length >= 7)
  const collect = () =>
    page.evaluate(() =>
      window.dataLayer.map((args) => Array.from(args)).filter(([command]) => command === 'event')
    )
  direct.push(...(await collect()))
  assert.deepEqual(
    direct.map(([, event]) => event),
    ['page_view', 'playlist_start']
  )
  assert.equal(direct[1][2].origin, 'playlist_entry')
  assert.match(direct[0][2].page_location, /utm_source=tiktok/)
  const play = async () => {
    await page.locator('.vote-pass').click()
    await page.locator('.item-count').filter({ hasText: '02 / 02' }).waitFor()
    await page.locator('.vote-smash').click()
    await page.getByRole('heading', { name: 'Le classement.' }).waitFor()
  }
  await play()
  await page.getByRole('button', { name: 'Rejouer' }).click()
  await play()
  const directEvents = (await collect()).map(([, name]) => name)
  assert.equal(directEvents.filter((name) => name === 'page_view').length, 1)
  assert.equal(directEvents.filter((name) => name === 'playlist_start').length, 2)
  assert.equal(directEvents.filter((name) => name === 'playlist_first_vote').length, 2)
  assert.equal(directEvents.filter((name) => name === 'playlist_complete').length, 2)
  await context.close()
  console.log('Entrée directe, UTM, rejeu complet : OK')
} finally {
  await browser.close()
}
