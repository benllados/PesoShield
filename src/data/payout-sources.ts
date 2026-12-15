import type { ProviderId, Source } from '@/lib/payout'

/**
 * Every page a published fee was read from, and when. Update checkedOn only
 * after reading the page again.
 */
export const PAYOUT_SOURCES: Record<ProviderId | 'payoneer', Source[]> = {
  arq: [
    {
      label: 'ARQ: US transfers',
      url: 'https://www.arqfinance.com/en-AR/help/articles/how-to-send-and-receive-payments-from-the-us',
      checkedOn: '2026-12-15',
      readVia: 'page',
    },
    {
      label: 'ARQ: sending pesos',
      url: 'https://www.arqfinance.com/en-AR/help/articles/send-argentinian-pesos-ars-via-bank-transfer',
      checkedOn: '2026-12-15',
      readVia: 'page',
    },
  ],
  bitso: [
    {
      label: 'Bitso: Payoneer deposits',
      url: 'https://support.bitso.com/hc/en-us/articles/17537563661460-How-Payoneer-works-with-Bitso',
      checkedOn: '2026-12-15',
      readVia: 'page',
    },
    {
      label: 'Payoneer: Bitso',
      url: 'https://pages.payoneer.com/es/partner/bitso-integration/',
      checkedOn: '2026-12-15',
      readVia: 'page',
    },
  ],
  prex: [
    {
      label: 'Prex: Payoneer',
      url: 'https://www.prexcard.com.ar/payoneer',
      checkedOn: '2026-12-15',
      readVia: 'page',
    },
    {
      label: 'Payoneer: Argentina',
      url: 'https://pages.payoneer.com/es/withdrawal-of-funds/',
      checkedOn: '2026-12-15',
      readVia: 'page',
    },
  ],
  payoneer: [
    {
      label: 'Payoneer: pricing',
      url: 'https://www.payoneer.com/pricing/',
      checkedOn: '2026-12-15',
      readVia: 'excerpt',
    },
  ],
}

/** Published by Payoneer on the Argentina page above, but not comparable. */
export const UNRANKED_PAYONEER_ROUTES = [
  { name: 'Santander Argentina', fee: 0.033, reason: 'paysDollars' },
  { name: 'Belo', fee: 0.04, reason: 'rateUnclear' },
  { name: 'Airtm', fee: 0.05, reason: 'rateUnclear' },
] as const
