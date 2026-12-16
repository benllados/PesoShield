import type { Metadata } from 'next'

import { MonthPage } from '@/components/month/MonthPage'

export const metadata: Metadata = {
  title: 'Mi mes',
  description: 'Armá el presupuesto del mes, anotá lo que entra y sale, y mirá cómo venís.',
}

export default function MiMes() {
  return <MonthPage />
}
