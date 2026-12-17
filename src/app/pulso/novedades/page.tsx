import type { Metadata } from 'next'

import { NewsPage } from '@/components/pulso/NewsPage'
import { CATEGORIES, COUNTRIES } from '@/lib/pulso/contract'
import { dedupeBriefs } from '@/lib/pulso/normalize'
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
  const [{ briefs, updatedAt }, ...byKind] = await Promise.all([
    listBriefs({ country, category, limit: 150 }),
    ...(['news', 'regulation', 'company'] as const).map((kind) => listBriefs({ kind, country, category, limit: 150 })),
  ])
  // Two kinds can tell one story. Other pages may link to the telling this list leaves out.
  const shown = new Set(briefs.map(({ id }) => id))
  const toldIn = Object.fromEntries(
    byKind.flatMap((list) => list.briefs).filter(({ id }) => !shown.has(id)).flatMap((brief) => {
      const same = briefs.find((other) => dedupeBriefs([brief], [other]).length === 0)
      return same ? [[brief.id, same.id]] : []
    }),
  )
  return <NewsPage briefs={briefs} toldIn={toldIn} updatedAt={updatedAt} country={country ?? null} category={category ?? null} />
}
