/**
 * Saves the published flat prices for Buenos Aires city that the home values use.
 * They are asking prices in dollars per square metre, compiled by the BIS from
 * the city's statistics office (IDECBA). Anything missing or odd stops the
 * script and leaves the saved file as it was.
 *
 *   node scripts/build-property-data.mjs
 */
import { writeFile } from 'node:fs/promises'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'

setDefaultAutoSelectFamilyAttemptTimeout(3000)

const OUT = new URL('../src/data/property-benchmarks.json', import.meta.url)

/** The listings provider changed in 2011 and 2015, so older figures don't compare. */
const FIRST = '2015-Q3'
/** The newest quarter already published when this was written. Fewer means a bad answer. */
const AT_LEAST_TO = '2026-Q2'
/** The largest real move between two quarters so far is 11%. */
const MAX_MOVE = 0.15
/** Repeated figures suggest a filled gap. This one is in the source as published. */
const KNOWN_REPEATS = new Set(['caba-flat-2-new 2023-Q1'])

const SERIES = [
  { rooms: 2, isNew: false, key: 'Q.AR.2.8.1.1.1.0' },
  { rooms: 3, isNew: false, key: 'Q.AR.2.S.1.1.1.0' },
  { rooms: 2, isNew: true, key: 'Q.AR.2.8.2.1.1.0' },
  { rooms: 3, isNew: true, key: 'Q.AR.2.S.2.1.1.0' },
]

const KEY_COLUMNS = ['FREQ', 'REF_AREA', 'COVERED_AREA', 'RE_TYPE', 'RE_VINTAGE', 'COMPILING_ORG', 'PRICED_UNIT', 'ADJUST_CODED']

/** Rows of a CSV whose quoted fields may hold commas, quotes and line breaks. */
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') field += char
      else if (text[i + 1] === '"') {
        field += '"'
        i += 1
      } else quoted = false
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''))
      rows.push(row)
      row = []
      field = ''
    } else field += char
  }
  if (quoted) throw new Error('The CSV ends inside a quoted field')
  if (field || row.length > 0) rows.push([...row, field])

  const [header, ...body] = rows
  return body.map((cells) => {
    if (cells.length !== header.length) throw new Error(`A CSV row has ${cells.length} fields, not ${header.length}`)
    return Object.fromEntries(header.map((name, index) => [name, cells[index]]))
  })
}

function nextQuarter(period) {
  const [year, quarter] = period.split('-Q').map(Number)
  return quarter === 4 ? `${year + 1}-Q1` : `${year}-Q${quarter + 1}`
}

function lastDay(period) {
  const [year, quarter] = period.split('-Q').map(Number)
  return new Date(Date.UTC(year, quarter * 3, 0)).toISOString().slice(0, 10)
}

async function build({ rooms, isNew, key }) {
  const id = `caba-flat-${rooms}-${isNew ? 'new' : 'used'}`
  const check = (ok, message) => {
    if (!ok) throw new Error(`${id}: ${message}`)
  }

  const response = await fetch(`https://stats.bis.org/api/v1/data/WS_DPP/${key}?format=csv`, {
    signal: AbortSignal.timeout(60_000),
  })
  check(response.ok, `HTTP ${response.status}`)
  const rows = parseCsv(await response.text())
  check(rows.length > 0, 'no rows')

  const title = new RegExp(`${isNew ? 'new' : 'existing'} ${rooms}[- ]room flats, Buenos Aires city$`)
  for (const row of rows) {
    check(KEY_COLUMNS.map((name) => row[name]).join('.') === key, 'the rows belong to another series')
    check(title.test(row.TITLE_GRP), `unexpected title "${row.TITLE_GRP}"`)
    check(row.UNIT_MEASURE === 'USD' && row.UNIT_MULT === '0', 'not in dollars')
    check(/per square meter \(in US dollars\)/.test(row.MEASURE_DETAIL), 'not a price per square metre')
    check(/^\d{4}-Q[1-4]$/.test(row.TIME_PERIOD), `odd period "${row.TIME_PERIOD}"`)
  }

  const points = rows
    .filter((row) => row.TIME_PERIOD >= FIRST)
    .sort((a, b) => (a.TIME_PERIOD < b.TIME_PERIOD ? -1 : 1))
    .map((row) => {
      check(row.OBS_STATUS === 'A', `${row.TIME_PERIOD} has status "${row.OBS_STATUS}"`)
      check(/^\d+(\.\d+)?$/.test(row.OBS_VALUE) && Number(row.OBS_VALUE) > 0, `${row.TIME_PERIOD} is "${row.OBS_VALUE}"`)
      return { period: row.TIME_PERIOD, end: lastDay(row.TIME_PERIOD), value: Number(row.OBS_VALUE) }
    })

  check(points[0]?.period === FIRST, `starts at ${points[0]?.period}, not ${FIRST}`)
  check(points.at(-1).period >= AT_LEAST_TO, `stops at ${points.at(-1).period}`)
  check(points.at(-1).end < today, `${points.at(-1).period} has not ended`)
  points.slice(1).forEach((point, index) => {
    const before = points[index]
    check(point.period === nextQuarter(before.period), `${before.period} is followed by ${point.period}`)
    check(Math.abs(point.value / before.value - 1) <= MAX_MOVE, `${point.period} jumps from ${before.value} to ${point.value}`)
    check(
      point.value !== before.value || KNOWN_REPEATS.has(`${id} ${point.period}`),
      `${point.period} repeats ${before.value}; check it against the source`,
    )
  })

  const es = `Departamentos ${isNew ? 'a estrenar' : 'usados'} de ${rooms} ambientes`
  const en = `${isNew ? 'New' : 'Used'} ${rooms}-room flats`
  return {
    id,
    name: { es: `${es}, Ciudad de Buenos Aires`, en: `${en}, Buenos Aires city` },
    coverage: {
      es: `${es} en la Ciudad de Buenos Aires. Precio promedio por metro cuadrado.`,
      en: `${en} in Buenos Aires city. Average price per square metre.`,
    },
    currency: 'USD',
    priceType: 'asking',
    source: { name: 'BIS, IDECBA', url: `https://data.bis.org/topics/RPP/BIS,WS_DPP,1.0/${key}` },
    retrievedOn: today,
    points,
  }
}

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
const series = await Promise.all(SERIES.map(build))

await writeFile(OUT, `${JSON.stringify(series)}\n`)
for (const { id, points } of series) {
  console.log(`${id}: ${points.length} quarters, ${points[0].period} to ${points.at(-1).period}, last ${points.at(-1).value}`)
}
