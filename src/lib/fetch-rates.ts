import savedMep from '@/data/mep-history.json'

export interface DolarRate {
  moneda: string
  casa: string
  nombre: string
  compra: number
  venta: number
  fechaActualizacion: string
}

export interface RateDisplay {
  type: string
  label: string
  buy: number
  sell: number
  source: string
  updatedAt: string
}

const RATE_LABELS: Record<string, string> = {
  oficial: 'Dólar Oficial',
  blue: 'Dólar Blue',
  bolsa: 'Dólar MEP (Bolsa)',
  contadoconliqui: 'Dólar CCL',
  tarjeta: 'Dólar Tarjeta',
  mayorista: 'Dólar Mayorista',
  cripto: 'Dólar Cripto',
}

export async function fetchAllRates(): Promise<RateDisplay[]> {
  try {
    const res = await fetch('https://dolarapi.com/v1/dolares', {
      next: { revalidate: 900 }, // 15 min ISR cache
      signal: AbortSignal.timeout(10_000),
    })

    if (!res.ok) {
      throw new Error(`DolarAPI responded with ${res.status}`)
    }

    const data: DolarRate[] = await res.json()

    return data.map((rate) => ({
      type: rate.casa,
      label: RATE_LABELS[rate.casa] || rate.nombre,
      buy: rate.compra,
      sell: rate.venta,
      source: 'dolarapi',
      updatedAt: rate.fechaActualizacion,
    }))
  } catch (error) {
    console.error('DolarAPI fetch failed, trying Bluelytics fallback:', error)
    return fetchBluelyticssFallback()
  }
}

async function fetchBluelyticssFallback(): Promise<RateDisplay[]> {
  try {
    const res = await fetch('https://api.bluelytics.com.ar/v2/latest', {
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`Bluelytics responded with ${res.status}`)

    const data = await res.json()
    const now = new Date().toISOString()

    return [
      {
        type: 'oficial',
        label: 'Dólar Oficial',
        buy: data.oficial.value_buy,
        sell: data.oficial.value_sell,
        source: 'bluelytics',
        updatedAt: now,
      },
      {
        type: 'blue',
        label: 'Dólar Blue',
        buy: data.blue.value_buy,
        sell: data.blue.value_sell,
        source: 'bluelytics',
        updatedAt: now,
      },
    ]
  } catch (error) {
    console.error('Bluelytics fallback also failed:', error)
    return []
  }
}

// ---------- Historical rates ----------

export type RateSeries = 'Oficial' | 'Blue' | 'MEP'

export interface RateHistoryPoint {
  date: string
  source: RateSeries
  sell: number
}

const HISTORY_DAYS = 370

async function getJson<T>(url: string): Promise<T | null> {
  try {
    // These files hold over a decade of data and exceed the fetch cache limit;
    // the page itself is cached instead.
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as T
  } catch (error) {
    console.error(`History unavailable: ${url}`, error)
    return null
  }
}

/**
 * About a year of daily selling prices, oldest first. MEP falls back to the
 * saved copy because its source is often slow; a failed Bluelytics is left out.
 */
export async function fetchRateHistory(): Promise<RateHistoryPoint[]> {
  const [evolution, mep] = await Promise.all([
    getJson<{ date: string; source: string; value_sell: number }[]>(
      'https://api.bluelytics.com.ar/v2/evolution.json',
    ),
    getJson<{ fecha: string; venta: number }[]>(
      'https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa',
    ),
  ])
  const from = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10)

  return [
    ...(evolution ?? [])
      .filter((row) => row.source === 'Oficial' || row.source === 'Blue')
      .map((row) => ({ date: row.date, source: row.source as RateSeries, sell: row.value_sell })),
    ...(mep ?? savedMep).map((row) => ({ date: row.fecha, source: 'MEP' as const, sell: row.venta })),
  ]
    .filter((point) => point.date >= from && point.sell > 0)
    .sort((x, y) => x.date.localeCompare(y.date))
}
