import type { Metadata } from 'next'

import { RegulationPage } from '@/components/pulso/RegulationPage'
import { COUNTRIES, REGULATION_STATUS } from '@/lib/pulso/contract'
import { listBriefs } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Regulación | Pulso',
  description: 'Normas, proyectos y consultas públicas sobre fintech en América Latina, con su estado y su fuente oficial.',
}

export default async function RegulacionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { pais, estado } = await searchParams
  const country = COUNTRIES.find((code) => code === pais)
  const status = REGULATION_STATUS.find((code) => code === estado)
  const { briefs } = await listBriefs({ kind: 'regulation', country, limit: 150 })
  return <RegulationPage briefs={status ? briefs.filter((brief) => (brief.status ?? 'unclear') === status) : briefs} country={country ?? null} status={status ?? null} />
}
