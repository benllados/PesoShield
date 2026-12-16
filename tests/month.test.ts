import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

import {
  buildBudgetLines,
  emptyPlan,
  getMonthTotals,
  getPlannedBudget,
  getSpentByCategory,
  savePlannedBudget,
} from '../src/lib/budget.ts'
import { buildMonthlySummary, type SummaryInput } from '../src/lib/monthly-summary.ts'
import { addTransaction, getTransactions, updateTransaction } from '../src/lib/transactions.ts'
import type { Transaction } from '../src/lib/types.ts'

const store = new Map<string, string>()
Object.assign(globalThis, {
  window: globalThis,
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
})
beforeEach(() => store.clear())

const tx = (id: string, change: Partial<Transaction> = {}): Transaction => ({
  id,
  date: '2026-11-10',
  description: '',
  amount: 100,
  type: 'gasto',
  category: 'alimentos',
  ...change,
})

const f = {
  ars: (value: number) => `$${value}`,
  percent: (value: number) => `${Math.round(value * 100)}%`,
  monthName: (key: string) => key,
}

function summary(change: Partial<SummaryInput> = {}) {
  return buildMonthlySummary({
    month: '2026-11',
    previousMonth: '2026-10',
    lines: buildBudgetLines({ ...emptyPlan(), alimentos: 1000, salud: 100 }, {
      ...emptyPlan(),
      alimentos: 900,
      salud: 150,
    }),
    totals: { income: 2000, spent: 1050, available: 950, transactionCount: 4 },
    previous: { income: 2000, spent: 2100, available: -100, transactionCount: 5 },
    today: null,
    daysLeft: 0,
    lang: 'en',
    f,
    ...change,
  })
}

test('a plan saved before housing existed keeps its numbers', () => {
  store.set('pesoshield-budget-planned-v2', JSON.stringify({ '2026-11': { alimentos: 500 } }))
  const plan = getPlannedBudget('2026-11')
  assert.equal(plan.alimentos, 500)
  assert.equal(plan.vivienda, 0)
})

test('the oldest single plan is moved into the month being read', () => {
  store.set('pesoshield-budget-planned', JSON.stringify({ salud: 70 }))
  assert.equal(getPlannedBudget('2026-11').salud, 70)
  assert.equal(store.has('pesoshield-budget-planned'), false)
  assert.equal(getPlannedBudget('2026-11').salud, 70)
})

test('plans are kept per month', () => {
  savePlannedBudget('2026-10', { ...emptyPlan(), vivienda: 10 })
  savePlannedBudget('2026-11', { ...emptyPlan(), vivienda: 20 })
  assert.equal(getPlannedBudget('2026-10').vivienda, 10)
})

test('income counts in totals but never as category spending', () => {
  addTransaction(tx('a', { amount: 300 }))
  addTransaction(tx('b', { type: 'ingreso', category: 'otros', amount: 1000 }))
  addTransaction(tx('c', { date: '2026-10-31', amount: 999 }))
  assert.deepEqual(getMonthTotals('2026-11'), {
    income: 1000,
    spent: 300,
    available: 700,
    transactionCount: 2,
  })
  assert.equal(getSpentByCategory('2026-11').otros, 0)
})

test('editing replaces one movement and leaves the rest', () => {
  addTransaction(tx('a'))
  addTransaction(tx('b'))
  updateTransaction(tx('a', { amount: 250 }))
  assert.deepEqual(getTransactions().map((t) => t.amount), [250, 100])
})

test('summary of a finished month', () => {
  assert.deepEqual(summary(), [
    'You finished 2026-11 with $950 left over.',
    'Food has only $100 left.',
    'Health went over plan by $50.',
    'Your largest category was Food, at 86% of spending.',
    'You spent 50% less than in 2026-10.',
  ])
})

test('pace waits until day 7, and unfinished months are not compared', () => {
  const early = summary({ today: 6, daysLeft: 24 })!
  assert.equal(early[0], 'So far you have $950 left over.')
  assert.ok(!early.some((line) => line.includes('2026-10')))
  // 1050 / 7 * 30 = 4500, rounded to the nearest thousand
  assert.match(summary({ today: 7, daysLeft: 23 })![0], /about \$5000/)
})

test('monthly bills are not multiplied by the pace', () => {
  const spent = { ...emptyPlan(), vivienda: 900_000, alimentos: 150_000 }
  const lines = buildBudgetLines(emptyPlan(), spent)
  const totals = { income: 0, spent: 1_050_000, available: -1_050_000, transactionCount: 4 }
  // 900,000 once, plus 150,000 over 15 days carried to 30
  const [pace] = summary({ lines, totals, today: 15, daysLeft: 15 })!
  assert.match(pace, /about \$1200000 .*housing and utilities once/)
  // Rent alone says nothing about a pace.
  const rentOnly = buildBudgetLines(emptyPlan(), { ...emptyPlan(), vivienda: 900_000 })
  const [none] = summary({
    lines: rentOnly,
    totals: { ...totals, spent: 900_000, available: -900_000 },
    today: 15,
    daysLeft: 15,
  })!
  assert.match(none, /^So far/)
})

test('too few movements give no summary, and a thin month is no baseline', () => {
  const thin = { income: 0, spent: 10, available: -10, transactionCount: 2 }
  assert.equal(summary({ totals: thin }), null)
  assert.ok(!summary({ previous: thin })!.some((line) => line.includes('than in')))
})

test('Spanish summary', () => {
  assert.equal(summary({ lang: 'es' })![0], 'Cerraste 2026-11 con $950 a favor.')
})
