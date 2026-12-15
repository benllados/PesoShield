import type { Metadata } from 'next'

import { PayoutJourney } from '@/components/journey/PayoutJourney'
import { fetchPayoutRates } from '@/lib/fetch-payout-rates'

export const metadata: Metadata = {
  title: 'De tu cobro a tus planes — PesoShield',
  description:
    'Compará cuántos pesos recibís al cobrar del exterior, cuánto valor conservan y cuántos meses te cubren.',
}

export const revalidate = 300

export default async function CobrarPage() {
  return <PayoutJourney rates={await fetchPayoutRates()} />
}
