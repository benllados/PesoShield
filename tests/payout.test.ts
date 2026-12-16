import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comparePayouts, estimateArq, estimateBitso, estimatePrex } from '../src/lib/payout.ts'

/** Round rates so every expected value can be checked by hand. */
const rates = { arq: 1700, bitso: 1750, mep: 1650 }
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} != ${expected}`)

test('ARQ: $3 off, then converted', () => {
  // (1500 - 3) * 1700
  near(estimateArq(1500, 1700).high, 2_544_900)
})

test('Bitso: receiving fee first, then 2.9% of what is left', () => {
  // 1500 - 15 = 1485; less 2.9% = 1441.935; * 1750
  const estimate = estimateBitso(1500, 'ach', 1750)
  near(estimate.high, 2_523_386.25)
  // pessimistic reading: a further 0.6% on conversion
  near(estimate.low, 2_508_245.9325)
})

test('Bitso: a $1,500 payment needs two days under the $1,000 daily limit', () => {
  assert.equal(estimateBitso(1500, 'ach', 1750).days, 2)
  assert.equal(estimateBitso(1000, 'ach', 1750).days, 1)
})

test('Prex: 3.8% end to end replaces the 2% commission, never adds to it', () => {
  // 1485 * 0.98 * 1650 and 1485 * 0.962 * 1650
  const estimate = estimatePrex(1500, 'ach', 1650)
  near(estimate.high, 2_401_245)
  near(estimate.low, 2_357_140.5)
  assert.equal(estimate.steps.filter((s) => s.kind === 'withdraw').length, 1)
})

test('receiving fee has a $1 minimum and is not charged on an existing balance', () => {
  assert.equal(estimateBitso(50, 'ach', 1750).steps[0].usdHigh, 1)
  assert.equal(estimateBitso(1500, 'balance', 1750).steps[0].usdHigh, 0)
})

test('the ranking depends on the amount, not the provider', () => {
  assert.equal(comparePayouts(1500, 'ach', rates).ranked[0].provider, 'arq')
  assert.equal(comparePayouts(50, 'ach', rates).ranked[0].provider, 'bitso')
})

test('ARQ is not ranked from a Payoneer balance, where its cost is unconfirmed', () => {
  const result = comparePayouts(500, 'balance', rates)
  assert.ok(!result.ranked.some((r) => r.provider === 'arq'))
  assert.deepEqual(result.unranked, [{ provider: 'arq', reason: 'feeUnconfirmed' }])
  assert.equal(result.winner, 'bitso')
})

test('near-equal routes have no winner', () => {
  // 1497 * 1690 = 2,529,930, within 1% of Bitso's best reading
  const result = comparePayouts(1500, 'ach', { ...rates, arq: 1690 })
  assert.equal(result.tooClose, true)
  assert.equal(result.winner, null)
})

test('a missing rate removes a route instead of guessing', () => {
  const result = comparePayouts(1500, 'ach', { ...rates, arq: null })
  assert.deepEqual(result.unranked, [{ provider: 'arq', reason: 'noRate' }])
})

test('amounts over the Bitso 30-day limit are not ranked', () => {
  const result = comparePayouts(7000, 'ach', rates)
  assert.ok(result.unranked.some((r) => r.provider === 'bitso' && r.reason === 'aboveLimit'))
})

test('the Payoneer receiving fee can decide the result', () => {
  // ARQ 1497 * 1722 = 2,577,834. Bitso at 0%: 1456.5 * 1758 = 2,560,527 (0.7% apart).
  const live = { arq: 1722, bitso: 1758, mep: 1650 }
  assert.equal(comparePayouts(1500, 'ach', live, 0.01).winner, 'arq')
  assert.equal(comparePayouts(1500, 'ach', live, 0).tooClose, true)
})

test('converting uses the buying price for dollars and the selling price for pesos', async () => {
  const { convert } = await import('../src/lib/convert.ts')
  assert.equal(convert(500, 'USD', { buy: 1600, sell: 1650 }), 800_000)
  assert.equal(convert(825_000, 'ARS', { buy: 1600, sell: 1650 }), 500)
})
