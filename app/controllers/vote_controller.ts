import type { HttpContext } from '@adonisjs/core/http'
import PlaylistItem from '#models/playlist_item'
import Playlist from '#models/playlist'
import db from '@adonisjs/lucid/services/db'
import { voteValidator } from '#validators/vote'
import string from '@adonisjs/core/helpers/string'
import { z } from 'zod'

const aggregateVote = z.strictObject({
  itemId: z.number().int().positive(),
  choice: z.enum(['smash', 'pass']),
})

export default class VoteController {
  async aggregate({ request, response }: HttpContext) {
    response.header('Cache-Control', 'no-store')
    const payload = aggregateVote.safeParse(request.body())
    if (!payload.success) return response.badRequest({ error: 'Vote invalide.' })
    const { itemId, choice } = payload.data
    const counters = await db.transaction(async (trx) => {
      const item = await trx.from('playlist_items').where('id', itemId).first()
      if (!item) return null
      const playlist = await trx.from('playlists').where('id', item.playlist_id).forShare().first()
      if (!playlist?.is_public || !playlist.aggregate_votes) return null
      // Only counters change: no vote row, receipt in session, identifier or timestamp.
      const [updated] = await trx
        .from('playlist_items')
        .where({ id: itemId, playlist_id: playlist.id })
        .increment(choice === 'smash' ? 'smashes' : 'passes', 1)
        .returning(['smashes', 'passes'])
      return updated || null
    })
    return counters ? response.ok(counters) : response.notFound()
  }

  async store({ request, response, auth, session }: HttpContext) {
    const payload = await request.validateUsing(voteValidator)
    const item = await PlaylistItem.findOrFail(payload.itemId)
    const playlist = await Playlist.findOrFail(item.playlistId)
    if (playlist.aggregateVotes || (!playlist.isPublic && playlist.userId !== auth.user?.id))
      return response.notFound()
    const visitorId = request.cookie('pos_visitor') || string.random(32)
    const accepted = await db.transaction(async (trx) => {
      const current = await trx.from('playlists').where('id', playlist.id).forShare().first()
      if (
        !current ||
        current.aggregate_votes ||
        (!current.is_public && current.user_id !== auth.user?.id)
      )
        return null
      const inserted = await trx
        .table('votes')
        .insert({
          playlist_item_id: item.id,
          user_id: auth.user?.id || null,
          visitor_id: visitorId,
          session_id: payload.sessionId,
          is_smash: payload.choice === 'smash',
          created_at: new Date(),
        })
        .onConflict()
        .ignore()
        .returning('id')
      if (inserted.length)
        await trx
          .from('playlist_items')
          .where('id', item.id)
          .increment(payload.choice === 'smash' ? 'smashes' : 'passes', 1)
      return inserted.length > 0
    })
    if (accepted === null) return response.notFound()
    session.flash('voteReceipt', { itemId: item.id, sessionId: payload.sessionId, accepted })
    response.cookie('pos_visitor', visitorId, { httpOnly: true, sameSite: 'lax', maxAge: '1 year' })
    return response.redirect().back()
  }
}
