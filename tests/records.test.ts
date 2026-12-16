import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

import { getPlannedBudget, savePlannedBudget } from '../src/lib/budget.ts'
import { draftProblem, emptyDraft, findDuplicate, mismatch, toMovement } from '../src/lib/pension-entry.ts'
import { isDay, parseMovement, parsePlan, sameMovement } from '../src/lib/records.ts'
import { applyPending, diffById, flush, forgetAccount, getList, getState, load, removeItem, saveItem } from '../src/lib/store.ts'
import {
  addTransaction,
  deleteTransaction,
  getBrowserTransactions,
  getTransactions,
  restoreTransaction,
} from '../src/lib/transactions.ts'
import type { Transaction } from '../src/lib/types.ts'

const memory = () => {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}
const local = memory()
const session = memory()
Object.assign(globalThis, { window: globalThis, localStorage: local, sessionStorage: session })

const tx = (id: string, change: Partial<Transaction> = {}): Transaction => ({
  id,
  date: '2026-11-12',
  description: '',
  amount: 1000,
  type: 'gasto',
  category: 'salud',
  ...change,
})
const novemberDraft = {
  ...emptyDraft('2026-11'),
  paymentDate: '2026-11-12',
  gross: 682_480.35,
  deductions: 59_624.41,
  net: 622_855.94,
}

/** A stand-in server holding one account. `down` makes every save fail. */
const server = { user: null as null | { id: string; name: string; email: string }, rows: new Map<string, Transaction>(), down: false, posts: 0, last: null as null | Record<'bills' | 'properties', { save: { id: string }[]; remove: string[] }> }
globalThis.fetch = (async (_url: string, init?: RequestInit) => {
  if (init?.method !== 'POST') {
    return Response.json({ available: true, user: server.user, movements: [...server.rows.values()], plans: {} })
  }
  server.posts += 1
  if (server.down) throw new TypeError('offline')
  const body = JSON.parse(String(init.body))
  if (!server.user || body.userId !== server.user.id) return Response.json({}, { status: 401 })
  server.last = body
  for (const row of body.movements.save) server.rows.set(row.id, row)
  for (const id of body.movements.remove) server.rows.delete(id)
  return Response.json({ ok: true })
}) as typeof fetch

beforeEach(() => {
  forgetAccount()
  local.map.clear()
  session.map.clear()
  Object.assign(server, { user: null, rows: new Map(), down: false, posts: 0 })
})

test('only real days, known fields and sane amounts are stored', () => {
  assert.equal(isDay('2026-02-28'), true)
  assert.equal(isDay('2026-02-30'), false)
  assert.equal(parseMovement({ ...tx('a'), amount: -5 }), null)
  assert.equal(parseMovement({ ...tx('a'), amount: Infinity }), null)
  assert.equal(parseMovement({ ...tx('a'), date: 'hoy' }), null)
  assert.deepEqual(parseMovement({ ...tx('a'), user_id: 'someone-else', extra: 1 }), tx('a'))
  assert.equal(parsePlan({ month: '2026-13', category: 'salud', planned: 1 }), null)
  assert.equal(parsePlan({ month: '2026-12', category: 'salud', planned: 0 })?.planned, 0)
})

test('a pension must hang from income, and empty fields do not make it different', () => {
  const entry = toMovement(novemberDraft, 'p')
  assert.equal(parseMovement({ ...entry, type: 'gasto' }), null)
  assert.ok(sameMovement(entry, { ...entry, payout: undefined }))
  assert.ok(!sameMovement(entry, { ...entry, amount: 1 }))
})

test('only what changed is sent', () => {
  const before = [tx('a'), tx('b'), tx('c')]
  const after = [tx('a'), tx('b', { amount: 5 }), tx('d')]
  assert.deepEqual(diffById(before, after), { b: tx('b', { amount: 5 }), d: tx('d'), c: null })
  const base = { movements: before, plans: {}, bills: [], properties: [] }
  const changes = { movements: diffById(before, after), plans: { '2026-12|salud': 9 }, bills: {}, properties: {} }
  assert.deepEqual(applyPending(base, changes), { ...base, movements: after, plans: { '2026-12': { salud: 9 } } })
})

test('the net is income in the month it was paid, and deductions stay out of spending', () => {
  const entry = toMovement(novemberDraft, 'p')
  assert.equal(entry.type, 'ingreso')
  assert.equal(entry.amount, 622_855.94)
  assert.equal(entry.date, '2026-11-12')
  assert.equal(entry.pension?.deductions, 59_624.41)
})

test('a foreign pension keeps its own currency and counts the pesos received', () => {
  const draft = { ...emptyDraft('2026-11'), paymentDate: '2026-11-12', currency: 'EUR' as const, net: 310.5 }
  assert.deepEqual(draftProblem(draft, '2026-12-15'), { field: 'pesos', kind: 'empty' })
  const entry = toMovement({ ...draft, pesos: 500_000 }, 'p')
  assert.equal(entry.amount, 500_000)
  assert.equal(entry.pension?.net, 310.5)
  assert.equal(entry.pension?.currency, 'EUR')
})

test('the review catches sums that do not add up and payments still to come', () => {
  assert.equal(mismatch(novemberDraft), null)
  assert.equal(Math.round(mismatch({ ...novemberDraft, net: 522_855.94 })!), 622_856)
  assert.deepEqual(draftProblem({ ...novemberDraft, paymentDate: '2026-12-22' }, '2026-12-15'), { field: 'paymentDate', kind: 'future' })
})

test('duplicates: the same statement, the same income by hand, a second pension', () => {
  const entry = toMovement(novemberDraft, 'new')
  assert.equal(findDuplicate(entry, []), null)
  assert.equal(findDuplicate(entry, [{ ...entry, id: 'old' }])?.kind, 'same')
  assert.equal(findDuplicate(entry, [entry]), null, 'editing an entry is not a duplicate of itself')
  assert.equal(findDuplicate(entry, [tx('hand', { type: 'ingreso', amount: 622_856 })])?.kind, 'income')
  assert.equal(findDuplicate(entry, [toMovement({ ...novemberDraft, net: 100_000, gross: 0 }, 'other')])?.kind, 'month')
  assert.equal(findDuplicate(entry, [toMovement({ ...novemberDraft, period: '2026-10', paymentDate: '2026-10-12' }, 'oct')]), null)
})

test('without an account, records stay in the browser and nothing is sent', async () => {
  await load()
  assert.equal(getState().status, 'guest')
  addTransaction(tx('a'))
  savePlannedBudget('2026-11', { ...getPlannedBudget('2026-11'), salud: 50 })
  await flush()
  assert.equal(server.posts, 0)
  assert.equal(getBrowserTransactions().length, 1)
})

test('with an account, records go to the server and not to the browser', async () => {
  server.user = { id: 'u1', name: 'Ana', email: 'ana@example.test' }
  addTransaction(tx('mine-before'))
  await load()
  assert.deepEqual(getTransactions(), [], 'browser records are not mixed in')
  addTransaction(tx('a'))
  assert.equal(await flush(), true)
  assert.deepEqual([...server.rows.keys()], ['a'])
  assert.deepEqual(getBrowserTransactions().map((t) => t.id), ['mine-before'])
})

test('a change made offline is kept and sent later, and survives a reload', async () => {
  server.user = { id: 'u1', name: 'Ana', email: 'ana@example.test' }
  await load()
  server.down = true
  addTransaction(tx('a'))
  assert.equal(await flush(), false)
  assert.equal(getState().saving, 'failed')
  assert.ok(session.map.get('pesoshield-pending')?.includes('"a"'))
  server.down = false
  assert.equal(await flush(), true)
  assert.deepEqual([...server.rows.keys()], ['a'])
  assert.equal(session.map.has('pesoshield-pending'), false)
})

test("one person's unsent changes never reach the next person's account", async () => {
  server.user = { id: 'u1', name: 'Ana', email: 'ana@example.test' }
  await load()
  addTransaction(tx('anas'))
  server.user = { id: 'u2', name: 'Beto', email: 'beto@example.test' }
  assert.equal(await flush(), false)
  assert.equal(getState().saving, 'signed-out')
  await load()
  assert.equal(getState().user?.id, 'u2')
  assert.deepEqual(getTransactions(), [])
  await flush()
  assert.equal(server.rows.size, 0)
})

test('undo puts back one movement without touching ones added elsewhere', async () => {
  server.user = { id: 'u1', name: 'Ana', email: 'ana@example.test' }
  server.rows.set('a', tx('a'))
  await load()
  deleteTransaction('a')
  await flush()
  server.rows.set('from-phone', tx('from-phone'))
  await load()
  restoreTransaction('a', tx('a'))
  await flush()
  assert.deepEqual([...server.rows.keys()].sort(), ['a', 'from-phone'])
})

test('saving twice in a row adds one movement, with or without an account', async () => {
  addTransaction(tx('a'))
  addTransaction(tx('a'))
  assert.equal(getTransactions().length, 1)
  server.user = { id: 'u1', name: 'Ana', email: 'ana@example.test' }
  await load()
  addTransaction(tx('b'))
  addTransaction(tx('b'))
  assert.equal(getTransactions().length, 1)
})

test('bills and homes follow the same rules: browser without an account, server with one', async () => {
  const bill = { id: 'luz', name: 'Luz', amount: 30_000, category: 'servicios' as const, day: 10, since: '2026-11' }
  const home = {
    id: 'casa', name: 'Casa', area: 'pba' as const, town: '9 de Julio', kind: 'house' as const, rooms: null, isNew: false, benchmark: null,
    valuations: [{ id: 'v', date: '2026-03-10', amount: 85_000, currency: 'USD' as const, source: '' }],
  }
  await load()
  saveItem('bills', bill)
  saveItem('properties', home)
  await flush()
  assert.equal(server.posts, 0)
  assert.deepEqual([getList('bills'), getList('properties')], [[bill], [home]])

  server.user = { id: 'u1', name: 'Ana', email: 'ana@example.test' }
  await load()
  assert.deepEqual([getList('bills'), getList('properties')], [[], []], 'browser records are not mixed in')
  saveItem('bills', bill)
  saveItem('bills', { ...bill, amount: 34_500 })
  saveItem('properties', home)
  removeItem('properties', 'casa')
  assert.equal(await flush(), true)
  assert.deepEqual(getList('bills').map((item) => item.amount), [34_500], 'saving again replaces it')
  assert.deepEqual(server.last?.bills.save, [{ ...bill, amount: 34_500 }])
  assert.deepEqual(server.last?.properties.remove, ['casa'])
})
