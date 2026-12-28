/* eslint-disable @adonisjs/prefer-adonisjs-inertia-link */
import { Link, router } from '@inertiajs/react'
import { useRef, useState } from 'react'
import axios from 'axios'
import Seo from '~/components/seo'
import { trackAnalyticsEvent } from '~/components/analytics'
import { analyticsPlaylistDimensions } from '~/lib/analytics_location'
type Playlist = {
  id?: number
  slug: string
  title: string
  description?: string
  accent: string
  isPublic: boolean
  aggregateVotes?: boolean
  updatedAt?: string
}
type PlaylistSeo = { title?: string; description?: string; intro?: string; image?: string }
type RelatedLink = { slug: string; label: string }
type Item = {
  id: number
  title: string
  description?: string
  imageUrl: string
  smashes: number
  passes: number
  imageCredit?: { url?: string; credit: string; license?: string; license_url?: string }
}

function PlaylistEditorial({
  playlist,
  items,
  seo,
  related,
}: {
  playlist: Playlist
  items: Item[]
  seo?: PlaylistSeo | null
  related: RelatedLink[]
}) {
  return (
    <section className="playlist-editorial" aria-labelledby="playlist-about-title">
      <div className="playlist-editorial-heading">
        <span className="eyebrow">À propos de cette playlist</span>
        <h2 id="playlist-about-title">{playlist.title}</h2>
        <p>
          {playlist.description ||
            `Découvre cette sélection ${playlist.title} et donne ton avis, image après image.`}
        </p>
        {seo?.intro && <p>{seo.intro}</p>}
      </div>
      <div className="playlist-entry-list">
        <h3>Au programme</h3>
        <ol>
          {items.map((entry) => (
            <li key={entry.id}>
              <img src={entry.imageUrl} alt="" loading="lazy" />
              <div>
                <strong>{entry.title}</strong>
                {entry.description && <p>{entry.description}</p>}
                {entry.imageCredit?.credit && (
                  <p>
                    <a href={entry.imageCredit.url} target="_blank" rel="noreferrer">
                      {entry.imageCredit.credit}
                    </a>
                    {entry.imageCredit.license && entry.imageCredit.license_url && (
                      <>
                        {' '}
                        ·{' '}
                        <a href={entry.imageCredit.license_url} target="_blank" rel="noreferrer">
                          {entry.imageCredit.license}
                        </a>
                      </>
                    )}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
        {playlist.isPublic && (
          <nav className="playlist-related" aria-label="Autres jeux Smash or Pass">
            {related.map(({ slug, label }) => (
              <Link key={slug} href={`/p/${encodeURIComponent(slug)}`}>
                {label}
              </Link>
            ))}
            <Link href="/jeu-smash-or-pass">Les règles du jeu Smash or Pass</Link>
            <Link href="/explore">Toutes les playlists</Link>
          </nav>
        )}
      </div>
    </section>
  )
}

export default function Show({
  playlist,
  items,
  canEdit,
  preview = false,
  seo = null,
  related = [],
}: {
  playlist: Playlist
  items: Item[]
  canEdit: boolean
  preview?: boolean
  seo?: PlaylistSeo | null
  related?: RelatedLink[]
}) {
  const [index, setIndex] = useState(0)
  const [done, setDone] = useState(false)
  const [votes, setVotes] = useState<Record<number, 'smash' | 'pass'>>({})
  const [sessionId, setSessionId] = useState<string | null>(null)
  const pendingVote = useRef(false)
  const acceptedVotes = useRef(0)
  const [aggregateScores, setAggregateScores] = useState<
    Record<number, Pick<Item, 'smashes' | 'passes'>>
  >({})
  const [voteStatus, setVoteStatus] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const measure = (name: string, parameters: Record<string, string | number> = {}) => {
    if (playlist.isPublic && playlist.id && !preview && !playlist.aggregateVotes)
      trackAnalyticsEvent(name, {
        ...analyticsPlaylistDimensions(playlist.id),
        ...parameters,
      })
  }
  const item = items[index]
  const path = `/p/${encodeURIComponent(playlist.slug)}`
  const seoTitle = seo?.title || `${playlist.title} — jeu Smash ou Pass`
  const seoDescription =
    seo?.description ||
    playlist.description ||
    `Joue gratuitement à la playlist Smash or Pass « ${playlist.title} » et compare tes choix avec ceux de la communauté.`
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    'name': seoTitle,
    'description': seoDescription,
    'url': `https://passorsmash.fr${path}`,
    ...(playlist.updatedAt ? { dateModified: playlist.updatedAt } : {}),
    'mainEntity': {
      '@type': 'ItemList',
      'numberOfItems': items.length,
      'itemListElement': items.map((entry, position) => ({
        '@type': 'ListItem',
        'position': position + 1,
        'name': entry.title,
        'image': entry.imageUrl,
      })),
    },
  }
  const advance = () => {
    if (index < items.length - 1) setIndex(index + 1)
    else setDone(true)
  }
  const vote = async (choice: 'smash' | 'pass') => {
    if (preview) {
      setVotes((current) => ({ ...current, [item.id]: choice }))
      if (index < items.length - 1) setIndex(index + 1)
      else setDone(true)
      return
    }
    if (pendingVote.current) return
    pendingVote.current = true
    if (playlist.aggregateVotes) {
      setVoteStatus('')
      try {
        const { data } = await axios.post<Pick<Item, 'smashes' | 'passes'>>('/vote/aggregate', {
          itemId: item.id,
          choice,
        })
        setAggregateScores((current) => ({ ...current, [item.id]: data }))
        advance()
      } catch {
        // If the server counted this vote but the response was lost, don't submit again.
        setVoteStatus('Ce vote n’a pas pu être confirmé. Tu peux continuer la partie.')
        advance()
      } finally {
        pendingVote.current = false
      }
      return
    }
    const currentSession = sessionId || crypto.randomUUID()
    setSessionId(currentSession)
    router.post(
      '/vote',
      { itemId: item.id, choice, sessionId: currentSession },
      {
        preserveScroll: true,
        preserveState: true,
        onFinish: () => {
          pendingVote.current = false
        },
        onSuccess: (page) => {
          const receipt = page.flash.voteReceipt
          if (!receipt || receipt.itemId !== item.id || receipt.sessionId !== currentSession) return
          if (receipt.accepted) {
            acceptedVotes.current += 1
            if (acceptedVotes.current === 1) measure('playlist_first_vote', { position: index + 1 })
            measure('playlist_vote', { choice, position: index + 1 })
          }
          setVotes((current) => ({ ...current, [item.id]: choice }))
          if (index < items.length - 1) setIndex(index + 1)
          else {
            if (receipt.accepted && acceptedVotes.current === items.length)
              measure('playlist_complete', { position: index + 1 })
            setDone(true)
          }
        },
      }
    )
  }
  if (!items.length)
    return (
      <>
        {!preview && (
          <Seo title="Playlist vide" description="Cette playlist est vide." path={path} noIndex />
        )}
        <section className="empty-state full-page">
          <h1>Cette playlist est vide.</h1>
          {canEdit && <Link href={`${path}/edit`}>Ajouter des images</Link>}
        </section>
      </>
    )
  if (done) {
    const ranked = items
      .map((entry) => ({ ...entry, ...aggregateScores[entry.id] }))
      .sort(
        (a, b) =>
          b.smashes / Math.max(1, b.smashes + b.passes) -
          a.smashes / Math.max(1, a.smashes + a.passes)
      )
    return (
      <>
        {!preview && (
          <Seo
            title={seoTitle}
            description={seoDescription}
            path={path}
            image={playlist.isPublic ? seo?.image || items[0].imageUrl : undefined}
            noIndex={!playlist.isPublic}
            structuredData={playlist.isPublic ? structuredData : undefined}
          />
        )}
        <section className="results-page">
          <span className="eyebrow">Verdict final</span>
          <h1>Le classement.</h1>
          {playlist.aggregateVotes ? (
            <p>Scores du jeu, non représentatifs. Une même personne peut rejouer.</p>
          ) : (
            <p>Tu as donné ton avis sur les {items.length} images.</p>
          )}
          {voteStatus && <p role="status">{voteStatus}</p>}
          <div className="results-list">
            {ranked.map((entry, rank) => {
              const personalVote = votes[entry.id]
              return (
                <article
                  className={personalVote ? `personal-${personalVote}` : undefined}
                  key={entry.id}
                >
                  <b>#{rank + 1}</b>
                  <img src={entry.imageUrl} alt="" />
                  <div className="result-copy">
                    <h2>{entry.title}</h2>
                    <span>
                      {Math.round(
                        (entry.smashes / Math.max(1, entry.smashes + entry.passes)) * 100
                      )}
                      % Smash dans la communauté
                    </span>
                  </div>
                  {!playlist.aggregateVotes && (
                    <strong className={`personal-vote ${personalVote || ''}`}>
                      <small>TON CHOIX</small>
                      {personalVote === 'smash' ? '♥ SMASH' : '✕ PASS'}
                    </strong>
                  )}
                </article>
              )
            })}
          </div>
          <div className="results-actions">
            <button
              className="button button-primary"
              onClick={() => {
                measure('playlist_start', { origin: 'replay' })
                acceptedVotes.current = 0
                setIndex(0)
                setDone(false)
                setVotes({})
                setSessionId(null)
                setVoteStatus('')
              }}
            >
              Rejouer
            </button>
            <Link className="outline-button" href="/explore">
              Explorer
            </Link>
          </div>
        </section>
      </>
    )
  }
  const score = aggregateScores[item.id] || item
  const total = score.smashes + score.passes
  const percent = total ? Math.round((score.smashes / total) * 100) : 50
  return (
    <>
      {!preview && (
        <Seo
          title={seoTitle}
          description={seoDescription}
          path={path}
          image={playlist.isPublic ? seo?.image || items[0].imageUrl : undefined}
          noIndex={!playlist.isPublic}
          structuredData={playlist.isPublic ? structuredData : undefined}
        />
      )}
      <section className={`play-page accent-${playlist.accent}`}>
        <div className="play-top">
          <div>
            <span className="eyebrow">Smash ou Pass</span>
            <h1>{playlist.title}</h1>
          </div>
          <div className="play-controls">
            {canEdit && <Link href={`${path}/edit`}>Modifier</Link>}
            {!preview && (
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.origin + location.pathname)
                    measure('playlist_link_copy', { method: 'clipboard' })
                    setCopyStatus('Lien copié')
                  } catch {
                    setCopyStatus('Copie impossible')
                  }
                }}
              >
                Partager ↗
              </button>
            )}
            <span role="status">{copyStatus}</span>
          </div>
        </div>
        <div className="play-grid">
          <div className="play-visual">
            <img src={item.imageUrl} alt={item.title} />
            <div className="progress-dots">
              {items.map((_, dot) => (
                <i className={dot <= index ? 'active' : ''} key={dot} />
              ))}
            </div>
          </div>
          <aside className="play-detail">
            <div>
              <span className="item-count">
                {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
              </span>
              <span className="micro-label">TON VERDICT ?</span>
              <h2>{item.title}</h2>
              <p>
                {item.description || 'À toi de décider. Fais confiance à ton premier instinct.'}
              </p>
            </div>
            <div className="community-score">
              <div>
                <span>La communauté</span>
                <b>{total ? `${percent}% Smash` : 'Sois le premier'}</b>
              </div>
              <div className="score-track">
                <span style={{ width: `${percent}%` }} />
              </div>
            </div>
          </aside>
        </div>
        {playlist.aggregateVotes && (
          <p>
            Seuls les compteurs globaux sont conservés. Ni historique individuel ni mesure GA4 sur
            cette partie.
          </p>
        )}
        {voteStatus && <p role="status">{voteStatus}</p>}
        <div className="vote-actions">
          <button className="vote-pass" onClick={() => vote('pass')}>
            <i>✕</i>
            <span>
              <small>NON MERCI</small>PASS
            </span>
          </button>
          <button className="vote-smash" onClick={() => vote('smash')}>
            <span>
              <small>VALIDÉ</small>SMASH
            </span>
            <i>♥</i>
          </button>
        </div>
      </section>
      <PlaylistEditorial playlist={playlist} items={items} seo={seo} related={related} />
    </>
  )
}
