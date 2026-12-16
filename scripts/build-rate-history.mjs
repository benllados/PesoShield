/**
 * Saves every daily MEP price since 2018. The site asks the same source for fresh
 * data and uses this copy only when it is too slow to answer.
 *
 *   npm run data:rates
 */
import { writeFile } from 'node:fs/promises'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'

setDefaultAutoSelectFamilyAttemptTimeout(3000)

const SOURCE = 'https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa'
const OUT = new URL('../src/data/mep-history.json', import.meta.url)

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(60_000) })
if (!response.ok) throw new Error(`HTTP ${response.status}`)

const points = (await response.json())
  .filter((row) => row.venta > 0)
  .map((row) => ({ fecha: row.fecha, venta: row.venta }))
if (points.length < 2900) throw new Error(`Only ${points.length} days returned`)

await writeFile(OUT, `${JSON.stringify(points)}\n`)
console.log(`${points.length} days, ${points[0].fecha} to ${points.at(-1).fecha}`)
