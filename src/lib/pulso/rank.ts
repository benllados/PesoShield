import type { Brief } from './contract.ts'

/** Today's story gets 4 points, one from two weeks ago none, and one from a month ago loses 4. */
const FRESH_DAYS = 14
const FRESH_POINTS = 4
/** Taken off for each story already placed about the same firm, or the same country's rules. */
const REPEAT = 2

const LICENCE = /\blicen[cs]e|\bbecomes a bank\b/i
const GRANTED = /\b(?:obtains?|secures?|gains?|receives?|wins?|grant(?:s|ed)|becomes?)\b/i
const ENTRY = /\b(?:acquires?|acquisition|to acquire|enters?|expands? (?:to|into)|opens? in|authori[sz]ed to operate)\b/i
const RATES = /\b(?:interest rates?|rate (?:hike|cut)|inflation)\b/i

/** What happened, from 1 (a product tweak) to 7 (a firm becomes a bank). */
function importance({ kind, category, event, status, headline: { en } }: Brief): number {
  if (kind === 'regulation') return status === 'in_force' || status === 'approved' ? 4 : 3
  if (LICENCE.test(en) && GRANTED.test(en)) return 7
  if (category === 'funding' || event === 'funding') return 4
  if (category === 'expansion' || event === 'expansion' || ENTRY.test(en)) return 4
  if (category === 'regulation' || event === 'regulation' || category === 'macro' || RATES.test(en)) return 3
  return event === 'partnership' || event === 'pricing' || event === 'other' ? 1 : 2
}

/** Up to 2.5 more for who says it, how many do, and whether it is a firm Pulso follows. */
function backing({ sources, company }: Brief): number {
  const direct = sources.some(({ tier }) => tier === 'official' || tier === 'company')
  return (direct ? 1 : 0) + (sources.length > 1 ? 0.5 : 0) + (company ? 1 : 0)
}

function freshness(date: string | null, today: string): number {
  if (!date) return -FRESH_POINTS
  const days = Math.max(0, (Date.parse(today) - Date.parse(date)) / 86_400_000)
  return FRESH_POINTS * Math.max(-1, 1 - days / FRESH_DAYS)
}

export const briefScore = (brief: Brief, today: string) => importance(brief) + backing(brief) + freshness(brief.date, today)

const subject = (brief: Brief) => brief.company ?? (brief.kind === 'regulation' ? `rules:${brief.country}` : null)

/** Most important first. Pure, so it can be tested and runs the same on every page. */
export function rankBriefs(briefs: Brief[], today: string): Brief[] {
  const left = briefs.map((brief) => ({ brief, score: briefScore(brief, today) }))
    .sort((a, b) => b.score - a.score || (b.brief.date ?? '').localeCompare(a.brief.date ?? '') || a.brief.id.localeCompare(b.brief.id))
  const placed = new Map<string, number>()
  const ranked: Brief[] = []
  while (left.length > 0) {
    let best = 0
    const value = ({ brief, score }: (typeof left)[number]) => score - REPEAT * (placed.get(subject(brief) ?? '') ?? 0)
    for (let at = 1; at < left.length; at += 1) if (value(left[at]) > value(left[best])) best = at
    const [{ brief }] = left.splice(best, 1)
    const about = subject(brief)
    if (about) placed.set(about, (placed.get(about) ?? 0) + 1)
    ranked.push(brief)
  }
  return ranked
}
