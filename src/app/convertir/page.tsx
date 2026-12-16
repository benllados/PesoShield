import type { Metadata } from 'next'

import { Converter } from '@/components/convert/Converter'
import { fetchAllRates, fetchRateHistory } from '@/lib/fetch-rates'

export const metadata: Metadata = {
  title: 'Convertir',
  description: 'Pasá de dólares a pesos, o de pesos a dólares, con la cotización oficial, MEP y blue.',
}

export const revalidate = 900

export default async function ConvertirPage() {
  const [rates, history] = await Promise.all([fetchAllRates(), fetchRateHistory()])
  return <Converter rates={rates} history={history} />
}
