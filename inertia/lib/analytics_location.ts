const campaignKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const
const campaignToken = /^[a-z0-9][a-z0-9_-]{0,63}$/i

// Never disclose user-entered titles or slugs to an analytics provider.
export const analyticsPlaylistPath = '/p/playlist'

export function analyticsPlaylistDimensions(id: number): Record<string, string> {
  return { playlist_id: String(id) }
}

/**
 * Keep a non-identifying public URL. Pass campaign slugs only at entry and
 * never copy arbitrary search terms, click identifiers or a URL fragment.
 */
export function analyticsLocation(origin: string, publicPath: string, campaignSearch = ''): string {
  const url = new URL(publicPath, origin)
  url.search = ''
  url.hash = ''
  const campaign = new URLSearchParams(campaignSearch)
  for (const key of campaignKeys) {
    const values = campaign.getAll(key)
    if (values.length === 1 && campaignToken.test(values[0])) url.searchParams.set(key, values[0])
  }
  return url.href
}

export function referrerOrigin(referrer: string): string {
  try {
    const url = new URL(referrer)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : ''
  } catch {
    return ''
  }
}
