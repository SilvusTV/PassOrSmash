/* eslint-disable @adonisjs/prefer-adonisjs-inertia-link */
import { Link } from '@inertiajs/react'
import Seo from '~/components/seo'
import type { SeoPage } from '~/seo_types'
import { trackAnalyticsEvent } from '~/components/analytics'

type Card = {
  id: number
  slug: string
  title: string
  description?: string
  cover?: string
  itemCount: number
  plays: number
  accent: string
}
export default function Explore({
  playlists,
  spotlightIds = [],
  settings,
}: {
  playlists: Card[]
  spotlightIds?: number[]
  settings: SeoPage
}) {
  const featured = playlists.find(
    (card) => card.id === settings.primaryId && !spotlightIds.includes(card.id)
  )
  const cards = featured ? [featured, ...playlists.filter((card) => card !== featured)] : playlists
  const spotlights = spotlightIds.flatMap((id) => playlists.filter((card) => card.id === id))
  const catalogue = cards.filter((card) => !spotlightIds.includes(card.id))
  return (
    <>
      <Seo
        title={settings.title}
        description={settings.description}
        image={settings.image || undefined}
        path="/explore"
      />
      {spotlights.length > 0 && (
        <section className="explore-moments" aria-labelledby="moment-title">
          <h2 id="moment-title">{settings.sectionTitle}</h2>
          <div className="playlist-grid">
            {spotlights.map((card) => (
              <article key={card.id} className={`playlist-card accent-${card.accent}`}>
                <Link
                  href={`/p/${encodeURIComponent(card.slug)}`}
                  onClick={() =>
                    trackAnalyticsEvent('play_cta_click', {
                      origin: 'explore',
                      placement: 'spotlight',
                      destination: 'playlist',
                      playlist_id: String(card.id),
                    })
                  }
                >
                  <div
                    className="card-cover"
                    style={card.cover ? { backgroundImage: `url(${card.cover})` } : undefined}
                  />
                  <div className="card-body">
                    <h3>{card.title}</h3>
                    <div>
                      <span>{card.itemCount} cartes</span>
                      <strong>Jouer ↗</strong>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="page-hero">
        <span className="eyebrow">Place au verdict</span>
        <h1>
          Explore les
          <br />
          <em>playlists.</em>
        </h1>
        <p>
          Trouve un thème, fais défiler les images et donne ton verdict. Pas besoin de compte pour
          jouer.
        </p>
      </section>
      <section className="content-section">
        {playlists.length ? (
          <div className="playlist-grid">
            {catalogue.map((card, index) => (
              <article className={`playlist-card accent-${card.accent}`} key={card.id}>
                <Link
                  href={`/p/${encodeURIComponent(card.slug)}`}
                  onClick={() =>
                    trackAnalyticsEvent('play_cta_click', {
                      origin: 'explore',
                      placement: 'catalogue',
                      destination: 'playlist',
                      playlist_id: String(card.id),
                    })
                  }
                >
                  <div
                    className="card-cover"
                    style={card.cover ? { backgroundImage: `url(${card.cover})` } : undefined}
                  >
                    <span>
                      {card === featured ? 'À la une' : String(index + 1).padStart(2, '0')}
                    </span>
                    <b>{card.itemCount} images</b>
                  </div>
                  <div className="card-body">
                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                    <div>
                      <span>
                        {card.plays || 0} partie{card.plays === 1 ? '' : 's'}
                      </span>
                      <strong>{card === featured ? `Jouer à ${card.title}` : 'JOUER'} ↗</strong>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span>◇</span>
            <h2>La piste est encore vide.</h2>
            <p>Sois la première personne à lancer une playlist.</p>
            <a href="/auth/discord" className="button button-primary">
              Créer la première
            </a>
          </div>
        )}
      </section>
    </>
  )
}
