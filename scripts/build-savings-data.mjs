/**
 * Builds src/data/savings-history.json.
 *
 *   node scripts/build-savings-data.mjs
 *
 * The savings comparison reads a committed snapshot instead of calling the
 * source at request time. Fund prices are only published one day at a time, so
 * a live page would need dozens of requests per visit, and a snapshot also
 * means every figure on screen can be traced to a file in the repository.
 *
 * Source: api.argentinadatos.com, an unofficial mirror of public data.
 * Months with no published value stay null. Nothing is interpolated.
 */
import { writeFile } from 'node:fs/promises'

const API = 'https://api.argentinadatos.com/v1'
const FIRST_MONTH = '2022-12'

/** The same fund. It was renamed between September and October 2024. */
const FUND_NAMES = ['MEGAQM Pesos - Clase A', 'Quinquela Pesos - Clase A']

/** How far back from month end to accept a fund price, in days. */
const FUND_LOOKBACK_DAYS = 7

/**
 * Null means the source answered 404: no data for that day. Anything else that
 * goes wrong is retried and then thrown, so a dropped connection can never be
 * recorded as a gap in the data.
 */
async function get(path) {
  let lastError
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(20_000) })
      if (res.ok) return await res.json()
      if (res.status === 404) return null
      lastError = new Error(`${path}: HTTP ${res.status}`)
    } catch (error) {
      lastError = error
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt))
  }
  throw lastError
}

function monthEnd(month) {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m, 0))
}

const iso = (date) => date.toISOString().slice(0, 10)

function monthsBetween(first, last) {
  const months = []
  let [year, month] = first.split('-').map(Number)
  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`
    months.push(key)
    if (key === last) return months
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
}

async function fundAt(month) {
  const end = monthEnd(month)
  for (let back = 0; back <= FUND_LOOKBACK_DAYS; back += 1) {
    const day = new Date(end.getTime() - back * 86_400_000)
    const rows = await get(`finanzas/fci/mercadoDinero/${iso(day).replaceAll('-', '/')}`)
    if (!Array.isArray(rows)) continue
    const row = rows.find((r) => FUND_NAMES.includes(r.fondo) && r.vcp > 0)
    if (row) return { date: iso(day), value: row.vcp }
  }
  return null
}

const inflation = await get('finanzas/indices/inflacion')
const mep = await get('cotizaciones/dolares/bolsa')
if (!inflation || !mep) throw new Error('Inflation or MEP series unavailable')

const inflationByMonth = new Map(inflation.map((r) => [r.fecha.slice(0, 7), r.valor]))
const lastMonth = [...inflationByMonth.keys()].sort().at(-1)

const months = []
for (const month of monthsBetween(FIRST_MONTH, lastMonth)) {
  const end = iso(monthEnd(month))
  const rate = mep.filter((r) => r.fecha <= end && r.fecha.startsWith(month)).at(-1) ?? null
  const fund = await fundAt(month)
  months.push({
    month,
    inflation: inflationByMonth.get(month) ?? null,
    mep: rate ? { date: rate.fecha, buy: rate.compra, sell: rate.venta } : null,
    fund,
  })
  process.stdout.write(`${month} ${fund ? 'ok' : 'no fund price'}\n`)
}

const snapshot = {
  generatedOn: iso(new Date()),
  source: 'https://argentinadatos.com',
  fund: { name: 'MEGAQM Pesos, Clase A', formerName: 'Quinquela Pesos, Clase A' },
  months,
}

await writeFile(
  new URL('../src/data/savings-history.json', import.meta.url),
  `${JSON.stringify(snapshot, null, 1)}\n`,
)
