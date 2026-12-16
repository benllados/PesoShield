/**
 * Proves the account rules against the running local site and database:
 *   npm run check:accounts
 * Makes two throwaway accounts, tries to cross between them through the site
 * and directly against the database, checks that moving browser data can be
 * retried, then deletes both accounts.
 *
 * Against a deployed site, name it and its database on purpose:
 *   HOSTED=1 SITE=https://… SUPABASE_URL=https://… SUPABASE_ANON_KEY=… npm run check:accounts
 */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const SITE = process.env.SITE ?? 'http://localhost:3020'
const { HOSTED, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env
const env = HOSTED
  ? { SUPABASE_URL, SUPABASE_ANON_KEY }
  : Object.fromEntries(
      readFileSync(new URL('../.env.development.local', import.meta.url), 'utf8')
        .split('\n')
        .filter((line) => /^\w+=/.test(line))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]),
    )
if (!HOSTED) assert.match(env.SUPABASE_URL, /^http:\/\/(127\.0\.0\.1|localhost):/, 'a hosted database needs HOSTED=1')

function person() {
  let cookies = new Map()
  return async (method, path, body, headers = {}) => {
    const response = await fetch(SITE + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(process.env.BYPASS && { 'x-vercel-protection-bypass': process.env.BYPASS }),
        cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
        ...headers,
      },
      body: body && JSON.stringify(body),
    })
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';')
      const at = pair.indexOf('=')
      if (/max-age=0/i.test(line)) cookies.delete(pair.slice(0, at))
      else cookies.set(pair.slice(0, at), pair.slice(at + 1))
      if (pair.includes('session')) assert.match(line, /httponly/i, 'page scripts must not read the session')
    }
    return { status: response.status, data: await response.json() }
  }
}

const direct = (path, { token = env.SUPABASE_ANON_KEY, ...init } = {}) =>
  fetch(`${env.SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json', prefer: 'return=representation' },
  })

const movement = (id, change = {}) => ({ id, date: '2026-11-12', description: 'prueba', amount: 1500.5, type: 'gasto', category: 'salud', ...change })
const bill = (id, change = {}) => ({ id, name: 'Luz', amount: 30000, category: 'servicios', day: 10, since: '2026-11', ...change })
const home = (id, change = {}) => ({
  id, name: 'Casa', area: 'pba', town: '9 de Julio', kind: 'house', rooms: null, isNew: false, benchmark: null,
  valuations: [{ id: 'v1', date: '2026-03-10', amount: 85000, currency: 'USD', source: 'Inmobiliaria' }], ...change,
})
const ok = (text) => console.log(`ok  ${text}`)

const a = person()
const b = person()
const password = randomUUID()
const emails = [randomUUID(), randomUUID()].map((id) => `${id}@example.test`)
assert.equal((await a('POST', '/api/account/sign-up', { name: 'Ana', email: emails[0], password })).status, 200)
assert.equal((await b('POST', '/api/account/sign-up', { name: 'Beto', email: emails[1], password })).status, 200)
const anaId = (await a('GET', '/api/records')).data.user.id
const betoId = (await b('GET', '/api/records')).data.user.id

try {
  const shared = randomUUID()
  assert.equal((await a('POST', '/api/records', { userId: anaId, movements: { save: [movement(shared)] }, plans: [{ month: '2026-11', category: 'salud', planned: 9000 }] })).status, 200)
  let beto = (await b('GET', '/api/records')).data
  assert.deepEqual([beto.movements, beto.plans], [[], {}])
  ok('B sees none of A’s records')

  await b('POST', '/api/records', { userId: betoId, movements: { save: [movement(shared, { amount: 1 })] } })
  assert.equal((await b('POST', '/api/records', { userId: betoId, movements: { remove: [shared] } })).status, 200)
  assert.equal((await a('GET', '/api/records')).data.movements[0].amount, 1500.5)
  ok('B can’t change or delete A’s record, even knowing its id')

  const [billId, homeId] = [randomUUID(), randomUUID()]
  const both = { bills: { save: [bill(billId)] }, properties: { save: [home(homeId)] } }
  const payment = movement(randomUUID(), { bill: { id: billId, month: '2026-11' } })
  assert.equal((await a('POST', '/api/records', { userId: anaId, ...both, movements: { save: [payment] } })).status, 200)
  beto = (await b('GET', '/api/records')).data
  assert.deepEqual([beto.bills, beto.properties], [[], []])
  await b('POST', '/api/records', { userId: betoId, bills: { save: [bill(billId, { amount: 1 })] }, properties: { save: [home(homeId, { name: 'Mía' })] } })
  await b('POST', '/api/records', { userId: betoId, bills: { remove: [billId] }, properties: { remove: [homeId] } })
  const kept = (await a('GET', '/api/records')).data
  assert.deepEqual(kept.bills, [bill(billId)])
  assert.deepEqual(kept.properties, [home(homeId)])
  assert.deepEqual(kept.movements.find((tx) => tx.id === payment.id).bill, payment.bill)
  await a('POST', '/api/records', { userId: anaId, movements: { remove: [payment.id] } })
  assert.equal((await a('POST', '/api/records', { userId: anaId, properties: { save: [{ id: 'x' }] } })).status, 400)
  ok('recurring costs and homes come back exactly as saved, and only to their owner')

  assert.equal((await b('POST', '/api/records', { userId: anaId, movements: { save: [movement(randomUUID())] } })).status, 401)
  assert.equal((await b('DELETE', '/api/account', { userId: anaId })).status, 401)
  ok('B can’t act by claiming A’s id')

  assert.equal((await person()('POST', '/api/records', { userId: anaId, movements: { save: [movement(randomUUID())] } })).status, 401)
  assert.equal((await a('POST', '/api/records', { userId: anaId, movements: { save: [] } }, { origin: 'https://example.com' })).status, 400)
  ok('signed-out and other-site requests are refused')

  const token = (await (await direct('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: emails[1], password }) })).json()).access_token
  assert.ok(token)
  assert.deepEqual(await (await direct('/rest/v1/movements?select=*', { token })).json(), [])
  assert.deepEqual(await (await direct(`/rest/v1/budget_plans?user_id=eq.${anaId}`, { token })).json(), [])
  for (const table of ['bills', 'properties']) {
    assert.deepEqual(await (await direct(`/rest/v1/${table}?user_id=eq.${anaId}`, { token })).json(), [])
    assert.ok([401, 403].includes((await direct(`/rest/v1/${table}?select=*`)).status))
  }
  const forgedHome = await direct('/rest/v1/properties', { token, method: 'POST', body: JSON.stringify({ id: 'z', data: home('z'), user_id: anaId }) })
  assert.equal(forgedHome.status, 403)
  const forged = await direct('/rest/v1/movements', { token, method: 'POST', body: JSON.stringify({ ...movement(randomUUID()), user_id: anaId }) })
  assert.equal(forged.status, 403)
  assert.deepEqual(await (await direct(`/rest/v1/movements?user_id=eq.${anaId}`, { token, method: 'DELETE' })).json(), [])
  const anonymous = await direct('/rest/v1/movements?select=*')
  assert.ok(anonymous.status === 401 || anonymous.status === 403)
  assert.ok((await direct('/rest/v1/rpc/delete_own_account', { method: 'POST', body: '{}' })).status >= 400)
  ok('the database itself refuses all of that without the site in between')

  const browser = {
    userId: anaId,
    movements: [movement(shared, { amount: 7 }), movement(randomUUID()), movement(randomUUID())],
    plans: [{ month: '2026-11', category: 'salud', planned: 1 }, { month: '2026-10', category: 'salud', planned: 5 }],
    bills: [bill(billId, { amount: 5 }), bill(randomUUID())],
    properties: [home(homeId), home(randomUUID())],
  }
  const first = (await a('POST', '/api/records/import', browser)).data
  const again = (await a('POST', '/api/records/import', browser)).data
  assert.deepEqual([first.added, first.different], [5, 3])
  assert.deepEqual([again.added, again.different], [0, 3])
  const ana = (await a('GET', '/api/records')).data
  assert.equal(ana.movements.length, 3)
  assert.equal(ana.movements.find((tx) => tx.id === shared).amount, 1500.5)
  assert.equal(ana.plans['2026-11'].salud, 9000)
  ok('moving browser data adds what is missing, overwrites nothing, and can be retried')

  await b('POST', '/api/records', { userId: betoId, movements: { save: [movement(randomUUID())] } })
  assert.equal((await a('DELETE', '/api/records', { userId: anaId })).status, 200)
  const emptied = (await a('GET', '/api/records')).data
  assert.deepEqual([emptied.movements, emptied.plans, emptied.bills, emptied.properties], [[], {}, [], []])
  beto = (await b('GET', '/api/records')).data
  assert.equal(beto.movements.length, 1)
  ok('deleting A’s records leaves B’s alone')
} finally {
  assert.equal((await a('DELETE', '/api/account', { userId: anaId })).status, 200)
  assert.equal((await b('DELETE', '/api/account', { userId: betoId })).status, 200)
}
assert.equal((await a('GET', '/api/records')).data.user, null)
assert.equal((await person()('POST', '/api/account/sign-in', { email: emails[0], password })).status, 401)
ok('a deleted account is signed out and can’t sign in again')
