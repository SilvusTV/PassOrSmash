import type { HttpContext } from '@adonisjs/core/http'
import { exploreSpotlights } from '#services/explore_spotlights'
import type Playlist from '#models/playlist'
import PlaylistItem from '#models/playlist_item'
import { appUrl } from '#config/app'
import { playlistsWithActivity } from '#services/playlist_activity'
import { playablePlaylistLinks, playablePublicPlaylists } from '#services/public_playlists'
import { pageSeo } from '#services/site_seo'

async function playlistCards(playlists: Playlist[]) {
  return Promise.all(
    playlists.map(async (playlist) => {
      const cover = await PlaylistItem.query()
        .where('playlistId', playlist.id)
        .orderBy('position')
        .first()
      const count = await PlaylistItem.query().where('playlistId', playlist.id).count('* as total')
      return {
        id: playlist.id,
        slug: playlist.slug,
        title: playlist.title,
        description: playlist.description || undefined,
        plays: Number(playlist.$extras.participation_count || 0),
        accent: playlist.accent,
        cover: cover?.imageUrl,
        itemCount: Number(count[0].$extras.total),
      }
    })
  )
}

export default class HomeController {
  async index({ inertia }: HttpContext) {
    const playlists = await playablePublicPlaylists(playlistsWithActivity())
      .orderBy('createdAt', 'desc')
      .limit(6)
    return inertia.render('home', {
      featured: await playlistCards(playlists),
      settings: await pageSeo('home'),
    })
  }

  async explore({ inertia }: HttpContext) {
    const playlists = await playablePublicPlaylists(playlistsWithActivity())
      .orderBy('participation_count', 'desc')
      .orderBy('id', 'desc')
    const cards = await playlistCards(playlists)
    const { primaryId, ...settings } = await pageSeo('explore')
    return inertia.render('explore', {
      playlists: cards,
      spotlightIds: exploreSpotlights(playlists, cards),
      settings: {
        ...settings,
        primaryId: cards.some(({ id }) => id === primaryId) ? primaryId : null,
      },
    })
  }

  async about({ inertia }: HttpContext) {
    const { relatedIds, primaryId, ...settings } = await pageSeo('guide')
    const [suggestions, [primary]] = await Promise.all([
      playablePlaylistLinks(relatedIds ?? []),
      playablePlaylistLinks(primaryId ? [primaryId] : []),
    ])
    return inertia.render('about', { settings, primary, suggestions })
  }

  async robots({ response }: HttpContext) {
    const origin = appUrl.replace(/\/$/, '')
    response.header('Cache-Control', 'public, max-age=3600')
    response
      .type('text/plain')
      .send(
        `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /oauth/\nDisallow: /dashboard\nDisallow: /playlists/\nDisallow: /auth/\nDisallow: /login\nDisallow: /signup\nSitemap: ${origin}/sitemap.xml`
      )
  }

  async sitemap({ response }: HttpContext) {
    const origin = appUrl.replace(/\/$/, '')
    const playlists = await playablePublicPlaylists()
      .leftJoin('site_seo', 'site_seo.playlist_id', 'playlists.id')
      .orderBy('playlists.id')
      .select('playlists.slug', 'playlists.updated_at', 'site_seo.updated_at as seo_updated_at')
    const staticUrls = [
      '/',
      '/jeu-smash-or-pass',
      '/creer-smash-or-pass',
      '/smash-or-pass-discord',
      '/idees-smash-or-pass',
      '/explore',
    ]
    const urls = [
      ...staticUrls.map((path) => `<url><loc>${origin}${path}</loc></url>`),
      ...playlists.map((playlist) => {
        const seoDate = playlist.$extras.seo_updated_at as Date | null
        const lastmod = [playlist.updatedAt?.toISODate(), seoDate?.toISOString().slice(0, 10)]
          .filter(Boolean)
          .sort()
          .at(-1)
        return `<url><loc>${origin}/p/${encodeURIComponent(playlist.slug)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`
      }),
    ]
    response
      .header('Cache-Control', 'public, max-age=3600')
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`
      )
  }
}
