import type { Metadata } from 'next'

import { ReportsPage } from '@/components/pulso/ReportsPage'
import { listReports } from '@/lib/pulso/server/read'

export const metadata: Metadata = {
  title: 'Informes semanales | Pulso',
  description: 'Un resumen por semana de las fintech en América Latina, con fuentes numeradas.',
}

export const revalidate = 300

export default async function InformesPage() {
  return <ReportsPage reports={await listReports()} />
}
