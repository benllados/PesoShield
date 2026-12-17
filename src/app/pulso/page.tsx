import type { Metadata } from 'next'

import { FrontPage } from '@/components/pulso/FrontPage'
import { COMPANIES } from '@/data/pulso/catalog'
import { dedupeBriefs } from '@/lib/pulso/normalize'
import { rankBriefs } from '@/lib/pulso/rank'
import { getReport, listBriefs, listReports } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Pulso: noticias fintech',
  description: 'Novedades, regulación y empresas fintech de América Latina, con sus fuentes. Gratis.',
}

/** Content changes once a week; five minutes is soon enough to show it. */
export const revalidate = 300

/** One lead and four more. The sections with everything are a tap away. */
const STORIES = 5
const MEASURES = 4
const POINTS = 3
const COMPANY_ROWS = 5

export default async function PulsoFrontPage() {
  const today = new Date().toISOString().slice(0, 10)
  const [news, regulation, companies, [latest]] = await Promise.all([
    listBriefs({ kind: 'news', limit: 60 }),
    listBriefs({ kind: 'regulation', limit: 30 }),
    listBriefs({ kind: 'company', limit: 60 }),
    listReports(),
  ])
  const report = latest ? await getReport(latest.slug) : null

  // Each section leaves out what the ones above it already told.
  const stories = dedupeBriefs(rankBriefs(news.briefs, today)).slice(0, STORIES)
  const measures = dedupeBriefs(rankBriefs(regulation.briefs, today), stories).slice(0, MEASURES)
  const points = dedupeBriefs(rankBriefs(report?.developments ?? [], today), [...stories, ...measures]).slice(0, POINTS)
  const told = [...stories, ...measures, ...points]
  const moves = dedupeBriefs(companies.briefs, told)
  const active = COMPANIES.flatMap((company) => moves.find((brief) => brief.company === company.slug) ?? [])
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, COMPANY_ROWS)

  return (
    <FrontPage
      stories={stories}
      measures={measures}
      report={latest ?? null}
      points={points.length === POINTS ? points : []}
      companies={active}
      updatedAt={news.updatedAt}
    />
  )
}
