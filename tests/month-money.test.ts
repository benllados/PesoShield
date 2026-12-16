import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { billsFor, dueDate, stillToPay } from '../src/lib/bills.ts'
import { convert } from '../src/lib/convert.ts'
import { pensionIn, priceChange, purchasingPower } from '../src/lib/purchasing-power.ts'
import { parseBill, parseMovement } from '../src/lib/records.ts'
import { valueOn, type Series } from '../src/lib/series.ts'
import type { Bill, PensionDetails, Transaction } from '../src/lib/types.ts'

const ipc: Series = JSON.parse(readFileSync(new URL('../src/data/ipc.json', import.meta.url), 'utf8'))
const bill: Bill = { id: 'luz', name: 'Luz', amount: 30_000, category: 'servicios', day: 31, since: '2026-10' }
const paid: Transaction = {
  id: 'p', date: '2026-12-02', description: 'Luz', amount: 34_500, type: 'gasto', category: 'servicios',
  bill: { id: 'luz', month: '2026-11' },
}
const pension = (date: string, net: number, change: Partial<PensionDetails> = {}, amount = net): Transaction => ({
  id: date + net, date, description: '', amount, type: 'ingreso', category: 'otros',
  pension: { period: date.slice(0, 7), currency: 'ARS', net, gross: null, deductions: null, aguinaldo: null, bonus: null, ...change },
})

test('a bill is due on the last day of months that are too short', () => {
  assert.equal(dueDate(bill, '2026-02'), '2026-02-28')
  assert.equal(dueDate(bill, '2028-02'), '2028-02-29')
  assert.equal(dueDate(bill, '2026-12'), '2026-12-31')
})

test('a bill counts for the month it was for, even when paid the month after', () => {
  const [november] = billsFor('2026-11', [bill], [paid], '2026-12-15')
  const [december] = billsFor('2026-12', [bill], [paid], '2026-12-15')
  assert.equal(november.state, 'paid')
  assert.equal(december.state, 'due')
  assert.equal(stillToPay([november]), 0)
  assert.equal(stillToPay([december]), 30_000)
})

test('bills start when they were added, turn late, and unpaid ones come first', () => {
  assert.equal(billsFor('2026-09', [bill], [], '2026-12-15').length, 0)
  assert.equal(billsFor('2026-11', [bill], [], '2026-12-15')[0].state, 'late')
  const rent: Bill = { ...bill, id: 'alq', day: 5 }
  const order = billsFor('2026-12', [rent, bill], [{ ...paid, bill: { id: 'alq', month: '2026-12' } }], '2026-12-15')
  assert.deepEqual(order.map((item) => item.bill.id), ['luz', 'alq'])
})

test('bills and payments are checked before they are stored', () => {
  assert.deepEqual(parseBill({ ...bill, extra: 1 }), bill)
  assert.equal(parseBill({ ...bill, day: 32 }), null)
  assert.equal(parseBill({ ...bill, name: ' ' }), null)
  assert.deepEqual(parseMovement(paid)?.bill, paid.bill)
  assert.equal(parseMovement({ ...paid, type: 'ingreso' }), null)
})

test('a rate is the last one on or before the day, and never from across a gap', () => {
  const mep: Series = [['2026-11-13', 1500], ['2026-11-16', 1520]]
  assert.deepEqual(valueOn(mep, '2026-11-15'), { date: '2026-11-13', value: 1500 })
  assert.deepEqual(valueOn(mep, '2026-11-16'), { date: '2026-11-16', value: 1520 })
  assert.equal(valueOn(mep, '2026-11-12'), null)
  assert.equal(valueOn(mep, '2026-12-01'), null)
  // 677,480.35 / 1,520 = 445.71
  assert.equal(convert(677_480.35, 'ARS', { buy: 1520, sell: 1520 }).toFixed(2), '445.71')
})

/*
 * By hand, from INDEC's national index: October 2025 is 9603.8623 and October
 * 2026 is 12785.9321, so prices rose by a factor of 1.3313. A pension of 400,000 then
 * needs 400,000 × factor now, and 500,000 now buys 500,000 ÷ that.
 */
test('purchasing power matches a calculation by hand', () => {
  const before = ipc.find(([month]) => month === '2025-10')![1]
  const after = ipc.find(([month]) => month === '2026-10')![1]
  const prices = priceChange(ipc, '2025-10', '2026-10')!
  assert.equal(prices.factor.toFixed(4), '1.3313')
  assert.equal(prices.factor, after / before)
  const power = purchasingPower(500_000, 400_000, prices)
  assert.equal(Math.round(power.needed), 532_533)
  assert.equal(power.kept.toFixed(4), '0.9389')
})

test('an unpublished month uses the latest one and says so; gaps give nothing', () => {
  assert.deepEqual(
    (({ to, behind }) => ({ to, behind }))(priceChange(ipc, '2026-03', '2026-12')!),
    { to: '2026-10', behind: true },
  )
  assert.equal(priceChange(ipc, '2016-11', '2026-10'), null, 'before the series')
  assert.equal(priceChange(ipc, '2026-11', '2026-12'), null, 'both unpublished')
  assert.equal(priceChange(ipc.filter(([m]) => m !== '2026-03'), '2026-03', '2026-10'), null, 'a gap')
})

test('aguinaldo and bonuses do not pass for a raise', () => {
  // Gross 668,125.60 = pension 398,750.40 + aguinaldo 199,375.20 + bonus 70,000.
  // Deductions are 3% of the first two, so the pension alone is 398,750.40 × 0.97 = 386,787.89.
  const june = pension('2026-06-09', 650_181.83, { gross: 668_125.6, deductions: 17_943.77, aguinaldo: 199_375.2, bonus: 70_000 })
  const plain = pensionIn('2026-06', [june])!
  assert.equal(plain.regular.toFixed(2), '386787.89')
  assert.equal(plain.total, 650_181.83)
  assert.equal(plain.approximate, true)
  assert.equal(pensionIn('2026-06', [june], { withBonus: true })!.regular.toFixed(2), '456787.89')
  assert.equal(pensionIn('2026-07', [june]), null)
})

test('two pensions add up, and one in euros counts the pesos it brought in', () => {
  const month = pensionIn('2026-11', [
    pension('2026-11-12', 400_000),
    pension('2026-11-20', 310, { currency: 'EUR', bonus: 31 }, 620_000),
  ])!
  assert.equal(month.count, 2)
  assert.equal(month.regular, 400_000 + 558_000)
})
