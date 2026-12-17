import type { Metadata } from 'next'

import { PayoutJourney } from '@/components/journey/PayoutJourney'
import { fetchPayoutRates } from '@/lib/fetch-payout-rates'

export const metadata: Metadata = {
  title: 'Cobrar',
  description:
    'Compará los pesos que recibís al cobrar del exterior con ARQ, Payoneer a Bitso y Payoneer a Prex. Montos estimados y comisiones con fuente.',
}

export const revalidate = 300

export default async function CobrarPage() {
  return <PayoutJourney rates={await fetchPayoutRates()} />
}
