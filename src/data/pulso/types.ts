import type { Bilingual, Category, Country, Depth } from '../../lib/pulso/contract.ts'

export interface Company {
  slug: string
  name: string
  /** The company's own sites: anything published there counts as the firm speaking. */
  domains: string[]
  founded: Bilingual
  what: Bilingual
  markets: Country[]
  /** Tells the company apart from others with the same name: "ARQ, formerly DolarApp, …". */
  disambiguation: string
}

export interface Regulator {
  country: Country
  short: string
  name: string
  domains: string[]
  url: string
  covers: Bilingual
}

/** One shared update: a single search, refreshed on a schedule and reused by everyone. */
export interface Topic {
  id: string
  kind: 'news' | 'regulation' | 'company'
  country: Country | null
  category: Category
  company: string | null
  query: string
  everyDays: number
}

export interface Example {
  id: string
  question: Bilingual
  depth: Depth
  country: Country | null
  category: Category
}
