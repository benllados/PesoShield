import type { Metadata } from 'next'

import { NewsPage } from '@/components/pulso/NewsPage'
import { CATEGORIES, COUNTRIES } from '@/lib/pulso/contract'
import { listBriefs } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Novedades | Pulso',
  description: 'Noticias de fintech, bancos, pagos y activos digitales en Argentina, México, Brasil, Colombia y Chile.',
}

export default async function NovedadesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { pais, tema } = await searchParams
  // Anything else in the address is ignored, not searched for.
  const country = COUNTRIES.find((code) => code === pais)
  const category = CATEGORIES.find((code) => code === tema)
  const { briefs, updatedAt } = await listBriefs({ country, category, limit: 150 })
  return <NewsPage briefs={briefs} updatedAt={updatedAt} country={country ?? null} category={category ?? null} />
}
