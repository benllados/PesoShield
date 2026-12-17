/** What Pulso's pages, routes and database agree on. Pure types and constants: safe in the browser. */

export const COUNTRIES = ['ar', 'mx', 'br', 'co', 'cl'] as const
export type Country = (typeof COUNTRIES)[number]

export const CATEGORIES = [
  'fintech', 'banking', 'payments', 'digital-assets', 'regulation', 'funding', 'expansion', 'macro',
] as const
export type Category = (typeof CATEGORIES)[number]

export type PulsoLang = 'es' | 'en'
export type Depth = 'standard' | 'deep'
export type Bilingual = Record<PulsoLang, string>

/** Who is speaking. `official`: regulators and governments. `company`: the firm itself. */
export type SourceTier = 'official' | 'company' | 'press' | 'other'

/** Always built from the search results themselves, never from a URL the model wrote. */
export interface Source {
  url: string
  title: string
  domain: string
  /** YYYY-MM-DD, or null when the publisher gives none. */
  published: string | null
  tier: SourceTier
}

/** `fixture` is example data and must be labelled wherever it is shown. */
export type Mode = 'live' | 'fixture'

export interface Finding {
  title: string
  detail: string
  /** Positions in `sources`. Never empty: findings without a source are dropped. */
  citations: number[]
  /** Who the text credits without being among `sources`, so the page can say so. */
  unlisted?: string[]
}

/** Side by side, when the question compares things. Each row has one cell per column. */
export interface Comparison {
  /** What is being compared, two to five names. */
  columns: string[]
  rows: { label: string; cells: string[]; citations: number[] }[]
}

export interface ResearchResult {
  summary: string
  summaryCitations: number[]
  findings: Finding[]
  /** Missing in older answers and in those that compare nothing. */
  comparison?: Comparison | null
  companies: string[]
  countries: string[]
  related: string[]
  uncertainty: string
  /** Cited sources first, then the other pages that were retrieved. */
  sources: Source[]
}

export type ResearchState = 'pending' | 'ready' | 'failed'

export interface Research {
  id: string
  question: string
  lang: PulsoLang
  depth: Depth
  country: Country | null
  state: ResearchState
  mode: Mode
  createdAt: string
  /** For its asker: whether they shared it. For anyone else: true when that is why they can see it. */
  shared: boolean
  result: ResearchResult | null
}

export type ResearchSummary = Pick<Research, 'id' | 'question' | 'lang' | 'depth' | 'country' | 'state' | 'createdAt' | 'shared'>

export const REGULATION_STATUS = ['in_force', 'approved', 'proposal', 'consultation', 'announced', 'unclear'] as const
export type RegulationStatus = (typeof REGULATION_STATUS)[number]

export const COMPANY_EVENTS = ['funding', 'product', 'expansion', 'pricing', 'partnership', 'regulation', 'other'] as const
export type CompanyEvent = (typeof COMPANY_EVENTS)[number]

/** One dated development: a news item, a regulatory measure or a company move. */
export interface Brief {
  id: string
  kind: 'news' | 'regulation' | 'company'
  category: Category
  country: Country | null
  /** Slug from the catalog, for company items. */
  company: string | null
  event: CompanyEvent | null
  /** YYYY-MM-DD the page gives for the event itself. Falls back to the source's publication date. */
  date: string | null
  headline: Bilingual
  summary: Bilingual
  /** Regulation only. */
  status: RegulationStatus | null
  /** Regulation only: the day it starts to apply, when a source states one. Decides between approved and in force. */
  effective?: string | null
  institution: string | null
  /** Regulation only. Conditional wording, shown as interpretation and not as fact. */
  impact: Bilingual | null
  /** At least one. */
  sources: Source[]
  mode: Mode
  foundAt: string
}

export interface ReportSummary {
  /** ISO week, for example "2026-w51". */
  slug: string
  /** Monday and Sunday of the week covered, YYYY-MM-DD. */
  from: string
  to: string
  overview: Bilingual
  counts: { developments: number; sources: number }
  mode: Mode
  createdAt: string
}

export interface Report extends ReportSummary {
  overviewSources: Source[]
  developments: Brief[]
  funding: Brief[]
  companies: Brief[]
  regulation: Brief[]
  /** Interpretation, shown as such. */
  opportunities: { title: Bilingual; detail: Bilingual; sources: Source[] }[]
}

/**
 * ok: normal. reduced: credits are running low, so monthly searches were cut.
 * paused: no new searches until next month; everything saved still opens.
 * off: this site has no search key.
 */
export type ServiceState = 'ok' | 'reduced' | 'paused' | 'off'

export interface Allowance {
  standard: { used: number; limit: number }
  deep: { used: number; limit: number }
  /** First day of next month, YYYY-MM-DD. */
  resets: string
}

/** GET /api/pulso/me */
export interface Me {
  service: ServiceState
  mode: Mode
  signedIn: boolean
  /** Null when signed out. */
  allowance: Allowance | null
  history: ResearchSummary[]
}

export type PulsoProblem =
  | 'invalid'      // 400 question missing, too short or too long
  | 'personal'     // 400 looks like it contains personal data (email, CBU, CUIT, card, phone)
  | 'signed-out'   // 401
  | 'not-found'    // 404
  | 'quota'        // 429 this person's monthly searches are used up
  | 'rate'         // 429 too many in a minute
  | 'daily'        // 429 today's limit for this network or for everyone; opens again at 00:00 UTC
  | 'paused'       // 503 monthly budget used up, or the provider has no credit left
  | 'off'          // 503 no key configured
  | 'unavailable'  // 503 anything else that failed; costs the person nothing

/** POST /api/pulso/research. 200 with a ready result, or 202 with state "pending" to poll by id. */
export interface ResearchRequest {
  question: string
  lang: PulsoLang
  depth: Depth
  country: Country | null
}
export type ResearchReply = { research: Research; cached: boolean } | { error: PulsoProblem }

export const QUESTION_MIN = 12
export const QUESTION_MAX = 300

/** Everything the site records about use. No question text, no names, no addresses. */
export const EVENTS = ['view', 'search', 'result', 'source', 'share', 'report'] as const
export type PulsoEvent = (typeof EVENTS)[number]

/** GET /api/pulso/library: what is already published, to look through for free while someone types. */
export interface LibraryItem {
  kind: 'answer' | 'news' | 'regulation' | 'company'
  title: Bilingual
  /** Where it opens, always inside /pulso. */
  href: string
  date: string | null
  country: Country | null
}
