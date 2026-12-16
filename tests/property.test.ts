import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Property, PropertyArea, PropertyKind, RateOn, Valuation } from '../src/lib/property/contract.ts'
import { benchmarksFor, estimate, findSeries, latestValuation, parseProperty } from '../src/lib/property/property.ts'

const TODAY = '2026-12-15'
const noRate: RateOn = () => null

const value = (change: Partial<Valuation> = {}): Valuation => ({
  id: 'v1',
  date: '2023-11-15',
  amount: 100_000,
  currency: 'USD',
  source: 'Tasación',
  ...change,
})
const home = (change: Partial<Property> = {}): Property => ({
  id: 'p1',
  name: 'Depto de Almagro',
  area: 'caba',
  town: 'Almagro',
  kind: 'flat',
  rooms: 2,
  isNew: false,
  benchmark: 'caba-flat-2-used',
  valuations: [value()],
  ...change,
})
const valued = (change: Partial<Valuation>) => home({ valuations: [value(change)] })
const options = (change: Partial<Property>) =>
  benchmarksFor(home(change)).map(({ series, fit }) => `${series.id} ${fit}`)
const reason = (property: Property, rateOn = noRate, today = TODAY) => {
  const result = estimate(property, rateOn, today)
  return result.ok ? 'ok' : result.reason
}
function estimated(property: Property, rateOn = noRate, today = TODAY) {
  const result = estimate(property, rateOn, today)
  assert.ok(result.ok, result.ok ? '' : result.reason)
  return result.estimate
}

test('a dollar valuation moves with the series', () => {
  // 100,000 × 2343.17 / 2095.95 = 111,795.13
  const result = estimated(home())
  assert.equal(result.from.value, 2095.95)
  assert.equal(result.to.value, 2343.17)
  assert.equal(Math.round(result.value), 111_795)
  assert.equal(result.change.toFixed(4), '0.1180')
  assert.equal(result.startRate, null)
  assert.equal(result.startInSeriesCurrency, 100_000)
})

test('a peso valuation uses the rate of its own day', () => {
  // $ 90,000,000 on 10 Feb 2024 at $ 1,200 per dollar = US$ 75,000.
  // Used 3-room flats went from 2009.01 (Q1 2024) to 2159.69 (Q2 2026):
  // 150.68 / 2009.01 = 7.5002%. 75,000 × 1.075002 = 80,625.16.
  const asked: string[] = []
  const rateOn: RateOn = (day) => {
    asked.push(day)
    return { date: '2024-02-09', value: 1200 }
  }
  const result = estimated(
    home({
      rooms: 3,
      benchmark: 'caba-flat-3-used',
      valuations: [value({ date: '2024-02-10', amount: 90_000_000, currency: 'ARS' })],
    }),
    rateOn,
  )
  assert.deepEqual(asked, ['2024-02-10'])
  assert.deepEqual(result.startRate, { date: '2024-02-09', value: 1200 })
  assert.equal(result.startInSeriesCurrency, 75_000)
  assert.equal(result.change.toFixed(6), '0.075002')
  assert.equal(result.value.toFixed(2), '80625.16')
})

test('a peso valuation without a rate is not estimated', () => {
  assert.equal(reason(valued({ currency: 'ARS' })), 'no-rate')
  assert.equal(reason(valued({ currency: 'ARS' }), () => ({ date: '2023-11-15', value: 0 })), 'no-rate')
})

test('the first and last day of a quarter belong to it', () => {
  const from = (date: string) => estimated(valued({ date })).from.period
  assert.equal(from('2023-09-30'), '2023-Q3')
  assert.equal(from('2023-10-01'), '2023-Q4')
  assert.equal(from('2023-12-31'), '2023-Q4')
  assert.equal(from('2024-01-01'), '2024-Q1')
})

test('nothing is estimated outside the published quarters', () => {
  assert.equal(reason(valued({ date: '2015-06-30' })), 'not-covered')
  assert.equal(estimated(valued({ date: '2015-07-01' })).from.period, '2015-Q3')
  assert.equal(estimated(valued({ date: '2026-06-30' })).change, 0)
  assert.equal(reason(valued({ date: '2026-07-01' })), 'too-recent')
})

test('quarters that end after today are not used', () => {
  assert.equal(estimated(home(), noRate, '2024-06-30').to.period, '2024-Q2')
  assert.equal(estimated(home(), noRate, '2024-06-29').to.period, '2024-Q1')
  assert.equal(reason(valued({ date: '2024-05-01' }), noRate, '2024-06-29'), 'too-recent')
})

test('a valuation in a gap is not estimated', () => {
  const { points } = findSeries('caba-flat-2-used')!
  const at = points.findIndex((point) => point.period === '2023-Q4')
  const [removed] = points.splice(at, 1)
  try {
    assert.equal(reason(home()), 'not-covered')
    assert.equal(reason(valued({ date: '2023-08-01' })), 'ok')
  } finally {
    points.splice(at, 0, removed)
  }
})

test('the estimate starts from the latest valuation, in any order', () => {
  const newest = value({ id: 'b', date: '2024-03-01', amount: 110_000 })
  const valuations = [value({ id: 'a', date: '2020-01-01' }), newest, value({ id: 'c', date: '2022-01-01' })]
  assert.equal(latestValuation(home({ valuations })), newest)
  assert.equal(estimated(home({ valuations })).start, newest)
  const sameDay = value({ id: 'd', date: '2024-03-01' })
  assert.equal(latestValuation(home({ valuations: [...valuations, sameDay] })), sameDay)
})

test('only flats in Buenos Aires city have a series', () => {
  const areas: PropertyArea[] = ['caba', 'gba', 'pba', 'other']
  const kinds: PropertyKind[] = ['flat', 'house', 'land', 'other']
  for (const area of areas) {
    for (const kind of kinds) {
      if (area === 'caba' && kind === 'flat') continue
      for (const rooms of [null, 1, 2, 3, 4]) {
        for (const isNew of [false, true]) {
          assert.deepEqual(options({ area, kind, rooms, isNew }), [], `${area} ${kind}`)
          assert.equal(reason(home({ area, kind, rooms, isNew })), 'no-benchmark')
        }
      }
    }
  }
})

test('other sizes are only offered a broader series, with a caution', () => {
  assert.deepEqual(options({ rooms: 1 }), ['caba-flat-2-used broader'])
  assert.deepEqual(options({ rooms: 2 }), ['caba-flat-2-used match'])
  assert.deepEqual(options({ rooms: 3 }), ['caba-flat-3-used match'])
  assert.deepEqual(options({ rooms: 4 }), ['caba-flat-3-used broader'])
  assert.deepEqual(options({ rooms: 7 }), ['caba-flat-3-used broader'])
  assert.deepEqual(options({ rooms: null }), ['caba-flat-2-used broader', 'caba-flat-3-used broader'])
  for (const rooms of [null, 1, 2, 3, 4]) {
    for (const { fit, caution } of benchmarksFor(home({ rooms }))) assert.equal(fit === 'broader', caution !== null)
  }
})

test('new and used flats never mix', () => {
  for (const rooms of [null, 1, 2, 3, 4]) {
    assert.ok(options({ rooms, isNew: true }).every((id) => id.includes('-new ')))
    assert.ok(options({ rooms, isNew: false }).every((id) => id.includes('-used ')))
  }
  assert.equal(reason(home({ isNew: true })), 'no-benchmark')
  assert.equal(reason(home({ isNew: true, benchmark: 'caba-flat-2-new' })), 'ok')
})

test('without a chosen series there is no estimate', () => {
  assert.equal(reason(home({ benchmark: null })), 'no-benchmark')
  assert.equal(reason(home({ benchmark: 'caba-flat-3-used' })), 'no-benchmark')
})

test('the saved series are complete and start in Q3 2015', () => {
  for (const id of ['caba-flat-2-used', 'caba-flat-3-used', 'caba-flat-2-new', 'caba-flat-3-new']) {
    const series = findSeries(id)!
    assert.equal(series.points[0].period, '2015-Q3')
    assert.equal(series.priceType, 'asking')
    const numbers = series.points.map(({ period }) => Number(period.slice(0, 4)) * 4 + Number(period.slice(6)))
    numbers.slice(1).forEach((number, index) => assert.equal(number, numbers[index] + 1))
  }
})

test('a good home comes back the same, in a fixed key order', () => {
  assert.deepEqual(parseProperty(home()), home())
  const shuffled = Object.fromEntries(Object.entries(home()).reverse())
  shuffled.valuations = [Object.fromEntries(Object.entries(value()).reverse())]
  assert.equal(JSON.stringify(parseProperty(shuffled)), JSON.stringify(home()))
})

test('unknown fields are dropped and text is cut', () => {
  const parsed = parseProperty({
    ...home({ name: `  ${'a'.repeat(79)}😀`, town: 'A\u0000lma\ngro\ud800' }),
    admin: true,
    valuations: [{ ...value({ source: 'x'.repeat(5000), amount: 10.005 }), extra: {} }],
  })!
  assert.deepEqual(Object.keys(parsed), Object.keys(home()))
  assert.deepEqual(Object.keys(parsed.valuations[0]), Object.keys(value()))
  assert.equal(parsed.name, 'a'.repeat(79))
  assert.equal(parsed.town, 'A lma gro')
  assert.equal(parsed.valuations[0].source.length, 80)
  assert.equal(parseProperty({ ...home(), town: 5 })?.town, '')
})

test('a home that cannot be trusted is refused', () => {
  const bad: unknown[] = [null, undefined, 'x', 5, [], {}]
  for (const change of [
    { id: '' },
    { id: 7 },
    { id: 'x'.repeat(65) },
    { name: '' },
    { name: ' \n ' },
    { name: {} },
    { area: 'toString' },
    { area: ['caba'] },
    { kind: 'castle' },
    { valuations: undefined },
    { valuations: {} },
    { valuations: [] },
    { valuations: [null] },
    { valuations: [value(), value()] },
    { valuations: Array.from({ length: 201 }, (_, index) => value({ id: `v${index}` })) },
  ]) {
    bad.push({ ...home(), ...change })
  }
  for (const change of [
    { id: null },
    { date: '2026-02-30' },
    { date: '0023-11-15' },
    { date: 20231115 },
    { amount: 0 },
    { amount: 0.001 },
    { amount: -1 },
    { amount: NaN },
    { amount: Infinity },
    { amount: 1e12 },
    { amount: '100' },
    { currency: 'EUR' },
  ]) {
    bad.push({ ...home(), valuations: [value({ id: 'good' }), { ...value(), ...change }] })
  }
  for (const raw of bad) assert.equal(parseProperty(raw), null, JSON.stringify(raw)?.slice(0, 200))
  assert.ok(parseProperty(home({ valuations: Array.from({ length: 200 }, (_, index) => value({ id: `v${index}` })) })))
})

test('rooms, new and the series are kept only where they fit', () => {
  for (const rooms of [0, -1, 2.5, 21, '2', NaN]) assert.equal(parseProperty({ ...home(), rooms })?.rooms, null)
  const house = parseProperty(home({ kind: 'house', isNew: true }))!
  assert.deepEqual([house.rooms, house.isNew, house.benchmark], [null, false, null])
  assert.equal(parseProperty({ ...home(), isNew: 'yes' })?.isNew, false)
  for (const benchmark of ['caba-flat-3-used', 'caba-flat-2-new', '__proto__', 5, ['caba-flat-2-used']]) {
    assert.equal(parseProperty({ ...home(), benchmark })?.benchmark, null)
  }
  assert.equal(parseProperty(home({ area: 'gba' }))?.benchmark, null)
  assert.equal(parseProperty(home({ rooms: 1 }))?.benchmark, 'caba-flat-2-used')
})
