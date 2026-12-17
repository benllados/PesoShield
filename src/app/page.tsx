import { Home } from '@/components/home/Home'
import { fetchPayoutRates } from '@/lib/fetch-payout-rates'
import { fetchAllRates } from '@/lib/fetch-rates'
import { dedupeBriefs } from '@/lib/pulso/normalize'
import { rankBriefs } from '@/lib/pulso/rank'
import { listBriefs } from '@/lib/pulso/server/read'

export const revalidate = 300

/** Pulso must never hold up the payment tools. */
const PULSO_WAIT = 1200

/** Three real headlines, or none when they fail or take too long. */
async function pulsoHeadlines() {
  const read = async () => {
    const { briefs } = await listBriefs({ kind: 'news', limit: 40 })
    const live = briefs.filter(({ mode }) => mode === 'live')
    return dedupeBriefs(rankBriefs(live, new Date().toISOString().slice(0, 10)))
      .slice(0, 3)
      .map(({ id, headline, country, date }) => ({ id, headline, country, date }))
  }
  const late = new Promise<[]>((resolve) => setTimeout(resolve, PULSO_WAIT, []))
  return Promise.race([read().catch(() => []), late])
}

export default async function Inicio() {
  const [payoutRates, dollarRates, headlines] = await Promise.all([fetchPayoutRates(), fetchAllRates(), pulsoHeadlines()])
  return <Home payoutRates={payoutRates} dollarRates={dollarRates} headlines={headlines} />
}
