import type { RateReadings } from './fetch-payout-rates'
import type { Format } from './locale'
import type { PayoutEstimate, ProviderId, RouteRates, Unranked } from './payout'
import type { SavingsOption } from './savings'
import type { Transaction } from './types'

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  arq: 'ARQ',
  bitso: 'Payoneer → Bitso',
  prex: 'Payoneer → Prex',
}

export const SAVINGS_NAMES: Record<SavingsOption, { es: string; en: string }> = {
  cash: { es: 'Pesos sin invertir', en: 'Uninvested pesos' },
  fund: { es: 'Fondo en pesos', en: 'Peso fund' },
  mep: { es: 'Dólar MEP', en: 'MEP dollars' },
}

export const RATE_NAMES: Record<string, { es: string; en: string }> = {
  oficial: { es: 'Oficial', en: 'Official' },
  bolsa: { es: 'MEP', en: 'MEP' },
  blue: { es: 'Blue', en: 'Blue' },
}

export const toRouteRates = (rates: RateReadings): RouteRates => ({
  arq: rates.arq?.value ?? null,
  bitso: rates.bitso?.value ?? null,
  mep: rates.mep?.value ?? null,
})

export const UNRANKED_REASONS: Record<Unranked['reason'], { es: string; en: string }> = {
  noRate: {
    es: 'no pudimos obtener su cotización ahora.',
    en: 'we could not get its rate right now.',
  },
  feeUnconfirmed: {
    es: 'no pudimos confirmar cuánto cuesta pasar dólares de Payoneer a ARQ.',
    en: 'we could not confirm the cost of moving dollars from Payoneer to ARQ.',
  },
  belowMinimum: { es: 'el monto es menor al mínimo.', en: 'the amount is below the minimum.' },
  aboveLimit: {
    es: 'el monto supera el límite de 30 días.',
    en: 'the amount is over the 30-day limit.',
  },
}

/**
 * ARQ has one reading, but it rests on a third party's copy of an unpublished
 * rate, so it is rounded to four figures rather than shown to the peso.
 */
export function payoutAmount({ low, high }: PayoutEstimate, f: Format): [string, string?] {
  if (Math.round(low) !== Math.round(high)) return [f.ars(low), `– ${f.number(high)}`]
  return [`≈ ${f.ars(Number(high.toPrecision(4)))}`]
}

/** A payout added from Cobrar is named in the language being read, not the one it was saved in. */
export function movementTitle(movement: Transaction, lang: 'es' | 'en'): string {
  if (movement.pension) {
    const month = new Intl.DateTimeFormat(lang === 'es' ? 'es-AR' : 'en-US', {
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${movement.pension.period}-15`))
    return lang === 'es' ? `Jubilación de ${month}` : `${month} pension`
  }
  if (!movement.payout) return movement.description
  const provider = PROVIDER_NAMES[movement.payout]
  return lang === 'es' ? `Cobro por ${provider} (estimado)` : `Payment via ${provider} (estimate)`
}
