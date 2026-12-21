import type { DateTime } from 'luxon'

export function exploreSpotlights(
  publicPlaylists: { id: number; isFeatured: boolean; createdAt: DateTime }[],
  cards: { id: number; itemCount: number }[]
) {
  const playable = new Set(cards.filter((card) => card.itemCount > 0).map((card) => card.id))
  return publicPlaylists
    .filter((p) => p.isFeatured && playable.has(p.id))
    .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis() || b.id - a.id)
    .slice(0, 3)
    .map((p) => p.id)
}
