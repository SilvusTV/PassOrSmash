// Ordered editorial selection. Steam's playlist ID is assigned after creation.
export function exploreSpotlights(
  cards: { id: number; itemCount: number }[],
  steamPlaylistId?: number,
  now = Date.now()
) {
  const ids = [
    ...(now < Date.parse('2027-01-02T18:00:00Z') && steamPlaylistId ? [steamPlaylistId] : []),
    116,
    117,
  ]
  return [...new Set(ids)].filter((id) =>
    cards.some((card) => card.id === id && card.itemCount > 0)
  )
}
