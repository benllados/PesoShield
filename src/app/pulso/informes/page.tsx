import type { Metadata } from 'next'

import { ReportsPage } from '@/components/pulso/ReportsPage'
import { getReport, listReports } from '@/lib/pulso/server/read'

import { mainPoints } from './points'

export const metadata: Metadata = {
  title: 'Informes semanales | Pulso',
  description: 'Un resumen por semana de las fintech en América Latina, con fuentes numeradas.',
}

export const revalidate = 300

export default async function InformesPage() {
  const reports = await listReports()
  const latest = reports[0] ? await getReport(reports[0].slug) : null
  return <ReportsPage reports={reports} points={latest ? mainPoints(latest) : []} />
}
