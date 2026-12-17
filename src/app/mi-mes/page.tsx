import type { Metadata } from 'next'

import { MonthPage } from '@/components/month/MonthPage'

export const metadata: Metadata = {
  title: 'Mi mes',
  description: 'Presupuesto, ingresos y gastos del mes por categoría.',
}

export default function MiMes() {
  return <MonthPage />
}
