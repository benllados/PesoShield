import type { Metadata } from 'next'

import { RadarPage } from '@/components/pulso/RadarPage'
import { listBriefs } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Radar de empresas | Pulso',
  description: 'Inversiones, productos, expansión y alianzas de las principales fintech de América Latina.',
}

export const revalidate = 300

export default async function RadarIndexPage() {
  const { briefs } = await listBriefs({ kind: 'company', limit: 150 })
  return <RadarPage briefs={briefs} />
}
