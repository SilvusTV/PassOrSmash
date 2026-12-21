/* eslint-disable @adonisjs/prefer-adonisjs-inertia-link */
import { Link, useForm } from '@inertiajs/react'
import AdminShell from '~/components/admin'
import type { SeoContent } from '~/seo_types'

const pageOptions = [
  ['guide', 'Page « Jeu Smash or Pass »'],
  ['home', 'Accueil'],
  ['explore', 'Explorer'],
] as const

type Props = {
  target: string
  targetTitle?: string
  defaults: SeoContent
  content: SeoContent
  choices: { id: number; title: string }[]
}

export default function AdminSeo(props: Props) {
  return <Editor key={props.target + ':' + JSON.stringify(props.content)} {...props} />
}

function Editor({ target, targetTitle, defaults, content, choices }: Props) {
  const { data, setData, post, reset, processing, isDirty } = useForm({ target, content })
  const isGuide = target === 'guide'
  const isExplore = target === 'explore'
  const isPlaylist = target.startsWith('playlist:')
  const isHome = target === 'home'
  const sectionName = targetTitle || pageOptions.find(([key]) => key === target)?.[1] || ''
  const targetId = isPlaylist ? Number(target.slice(9)) : null
  const assign = (values: Partial<SeoContent>) => setData('content', { ...data.content, ...values })
  const otherPlaylists = choices.filter(({ id }) => id !== targetId)
  const relatedSlots = Array.from(
    { length: 3 },
    (_, index) => data.content.relatedIds?.[index] ?? ''
  )
  const input = (
    key: 'title' | 'image' | 'heading' | 'kicker' | 'buttonLabel' | 'rulesLabel' | 'sectionTitle',
    label: string,
    maxLength: number
  ) => (
    <label key={key}>
      {label}
      <input
        type={key === 'image' ? 'url' : 'text'}
        maxLength={maxLength}
        placeholder={String(defaults[key] || '')}
        value={data.content[key] || ''}
        onChange={(event) => assign({ [key]: event.target.value })}
      />
    </label>
  )
  const textarea = (key: 'description' | 'intro', label: string, maxLength: number) => (
    <label key={key}>
      {label}
      <textarea
        maxLength={maxLength}
        placeholder={String(defaults[key] || '')}
        value={data.content[key] || ''}
        onChange={(event) => assign({ [key]: event.target.value })}
      />
    </label>
  )

  return (
    <AdminShell
      title="Référencement"
      description="Personnalise l’affichage sur Google et en partage, le haut de page du guide et les playlists recommandées."
    >
      <div className="admin-panel">
        <label className="admin-form">
          Choisir une page ou une playlist
          <select
            value={target}
            disabled={isDirty || processing}
            onChange={(event) => {
              // This control is navigation, never an update operation.
              window.location.assign(`/admin/seo?cible=${encodeURIComponent(event.target.value)}`)
            }}
          >
            {pageOptions.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
            <optgroup label="Playlists publiques avec des cartes">
              {isPlaylist && !choices.some(({ id }) => id === targetId) && (
                <option value={target}>{targetTitle}</option>
              )}
              {choices.map(({ id, title }) => (
                <option key={id} value={`playlist:${id}`}>
                  {title} (#{id})
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </div>
      <section className="admin-panel">
        <h2>{sectionName}</h2>
        <p>
          Un champ texte vide reprend le contenu par défaut. Les sélections vides ne mettent aucune
          playlist en avant.
        </p>
        {isPlaylist && <Link href={`/admin/playlists/${targetId}`}>← Retour à la playlist</Link>}
        <form
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault()
            post('/admin/seo', { preserveScroll: true })
          }}
        >
          <fieldset disabled={processing}>
            <h3>Métadonnées et partage</h3>
            {input('title', 'Titre SEO', 100)}
            {textarea('description', 'Description SEO', 240)}
            {input('image', 'Image de partage (URL HTTPS)', 2048)}
            {isGuide && (
              <>
                <h3>Haut de page du guide</h3>
                {input('kicker', 'Libellé au-dessus du titre', 45)}
                {input('heading', 'Titre visible du guide', 90)}
                {textarea('intro', 'Introduction visible', 300)}
                {input('buttonLabel', 'Texte du bouton de jeu', 45)}
                {input('sectionTitle', 'Titre de la sélection du guide', 90)}
              </>
            )}
            {isHome && (
              <>
                <h3>Accueil</h3>
                {input('buttonLabel', 'Texte du bouton de jeu', 45)}
                {input('rulesLabel', 'Texte du lien vers les règles', 60)}
                {textarea('intro', 'Paragraphe dans « Le jeu Smash or Pass »', 500)}
              </>
            )}
            {isPlaylist && textarea('intro', 'Introduction visible sous le jeu', 500)}
            {isExplore && input('sectionTitle', 'Titre des playlists du moment', 90)}
            {(isGuide || isExplore) && (
              <label>
                {isGuide ? 'Destination du bouton de jeu' : 'Playlist à la une du catalogue'}
                <select
                  value={data.content.primaryId || ''}
                  onChange={(event) => assign({ primaryId: Number(event.target.value) || null })}
                >
                  <option value="">
                    {isGuide ? 'Explorer toutes les playlists' : 'Pas de playlist à la une'}
                  </option>
                  {otherPlaylists.map(({ id, title }) => (
                    <option value={id} key={id}>
                      {title} (#{id})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(isGuide || isPlaylist) && (
              <>
                <h3>{isGuide ? 'Sélection du guide' : 'Playlists à conseiller ensuite'}</h3>
                {relatedSlots.map((slotId, index) => (
                  <label key={index}>
                    Playlist proposée {index + 1}
                    <select
                      value={slotId}
                      onChange={(event) =>
                        assign({
                          relatedIds: relatedSlots
                            .map((previous, position) =>
                              position === index ? Number(event.target.value) : previous
                            )
                            .filter(
                              (value): value is number => typeof value === 'number' && value > 0
                            ),
                        })
                      }
                    >
                      <option value="">Aucune</option>
                      {otherPlaylists.map(({ id, title }) => (
                        <option
                          value={id}
                          key={id}
                          disabled={relatedSlots.includes(id) && relatedSlots[index] !== id}
                        >
                          {title} (#{id})
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </>
            )}
            <button
              type="submit"
              className="button button-primary"
              disabled={processing || !isDirty}
            >
              {processing ? 'Enregistrement…' : 'Enregistrer le référencement'}
            </button>
            {isDirty && (
              <button type="button" className="outline-button" onClick={() => reset()}>
                Annuler les modifications
              </button>
            )}
          </fieldset>
        </form>
      </section>
    </AdminShell>
  )
}
