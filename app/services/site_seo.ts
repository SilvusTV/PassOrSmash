import db from '@adonisjs/lucid/services/db'
import { z } from 'zod'
import { playablePlaylistLinks } from '#services/public_playlists'

export const sitePages = ['home', 'guide', 'explore'] as const
export type SitePage = (typeof sitePages)[number]
export type SeoKey = SitePage | `playlist:${number}`

const copy = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => !/[<>]/.test(value))
    .optional()
const selection = z.number().int().positive().max(2147483647)
const image = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true
    try {
      const { protocol, username, password } = new URL(value)
      return protocol === 'https:' && !username && !password
    } catch {
      return false
    }
  })
  .optional()

const pageMetadata = {
  title: copy(100),
  description: copy(240),
  image,
}

const schemas = {
  home: z.strictObject({
    ...pageMetadata,
    intro: copy(500),
    buttonLabel: copy(45),
    rulesLabel: copy(60),
  }),
  guide: z.strictObject({
    ...pageMetadata,
    heading: copy(90),
    kicker: copy(45),
    intro: copy(300),
    buttonLabel: copy(45),
    sectionTitle: copy(90),
    primaryId: selection.nullable().optional(),
    relatedIds: z.array(selection).max(3).optional(),
  }),
  explore: z.strictObject({
    ...pageMetadata,
    primaryId: selection.nullable().optional(),
    sectionTitle: copy(90),
  }),
  playlist: z.strictObject({
    ...pageMetadata,
    intro: copy(500),
    relatedIds: z.array(selection).max(3).optional(),
  }),
}

export type SeoContent = Partial<{
  title: string
  description: string
  image: string
  heading: string
  kicker: string
  intro: string
  buttonLabel: string
  rulesLabel: string
  sectionTitle: string
  primaryId: number | null
  relatedIds: number[]
}>

export function parseSeoKey(value: unknown): SeoKey | null {
  if (typeof value !== 'string') return null
  if (sitePages.some((page) => page === value)) return value as SitePage
  const match = /^playlist:([1-9][0-9]{0,9})$/.exec(value)
  if (match && selection.safeParse(Number(match[1])).success) return `playlist:${Number(match[1])}`
  return null
}

export function targetPlaylistId(key: SeoKey) {
  return key.startsWith('playlist:') ? Number(key.slice(9)) : null
}

export const seoDefaults = {
  home: {
    title: 'Jeu Smash or Pass gratuit : crée et partage ton quiz',
    description:
      'Crée gratuitement un jeu Smash or Pass avec tes images, partage-le et découvre les choix de tes amis ou de ta communauté.',
    intro:
      'Pass or Smash est un jeu de choix gratuit, en ligne et en français : une image apparaît, tu donnes ton avis en un clic, puis tu passes à la suivante. Crée un quiz photo sur les voyages, la cuisine, le cinéma, le gaming, la mode ou n’importe quel sujet qui anime ta communauté.',
    buttonLabel: 'Choisir une playlist',
    rulesLabel: 'Découvrir les règles du jeu',
  },
  guide: {
    title: 'Jeu Smash or Pass en ligne : joue sans compte',
    description:
      'Joue gratuitement à Smash or Pass en français, sans compte. Découvre les règles du jeu, choisis un thème et compare tes votes avec la communauté.',
    heading: 'Jeu Smash or Pass en ligne',
    kicker: 'Le guide complet',
    intro:
      'Tu valides la carte ? Smash. Tu préfères passer ? Pass. Joue gratuitement, en français, sans compte, et découvre les choix des autres joueurs.',
    buttonLabel: 'Choisir une playlist',
    sectionTitle: 'Choisis un thème et donne ton verdict',
  },
  explore: {
    title: 'Jeux Smash or Pass à découvrir',
    description:
      'Découvre les playlists Smash or Pass publiques, vote gratuitement et compare tes choix avec ceux de la communauté.',
    sectionTitle: 'Les playlists du moment',
  },
} satisfies Record<SitePage, SeoContent>

export async function readSeo(key: SeoKey): Promise<SeoContent> {
  const row = await db.from('site_seo').where('key', key).first()
  return row?.content ?? {}
}

export async function pageSeo<T extends SitePage>(key: T) {
  const saved = await readSeo(key)
  // Blank text fields restore the default; selection blanks disable the placement.
  const text = Object.fromEntries(
    Object.entries(saved).filter(([, value]) => typeof value === 'string' && value.length)
  ) as SeoContent
  return { ...saved, ...seoDefaults[key], ...text }
}

export async function writeSeo(key: SeoKey, input: unknown): Promise<string | null> {
  const playlistId = targetPlaylistId(key)
  const schema = schemas[playlistId === null ? (key as SitePage) : 'playlist']
  const result = schema.safeParse(input)
  if (!result.success)
    return 'Vérifie la longueur des champs, les playlists et l’URL HTTPS de partage.'
  const payload: SeoContent = result.data
  const related = payload.relatedIds || []
  if (
    new Set(related).size !== related.length ||
    (playlistId !== null && related.includes(playlistId))
  ) {
    return 'Choisis des playlists distinctes, différentes de la playlist modifiée.'
  }
  const ids = [...new Set([...(payload.primaryId ? [payload.primaryId] : []), ...related])]
  const eligible = await playablePlaylistLinks(ids)
  if (eligible.length !== ids.length) {
    return 'Seules les playlists publiques avec des cartes peuvent être proposées.'
  }
  await db
    .table('site_seo')
    .insert({
      key,
      playlist_id: playlistId,
      content: JSON.stringify(payload),
      updated_at: new Date(),
    })
    .onConflict('key')
    .merge()
  return null
}
