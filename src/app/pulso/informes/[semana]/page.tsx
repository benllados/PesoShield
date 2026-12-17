import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ReportPage } from '@/components/pulso/ReportPage'
import { weekWords } from '@/components/pulso/words'
import { getReport } from '@/lib/pulso/server/read'

import { mainPoints } from '../points'

type Props = { params: Promise<{ semana: string }> }

export const revalidate = 300

const find = async ({ params }: Props) => {
  const { semana } = await params
  return /^\d{4}-w\d{2}$/.test(semana) ? getReport(semana) : null
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const report = await find(props)
  if (!report) return {}
  return { title: `Semana del ${weekWords(report.from, report.to, 'es')} | Pulso`, description: report.overview.es.slice(0, 160) }
}

export default async function InformePage(props: Props) {
  const report = await find(props)
  if (!report) notFound()
  return <ReportPage report={report} points={mainPoints(report)} />
}
