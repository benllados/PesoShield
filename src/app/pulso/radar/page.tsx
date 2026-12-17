import type { Metadata } from 'next'

import { RadarPage } from '@/components/pulso/RadarPage'
import { COUNTRIES } from '@/lib/pulso/contract'
import { listBriefs } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Radar de empresas | Pulso',
  description: 'Inversiones, productos, expansión y alianzas de las principales fintech de América Latina.',
}

export default async function RadarIndexPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { pais } = await searchParams
  const { briefs } = await listBriefs()
  return <RadarPage briefs={briefs.filter((brief) => brief.company)} country={COUNTRIES.find((code) => code === pais) ?? null} />
}
