// Run against a local disposable database containing Chiens-adorables with two cards.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = 'http://localhost:3333'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  for (const [width, accepted] of [
    [390, true],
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
    await page.goto(base + '/?test=private')
    await page.getByRole('button', { name: 'Accepter' }).waitFor()
    assert.equal(loads, 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByRole('button', { name: accepted ? 'Accepter' : 'Refuser' }).click()
    await page.getByRole('link', { name: 'Choisir une playlist' }).click()
    await page.waitForURL('**/explore')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const featured = page.getByRole('link', { name: /Jouer à Chiens adorables/ })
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
            'page_view',
            'playlist_start',
            'playlist_link_copy',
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
    assert.ok(!JSON.stringify(events).includes('?test=private'))
    if (accepted) {
      const click = events.find(([name]) => name === 'home_play_click')[1]
      assert.deepEqual(click, { origin: 'home', destination: 'explore' })
      assert.equal(events.find(([name]) => name === 'playlist_start')[1].origin, 'explore')
    }
    assert.equal(loads, accepted ? 1 : 0)
    await context.close()
    console.log(width, accepted ? 'accordé' : 'refusé', 'OK')
  }
} finally {
  await browser.close()
}
