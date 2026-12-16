import { Home } from '@/components/home/Home'
import { fetchPayoutRates } from '@/lib/fetch-payout-rates'
import { fetchAllRates } from '@/lib/fetch-rates'

export const revalidate = 300

export default async function Inicio() {
  const [payoutRates, dollarRates] = await Promise.all([fetchPayoutRates(), fetchAllRates()])
  return <Home payoutRates={payoutRates} dollarRates={dollarRates} />
}
