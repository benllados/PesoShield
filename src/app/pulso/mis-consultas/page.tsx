import type { Metadata } from 'next'

import { HistoryPage } from '@/components/pulso/HistoryPage'

export const metadata: Metadata = { title: 'Mis consultas | Pulso', robots: { index: false } }

export default function MisConsultasPage() {
  return <HistoryPage />
}
