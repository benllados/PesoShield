import type { Metadata } from 'next'

import { ResearchPage } from '@/components/pulso/ResearchPage'
import { getPublicResearch } from '@/lib/pulso/server/read'

// Not for search engines, even when someone shares the link.
export const metadata: Metadata = { title: 'Consulta | Pulso', robots: { index: false, follow: false } }

/** Read on every visit, so an answer stops opening as soon as it is no longer shared. */
export const dynamic = 'force-dynamic'

export default async function ConsultaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ResearchPage key={id} id={id} initial={await getPublicResearch(id)} />
}
