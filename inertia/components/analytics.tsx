import { usePage } from '@inertiajs/react'
import { useEffect, useRef, useState } from 'react'
import {
  analyticsLocation,
  analyticsPlaylistDimensions,
  analyticsPlaylistPath,
  referrerOrigin,
} from '~/lib/analytics_location'

declare global {
  interface Window {
    dataLayer: unknown[]
    gtag?: (...args: unknown[]) => void
    [key: `ga-disable-${string}`]: boolean | undefined
  }
}

const consentKey = 'passorsmash_analytics_consent'
const measurementIdPattern = /^G-[A-Z0-9]+$/
type Consent = 'accepted' | 'refused' | null

function savedConsent(): Consent {
  try {
    const value = localStorage.getItem(consentKey)
    return value === 'accepted' || value === 'refused' ? value : null
  } catch {
    return null
  }
}

function stopAnalytics(measurementId: string) {
  if (measurementIdPattern.test(measurementId)) window[`ga-disable-${measurementId}`] = true
  if (!window.gtag) return
  const domains = window.location.hostname.split('.')
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim()
    if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue
    document.cookie = `${name}=; Max-Age=0; path=/`
    for (let i = 0; i < domains.length - 1; i++)
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domains.slice(i).join('.')}`
  }
  window.location.reload()
}

function loadAnalytics(measurementId: string, context: Record<string, string>) {
  if (document.querySelector(`script[data-ga-id="${measurementId}"]`)) return

  window.dataLayer = window.dataLayer || []
  // Match Google's gtag.js snippet: commands must be pushed as Arguments objects.
  window.gtag = function gtag(..._args: unknown[]) {
    window.dataLayer.push(arguments)
  }
  // Basic consent mode: the Google script is loaded only after acceptance.
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  window.gtag('consent', 'update', { analytics_storage: 'granted' })
  window.gtag('js', new Date())
  // Inertia page views are sent manually, including the first page after consent.
  window.gtag('set', context)
  window.gtag('config', measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  script.dataset.gaId = measurementId
  document.head.appendChild(script)
}

export function trackAnalyticsEvent(name: string, parameters?: Record<string, string | number>) {
  if (typeof window === 'undefined' || !window.gtag) return
  if (savedConsent() !== 'accepted') return
  window.gtag('event', name, parameters || {})
}

export default function Analytics() {
  const page = usePage()
  const { analyticsId } = page.props
  const playlist = page.props.playlist as
    { id?: number; slug?: string; isPublic?: boolean; aggregateVotes?: boolean } | undefined
  const aggregatePage = page.component === 'playlists/show' && playlist?.aggregateVotes === true
  const publicSlug = page.component === 'playlists/show' && playlist?.isPublic ? playlist.slug : ''
  const playable = !!publicSlug && Array.isArray(page.props.items) && page.props.items.length > 0
  const path = page.url.split(/[?#]/)[0]
  const publicPaths = [
    '/',
    '/explore',
    '/jeu-smash-or-pass',
    '/creer-smash-or-pass',
    '/smash-or-pass-discord',
    '/idees-smash-or-pass',
    '/mentions-legales',
    '/cgu',
    '/confidentialite',
  ]
  const safePath = publicSlug ? analyticsPlaylistPath : publicPaths.includes(path) ? path : '/autre'
  const measurementId = typeof analyticsId === 'string' ? analyticsId.trim() : ''
  const [consent, setConsent] = useState<Consent | 'loading'>('loading')
  const [storageUnavailable, setStorageUnavailable] = useState(false)
  const lastPageView = useRef('')
  const previousSafeLocation = useRef('')
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  useEffect(() => {
    const open = () => {
      setPreferencesOpen(true)
      setConsent(null)
    }
    window.addEventListener('pos-cookie-preferences', open)
    return () => window.removeEventListener('pos-cookie-preferences', open)
  }, [])

  useEffect(() => {
    if (!measurementIdPattern.test(measurementId)) return
    queueMicrotask(() => setConsent(savedConsent()))
    const syncConsent = (event: StorageEvent) => {
      if (event.key !== consentKey && event.key !== null) return
      const next = savedConsent()
      setConsent(next)
      if (next !== 'accepted') stopAnalytics(measurementId)
    }
    window.addEventListener('storage', syncConsent)
    return () => window.removeEventListener('storage', syncConsent)
  }, [measurementId])

  useEffect(() => {
    if (consent !== 'accepted' || !measurementIdPattern.test(measurementId)) return
    if (savedConsent() !== 'accepted' || lastPageView.current === path) return
    const previousPath = lastPageView.current
    lastPageView.current = path
    if (aggregatePage || safePath === '/autre') {
      window[`ga-disable-${measurementId}`] = true
      return
    }
    const previousLocation = previousSafeLocation.current
    // Attribution is read only after consent and only on the first measurable
    // page of this load; internal navigation never re-tags the session.
    const pageLocation = analyticsLocation(
      window.location.origin,
      safePath,
      previousLocation ? '' : window.location.search
    )
    const pageContext = {
      page_location: pageLocation,
      page_title: publicSlug ? 'Playlist publique' : safePath,
      page_referrer: previousLocation || referrerOrigin(document.referrer),
    }
    window[`ga-disable-${measurementId}`] = false
    loadAnalytics(measurementId, pageContext)
    window.gtag?.('set', pageContext)
    const dimensions = publicSlug && playlist?.id ? analyticsPlaylistDimensions(playlist.id) : {}
    trackAnalyticsEvent('page_view', { ...pageContext, page_path: safePath, ...dimensions })
    previousSafeLocation.current = analyticsLocation(window.location.origin, safePath)
    if (playable && publicSlug && playlist?.id)
      trackAnalyticsEvent('playlist_start', {
        ...dimensions,
        origin:
          previousPath === '/explore'
            ? 'explore'
            : previousPath === '/'
              ? 'home'
              : previousPath === '/jeu-smash-or-pass'
                ? 'guide'
                : 'playlist_entry',
      })
  }, [consent, measurementId, path, safePath, playable, publicSlug, playlist?.id, aggregatePage])

  const enabled = measurementIdPattern.test(measurementId)
  if ((!enabled && !preferencesOpen) || consent !== null) return null

  const choose = (value: Exclude<Consent, null>) => {
    try {
      localStorage.setItem(consentKey, value)
    } catch {
      setStorageUnavailable(true)
      if (value === 'refused') stopAnalytics(measurementId)
      return
    }
    setConsent(value)
    setPreferencesOpen(false)
    if (value === 'refused') stopAnalytics(measurementId)
  }

  return (
    <aside className="consent-banner" aria-label="Préférences de confidentialité">
      <p>
        {enabled
          ? 'Avec ton accord, Google Analytics mesure l’audience. Tu peux refuser ou retirer ton accord à tout moment, sans bloquer le jeu.'
          : 'La mesure d’audience Google Analytics n’est pas activée. Seuls les traceurs de fonctionnement et tes préférences sont utilisés.'}{' '}
        <a href="/confidentialite">En savoir plus</a>
      </p>
      {storageUnavailable && (
        <p role="status">
          Le navigateur bloque l’enregistrement du choix. La mesure reste inactive.
        </p>
      )}
      <div>
        {enabled && !storageUnavailable ? (
          <>
            <button className="consent-refuse" onClick={() => choose('refused')}>
              Refuser
            </button>
            <button className="consent-accept" onClick={() => choose('accepted')}>
              Accepter
            </button>
          </>
        ) : (
          <button
            className="consent-refuse"
            onClick={() => {
              setPreferencesOpen(false)
              setConsent('refused')
            }}
          >
            Fermer
          </button>
        )}
      </div>
    </aside>
  )
}
