import 'server-only'

import { COMPANIES } from '@/data/pulso/catalog'
import { AR_TIME_ZONE } from '@/lib/format'
import { logFailure } from '@/lib/server/account'

import type { Brief, LibraryItem } from '../contract.ts'
import { normalizeQuestion } from '../question.ts'
import { listBriefs, listFeatured } from './read.ts'

/** Enough to look through, small enough to send to a phone. */
const MOST = 400

/** The day it was in Argentina, as on the answer's own page. */
const day = (moment: string) => new Intl.DateTimeFormat('en-CA', { timeZone: AR_TIME_ZONE }).format(new Date(moment))

/** An answer exists in one language only, so its title is empty in the other. */
async function answers(): Promise<LibraryItem[]> {
  const featured = await listFeatured()
  return featured.filter(({ state }) => state === 'ready').map(({ id, question, lang, country, createdAt }) => ({
    kind: 'answer',
    title: { es: lang === 'es' ? question : '', en: lang === 'en' ? question : '' },
    href: `/pulso/consulta/${encodeURIComponent(id)}`,
    date: day(createdAt),
    country,
  }))
}

function briefHref({ kind, id, company }: Brief): string {
  if (kind === 'regulation') return `/pulso/regulacion#${id}`
  return kind === 'company' && company ? `/pulso/radar/${company}#${id}` : `/pulso/novedades#${id}`
}

async function published(): Promise<LibraryItem[]> {
  const { briefs } = await listBriefs()
  return [
    ...COMPANIES.map(({ slug, name }): LibraryItem => ({
      kind: 'company',
      title: { es: name, en: name },
      href: `/pulso/radar/${slug}`,
      date: briefs.find((brief) => brief.company === slug)?.date ?? null,
      country: null,
    })),
    ...briefs.map((brief): LibraryItem => ({ kind: brief.kind, title: brief.headline, href: briefHref(brief), date: brief.date, country: brief.country })),
  ]
}

/** Everything public, once each. Null when nothing could be read. */
export async function listLibrary(): Promise<LibraryItem[] | null> {
  const parts = await Promise.all([answers, published].map((read) => read().catch((error) => {
    logFailure('pulso-library', error)
    return null
  })))
  if (parts.every((part) => part === null)) return null
  const seen = new Set<string>()
  return parts.flatMap((part) => part ?? []).filter(({ title }) => {
    const key = normalizeQuestion(title.es || title.en)
    return !seen.has(key) && seen.add(key)
  }).slice(0, MOST)
}
