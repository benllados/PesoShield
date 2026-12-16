/** When shared updates are due and how a week is put together. Pure, so it can be tested. */
import type { Brief, Report } from '../contract.ts'
import { dedupeBriefs, type ReportText } from '../normalize.ts'

const DAY_MS = 86_400_000
const iso = (time: number) => new Date(time).toISOString().slice(0, 10)

/** ISO week: it belongs to the year its Thursday falls in. */
export function weekSlug(monday: string): string {
  const thursday = new Date(Date.parse(monday) + 3 * DAY_MS)
  const week = 1 + Math.floor((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / DAY_MS / 7)
  return `${thursday.getUTCFullYear()}-w${String(week).padStart(2, '0')}`
}

export interface Week { slug: string; from: string; to: string }

/** A finished week, Monday to Sunday: 1 is the last one, 2 the one before. */
export function finishedWeek(today: string, back = 1): Week {
  const day = Date.parse(today)
  const monday = day - ((new Date(day).getUTCDay() + 6) % 7) * DAY_MS - back * 7 * DAY_MS
  const from = iso(monday)
  return { slug: weekSlug(from), from, to: iso(monday + 6 * DAY_MS) }
}

export interface Attempt { topic: string; refreshed_at: string; problem: string | null }

/**
 * Half a day of slack, as a weekly job never starts at exactly the same second.
 * One that failed is tried again at the next run, but not twice in a day.
 */
export function isDue(last: Attempt | undefined, everyDays: number, now: Date, slower: boolean): boolean {
  if (!last) return true
  const days = (now.getTime() - Date.parse(last.refreshed_at)) / DAY_MS
  return last.problem ? days >= 0.9 : days >= everyDays * (slower ? 2 : 1) - 0.5
}

const WEIGHT = { official: 3, company: 2, press: 2, other: 1 }
const weight = (brief: Brief) => Math.max(...brief.sources.map((source) => WEIGHT[source.tier])) + Math.min(brief.sources.length, 3) / 10

export const briefsOfWeek = (briefs: Brief[], week: Week) =>
  dedupeBriefs(
    briefs
      .filter((brief) => brief.date !== null && brief.date >= week.from && brief.date <= week.to)
      .sort((a, b) => weight(b) - weight(a) || b.date!.localeCompare(a.date!)),
  )

/** The stored briefs of one week, sorted into sections, plus the overview. Every brief appears once. */
export function composeReport(week: Week, briefs: Brief[], text: ReportText, mode: Report['mode'], createdAt: string): Report {
  const funding = briefs.filter((brief) => brief.category === 'funding' || brief.event === 'funding')
  const others = briefs.filter((brief) => !funding.includes(brief))
  const section = (list: Brief[]) => list.slice(0, 15)
  const report = {
    developments: section(others.filter((brief) => brief.kind === 'news')),
    funding: section(funding),
    companies: section(others.filter((brief) => brief.kind === 'company')),
    regulation: section(others.filter((brief) => brief.kind === 'regulation')),
  }
  const shown = Object.values(report).flat()
  const pages = [...shown, ...text.opportunities, { sources: text.overviewSources }].flatMap((part) => part.sources.map((source) => source.url))
  return {
    ...week,
    ...text,
    ...report,
    counts: { developments: shown.length, sources: new Set(pages).size },
    mode,
    createdAt,
  }
}
