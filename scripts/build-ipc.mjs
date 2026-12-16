/**
 * Saves INDEC's national consumer price index. The site asks the same official
 * source for new months and uses this copy only when it doesn't answer.
 *
 *   npm run data:ipc
 */
import { writeFile } from 'node:fs/promises'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'

setDefaultAutoSelectFamilyAttemptTimeout(3000)

/** "IPC. Nivel General Nacional. Base dic 2016. Mensual." Published by INDEC through datos.gob.ar. */
const SOURCE = 'https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=1000&format=json'

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(60_000) })
if (!response.ok) throw new Error(`HTTP ${response.status}`)
const points = (await response.json()).data
  .filter(([, value]) => value > 0)
  .map(([day, value]) => [day.slice(0, 7), value])
if (points.length < 119 || points[0][0] !== '2016-12' || points[0][1] !== 100) throw new Error('Unexpected series')

await writeFile(new URL('../src/data/ipc.json', import.meta.url), `${JSON.stringify(points)}\n`)
console.log(`${points.length} months, ${points[0][0]} to ${points.at(-1)[0]}`)
