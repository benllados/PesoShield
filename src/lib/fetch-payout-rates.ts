import type { RouteRates } from './payout'

export interface RateReading {
  value: number
  /** When the source says the price was taken. */
  updatedAt: string
}

export type RateReadings = Record<keyof RouteRates, RateReading | null>

async function read(
  url: string,
  pick: (data: unknown) => RateReading | null,
): Promise<RateReading | null> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const reading = pick(await res.json())
    return reading && Number.isFinite(reading.value) && reading.value > 0 ? reading : null
  } catch (error) {
    console.error(`Rate unavailable: ${url}`, error)
    return null
  }
}

/**
 * The price each route actually converts at, as closely as public data allows.
 * A source that fails returns null, and its route is then left out of the
 * ranking. One provider's rate is never substituted for another's.
 */
export async function fetchPayoutRates(): Promise<RateReadings> {
  const [arq, bitso, mep] = await Promise.all([
    // ARQ publishes no public rate, so this is a third-party reading of its app.
    read('https://api.comparadolar.ar/usdc', (data) => {
      const row = (
        data as { slug: string; totalBid: number; stale: boolean; lastSeenAt: string }[]
      ).find((r) => r.slug === 'arq')
      return row && !row.stale ? { value: row.totalBid, updatedAt: row.lastSeenAt } : null
    }),
    // Bitso's own market, from its public API.
    read('https://api.bitso.com/v3/ticker/?book=usd_ars', (data) => {
      const { payload } = data as { payload: { bid: string; created_at: string } }
      return { value: Number(payload.bid), updatedAt: payload.created_at }
    }),
    read('https://dolarapi.com/v1/dolares/bolsa', (data) => {
      const row = data as { compra: number; fechaActualizacion: string }
      return { value: row.compra, updatedAt: row.fechaActualizacion }
    }),
  ])

  return { arq, bitso, mep }
}
