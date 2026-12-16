import type { Metadata } from 'next'

import { FrontPage } from '@/components/pulso/FrontPage'
import { listBriefs, listFeatured, listReports } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Pulso: noticias fintech',
  description: 'Novedades, regulación y empresas fintech de América Latina, con sus fuentes. Gratis.',
}

/** Content changes once a week; five minutes is soon enough to show it. */
export const revalidate = 300

export default async function PulsoFrontPage() {
  const [news, regulation, companies, reports, featured] = await Promise.all([
    listBriefs({ kind: 'news', limit: 10 }),
    listBriefs({ kind: 'regulation', limit: 6 }),
    listBriefs({ kind: 'company', limit: 60 }),
    listReports(),
    listFeatured(),
  ])
  return (
    <FrontPage
      news={news.briefs}
      regulation={regulation.briefs}
      companies={companies.briefs}
      report={reports[0] ?? null}
      featured={featured}
      updatedAt={news.updatedAt}
    />
  )
}
