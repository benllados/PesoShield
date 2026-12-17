import 'server-only'

import { unstable_cache } from 'next/cache'
import { connection } from 'next/server'

import snapshotFile from '@/data/pulso/snapshot.json'
import { logFailure } from '@/lib/server/account'

import type { Brief, Category, Country, Mode, Report, ReportSummary, Research, ResearchSummary } from '../contract.ts'
import { dedupeBriefs, withCurrentStatus } from '../normalize.ts'
import { pulsoAvailable, pulsoDb, RESEARCH_COLUMNS, toSummary, visibleMode } from './db.ts'
import { openResearch } from './research.ts'

/**
 * What the public pages show. Each read has the copy saved in the repository
 * behind it (npm run pulso:snapshot), so the pages keep working without a
 * database, and none of these functions throw for a database problem.
 */
const snapshot = snapshotFile as unknown as { briefs: Brief[]; reports: Report[]; research: Research[]; updatedAt: string | null }

/** Cleared with this tag after every refresh. */
export const CACHE_TAG = 'pulso'
const cached = <A extends unknown[], T>(name: string, load: (mode: Mode, ...rest: A) => Promise<T>) =>
  // The mode is part of the key: examples and real rows never share an entry.
  unstable_cache(load, ['pulso', name], { tags: [CACHE_TAG], revalidate: 900 })

const today = () => new Date().toISOString().slice(0, 10)

/** Null when the database is missing or fails. Errors are not cached, so the next visit tries again. */
async function attempt<T>(where: string, read: () => Promise<T>): Promise<T | null> {
  if (!pulsoAvailable()) return null
  try {
    return await read()
  } catch (error) {
    logFailure(where, error)
    return null
  }
}

const loadBriefs = cached('briefs', async (mode) => {
  const db = pulsoDb()
  const [briefs, topics] = await Promise.all([
    db.from('pulso_briefs').select('data').eq('mode', mode).eq('hidden', false)
      .order('date', { ascending: false, nullsFirst: false }).order('found_at', { ascending: false }).limit(500),
    db.from('pulso_topics').select('topic, refreshed_at').is('problem', null).order('refreshed_at', { ascending: false }).limit(500),
  ])
  if (briefs.error) throw briefs.error
  if (topics.error) throw topics.error
  const example = (topic: string) => topic.startsWith('fixture:')
  const last = topics.data.find(({ topic }) => example(topic) === (mode === 'fixture') && !/(?:report|example):/.test(topic))
  return { briefs: briefs.data.map((row) => row.data as Brief), updatedAt: (last?.refreshed_at as string | undefined) ?? null }
})

export interface BriefFilter {
  kind?: Brief['kind']
  country?: Country
  category?: Category
  company?: string
  limit?: number
}

/** Newest first, undated last. */
export async function listBriefs(filter: BriefFilter = {}): Promise<{ briefs: Brief[]; updatedAt: string | null }> {
  const stored = await attempt('pulso-briefs', () => loadBriefs(visibleMode()))
  const { briefs: saved, updatedAt } = stored && stored.briefs.length > 0 ? stored : snapshot
  const briefs = saved.map((brief) => withCurrentStatus(brief, today()))
  const { kind, country, category, company, limit } = filter
  const found = briefs.filter((brief) => (!kind || brief.kind === kind) && (!country || brief.country === country)
    && (!category || brief.category === category) && (!company || brief.company === company))
  // Several topics can bring the same story, so a list shows it once.
  return { briefs: dedupeBriefs(found).slice(0, limit), updatedAt }
}

const loadReports = cached('reports', async (mode) => {
  const { data, error } = await pulsoDb().from('pulso_reports')
    .select('slug, mode, created_at, from:data->>from, to:data->>to, overview:data->overview, counts:data->counts')
    .eq('mode', mode).order('slug', { ascending: false }).limit(200)
  if (error) throw error
  return data.map(({ created_at, ...row }) => ({ ...row, createdAt: created_at }) as unknown as ReportSummary)
})

export async function listReports(): Promise<ReportSummary[]> {
  const stored = (await attempt('pulso-reports', () => loadReports(visibleMode()))) ?? []
  if (stored.length > 0 && visibleMode() === 'fixture') return stored
  // The first reports were written before the hosted database existed, and the archive keeps them.
  const older = snapshot.reports.filter(({ slug }) => !stored.some((report) => report.slug === slug))
    .map(({ slug, from, to, overview, counts, mode, createdAt }) => ({ slug, from, to, overview, counts, mode, createdAt }))
  return [...stored, ...older].sort((a, b) => b.slug.localeCompare(a.slug))
}

const loadReport = cached('report', async (mode, slug: string) => {
  const db = pulsoDb()
  const [found, hidden] = await Promise.all([
    db.from('pulso_reports').select('data').eq('mode', mode).eq('slug', slug).maybeSingle(),
    db.from('pulso_briefs').select('id').eq('hidden', true).limit(1000),
  ])
  if (found.error) throw found.error
  if (hidden.error) throw hidden.error
  const report = found.data?.data as Report | undefined
  if (!report) return null
  // A report is never rewritten, but a corrected item leaves it too.
  const wrong = new Set(hidden.data.map(({ id }) => id))
  const keep = (list: Brief[]) => list.filter(({ id }) => !wrong.has(id))
  return {
    ...report,
    developments: keep(report.developments), funding: keep(report.funding),
    companies: keep(report.companies), regulation: keep(report.regulation),
  }
})

export async function getReport(slug: string): Promise<Report | null> {
  if (!/^\d{4}-w\d{2}$/.test(slug)) return null
  const stored = await attempt('pulso-report', () => loadReport(visibleMode(), slug))
  const report = stored ?? snapshot.reports.find((one) => one.slug === slug) ?? null
  const current = (list: Brief[]) => list.map((brief) => withCurrentStatus(brief, today()))
  return report && { ...report, developments: current(report.developments), regulation: current(report.regulation) }
}

const UUID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
export const isId = (id: string) => UUID.test(id)

/** Only research marked shared or featured. Never cached: closing a link closes it at once. */
export async function getPublicResearch(id: string): Promise<Research | null> {
  if (!isId(id)) return null
  await connection()
  const stored = await attempt('pulso-research', async () => (await openResearch(id, null))?.research ?? null)
  if (stored) return stored.state === 'ready' ? stored : null
  return snapshot.research.find((research) => research.id === id) ?? null
}

const loadFeatured = cached('featured', async (mode) => {
  const { data, error } = await pulsoDb().from('pulso_research').select(RESEARCH_COLUMNS)
    .eq('featured', true).eq('state', 'ready').eq('mode', mode).order('created_at', { ascending: false }).limit(60)
  if (error) throw error
  return data.map((row) => toSummary(row))
})

export async function listFeatured(): Promise<ResearchSummary[]> {
  const stored = await attempt('pulso-featured', () => loadFeatured(visibleMode()))
  return stored && stored.length > 0 ? stored : snapshot.research.map(({ id, question, lang, depth, country, state, createdAt, shared }) =>
    ({ id, question, lang, depth, country, state, createdAt, shared }))
}
