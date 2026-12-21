import type { HttpContext } from '@adonisjs/core/http'
import Playlist from '#models/playlist'
import { playablePublicPlaylists } from '#services/public_playlists'
import { parseSeoKey, readSeo, seoDefaults, targetPlaylistId, writeSeo } from '#services/site_seo'

export default class SiteSeoController {
  async index({ request, response, inertia }: HttpContext) {
    const key = parseSeoKey(request.input('cible') ?? 'guide')
    if (!key) return response.notFound()
    const playlistId = targetPlaylistId(key)
    const playlist = playlistId ? await Playlist.find(playlistId) : null
    if (playlistId && !playlist) return response.notFound()
    const choices = await playablePublicPlaylists().orderBy('title').select('id', 'title')
    const content = await readSeo(key)
    return inertia.render('admin/seo', {
      target: key,
      targetTitle: playlist?.title,
      defaults: playlist
        ? {
            title: `${playlist.title} — jeu Smash ou Pass`,
            description: playlist.description || '',
          }
        : seoDefaults[key as keyof typeof seoDefaults],
      choices: choices.map(({ id, title }) => ({ id, title })),
      content: {
        ...content,
        ...(content.primaryId &&
          !choices.some(({ id }) => id === content.primaryId) && { primaryId: null }),
        ...((key === 'guide' || playlistId !== null) && {
          relatedIds:
            content.relatedIds?.filter((id) => choices.some((entry) => entry.id === id)) ?? [],
        }),
      },
    })
  }

  async save({ request, response, session }: HttpContext) {
    const key = parseSeoKey(request.input('target'))
    if (!key) return response.notFound()
    const playlistId = targetPlaylistId(key)
    if (playlistId && !(await Playlist.find(playlistId))) return response.notFound()
    const error = await writeSeo(key, request.input('content'))
    if (error) session.flash('error', error)
    else session.flash('success', 'Référencement enregistré.')
    return response
      .redirect()
      .withQs(false)
      .toPath(`/admin/seo?cible=${encodeURIComponent(key)}`)
  }
}
