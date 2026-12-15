import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  compareSavings,
  inflationBetween,
  monthsCovered,
  periodRecord,
  type MonthPoint,
} from '../src/lib/savings.ts'

const point = (
  month: string,
  inflation: number | null,
  buy: number,
  sell: number,
  fund: number | null,
): MonthPoint => ({
  month,
  inflation,
  mep: { date: `${month}-28`, buy, sell },
  fund: fund === null ? null : { date: `${month}-28`, value: fund },
})

const points = [
  point('2025-01', 50, 990, 1000, 100),
  point('2025-02', 10, 1090, 1100, 115),
  point('2025-03', 10, 1210, 1220, 121),
]

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`)

test('inflation compounds and excludes the start month', () => {
  near(inflationBetween(points, '2025-01', '2025-03')!, 0.21)
})

test('real values by hand', () => {
  const result = compareSavings(points, 1000, '2025-01', '2025-03')!
  const real = Object.fromEntries(result.results.map((r) => [r.option, r.real]))
  near(real.cash, 1000 / 1.21)
  near(real.fund, 1000) // +21% against 21% inflation
  near(real.mep, 1000) // bought at 1000, sold at 1210
})

test('a missing fund price is reported, not filled in', () => {
  const gap = [point('2025-01', 1, 990, 1000, null), ...points.slice(1)]
  const result = compareSavings(gap, 1000, '2025-01', '2025-03')!
  assert.deepEqual(result.missing, ['fund'])
  assert.equal(result.results.length, 2)
})

test('missing inflation or a reversed period gives no result', () => {
  assert.equal(inflationBetween([points[0], point('2025-02', null, 1, 1, 1)], '2025-01', '2025-02'), null)
  assert.equal(compareSavings(points, 1000, '2025-03', '2025-01'), null)
})

test('months covered', () => {
  assert.equal(monthsCovered(900, 300), 3)
  assert.equal(monthsCovered(900, 0), null)
})

test('the committed snapshot is complete enough to use', () => {
  const data = JSON.parse(
    readFileSync(new URL('../src/data/savings-history.json', import.meta.url), 'utf8'),
  )
  assert.ok(data.months.every((m: MonthPoint) => m.inflation !== null && m.mep))
  const record = periodRecord(data.months)
  assert.ok(record.periods >= 12)
  console.log('12-month record', record)
  console.log(JSON.stringify(compareSavings(data.months, 1_000_000, '2025-10', '2026-10'), null, 1))
})
