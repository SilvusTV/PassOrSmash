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

export type SeoPage = SeoContent & { title: string; description: string }
export type PlaylistLink = { id: number; slug: string; label: string }
