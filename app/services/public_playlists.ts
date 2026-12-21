import Playlist from '#models/playlist'

export function playablePublicPlaylists(baseQuery = Playlist.query()) {
  return baseQuery
    .where('isPublic', true)
    .whereExists((query) =>
      query
        .from('playlist_items')
        .select('id')
        .whereColumn('playlist_items.playlist_id', 'playlists.id')
    )
}

export async function playablePlaylistLinks(ids: number[]) {
  if (!ids.length) return []
  const playlists = await playablePublicPlaylists()
    .whereIn('playlists.id', ids)
    .select('id', 'slug', 'title')
  const byId = new Map(playlists.map((playlist) => [playlist.id, playlist]))
  return ids.flatMap((id) => {
    const playlist = byId.get(id)
    return playlist ? [{ id, slug: playlist.slug, label: playlist.title }] : []
  })
}
