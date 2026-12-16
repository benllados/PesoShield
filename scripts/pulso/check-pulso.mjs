/**
 * Proves Pulso's rules against the running local site and database:
 *   npm run check:pulso
 * The site must run in fixture mode (PULSO_MODE=fixture), where searches are
 * free examples; this stops at once if it doesn't. Makes two throwaway
 * accounts and deletes them and everything they asked at the end.
 */
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'

import { db, env, SITE } from './env.mjs'

assert.match(SITE, /^http:\/\/(127\.0\.0\.1|localhost):/, 'this check only runs against a local site')
assert.match(env.SUPABASE_URL, /^http:\/\/(127\.0\.0\.1|localhost):/, 'this check only runs against a local database')

function person() {
  const cookies = new Map()
  // Its own address, so that earlier runs today don't use up this network's searches.
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`
  return async (method, path, body, headers = {}) => {
    const response = await fetch(SITE + path, {
      method,
      headers: {
        origin: SITE,
        'content-type': 'application/json',
        'x-real-ip': ip,
        'user-agent': 'Mozilla/5.0 (check)',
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
    }
    const text = await response.text()
    return { status: response.status, data: text ? JSON.parse(text) : null }
  }
}

const ok = (text) => console.log(`ok  ${text}`)
async function rows(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

// Numbers in the questions make them new on every run.
const run = randomInt(100, 999)
let asked = 0
const question = (text = '¿Qué cambió en los pagos con QR?') => ({ question: `${text} Prueba ${run} ${++asked}`, lang: 'es', depth: 'standard', country: null })
const FAKE_MONTH = '2099-01'

const a = person()
const b = person()
const visitor = person()
const me = async (who) => (await who('GET', '/api/pulso/me')).data

const start = await me(visitor)
assert.equal(start.mode, 'fixture', 'the site must run with PULSO_MODE=fixture, or this would spend credits')
assert.deepEqual([start.signedIn, start.allowance, start.history], [false, null, []])
assert.notEqual(start.service, 'off')
assert.equal((await visitor('POST', '/api/pulso/research', question())).status, 401)
ok('signed out: the service answers, and searching is refused')

const password = randomUUID()
const emails = [randomUUID(), randomUUID()].map((id) => `${id}@example.test`)
assert.equal((await a('POST', '/api/account/sign-up', { name: 'Ana', email: emails[0], password })).status, 200)
assert.equal((await b('POST', '/api/account/sign-up', { name: 'Beto', email: emails[1], password })).status, 200)
const anaId = (await a('GET', '/api/records')).data.user.id
const betoId = (await b('GET', '/api/records')).data.user.id

const usageOf = (userId) => rows(db.from('pulso_usage').select('*').eq('user_id', userId).neq('month', FAKE_MONTH))
/** Lets more searches through the limit per minute. */
const waitAMinute = async () => {
  for (const id of [anaId, betoId]) await rows(db.from('pulso_usage').update({ at: new Date(Date.now() - 120_000).toISOString() }).eq('user_id', id).select('id'))
}
const search = async (who, body) => {
  await waitAMinute()
  return who('POST', '/api/pulso/research', body)
}
const researchIds = new Set()
const usageIds = new Set()
const eventMark = `check/${randomUUID()}`
let deleted = false

try {
  for (const text of ['Deudas de ana@example.com en el banco', 'Deudas del CUIT 20-12345678-6 en el BCRA', 'Me cobraron en la tarjeta 4509 9535 6623 3704']) {
    const { status, data } = await a('POST', '/api/pulso/research', { ...question(), question: text })
    assert.deepEqual([status, data], [400, { error: 'personal' }])
  }
  for (const change of [{ question: 'corta' }, { question: 'x'.repeat(301) }, { lang: 'pt' }, { depth: 'max' }, { country: 'us' }]) {
    assert.deepEqual((await a('POST', '/api/pulso/research', { ...question(), ...change })).data, { error: 'invalid' })
  }
  assert.deepEqual(await usageOf(anaId), [])
  ok('personal data and bad questions are refused before anything is stored')

  const other = { origin: 'https://example.com' }
  assert.equal((await a('POST', '/api/pulso/research', question(), other)).status, 400)
  assert.deepEqual(await usageOf(anaId), [])

  const first = question()
  const { status, data } = await search(a, first)
  assert.equal(status, 200)
  assert.deepEqual([data.cached, data.research.state, data.research.mode, data.research.question], [false, 'ready', 'fixture', first.question])
  const { id, result } = data.research
  researchIds.add(id)
  assert.ok(result.findings.length > 0 && result.findings.every((finding) => finding.citations.length > 0 && finding.citations.every((at) => result.sources[at])))
  assert.ok(!JSON.stringify(data).includes(anaId))
  let usage = await usageOf(anaId)
  assert.deepEqual(usage.map((row) => [row.state, row.ok, row.kind, Number(row.actual)]), [['settled', true, 'standard', 0]])
  assert.match(usage[0].network, /^[\da-f]{64}$/)
  ok('a search is answered with sources and recorded once')

  const again = await search(a, { ...first, question: first.question.toUpperCase().replace('¿', '') })
  assert.deepEqual([again.status, again.data.cached, again.data.research.id], [200, true, id])
  const betos = await search(b, first)
  assert.deepEqual([betos.status, betos.data.cached, betos.data.research.id], [200, true, id])
  assert.deepEqual([(await usageOf(anaId)).length, (await usageOf(betoId)).length], [1, 0])
  assert.equal((await me(b)).allowance.standard.used, 0)
  assert.equal((await me(b)).history.length, 1)
  ok('asking it again, or someone else asking it, costs nothing and uses no search')

  const same = question()
  await waitAMinute()
  const answers = await Promise.all([a, b, a, b, a, b].map((who) => who('POST', '/api/pulso/research', same)))
  assert.ok(answers.every((answer) => answer.status === 200 || answer.status === 202), JSON.stringify(answers.map((answer) => [answer.status, answer.data.error])))
  const shared = new Set(answers.map((answer) => answer.data.research.id))
  assert.equal(shared.size, 1)
  const [sharedId] = shared
  researchIds.add(sharedId)
  assert.equal((await rows(db.from('pulso_usage').select('id').eq('research_id', sharedId))).length, 1)
  assert.equal(answers.filter((answer) => !answer.data.cached).length, 1)
  for (const who of [a, b]) {
    const opened = (await who('GET', `/api/pulso/research/${sharedId}`)).data
    assert.deepEqual([opened.research.state, opened.mine], ['ready', true])
  }
  ok('six identical questions at once make exactly one search')

  const before = (await me(a)).allowance.standard.used
  const failing = question('Esto va a simular falla en la búsqueda.')
  assert.deepEqual((await search(a, failing)).data, { error: 'unavailable' })
  assert.equal((await me(a)).allowance.standard.used, before)
  ok('a search that fails uses none of a person’s searches')

  const own = question()
  const { research } = (await search(a, own)).data
  researchIds.add(research.id)
  const path = `/api/pulso/research/${research.id}`
  for (const [method, body] of [['GET'], ['PATCH', { shared: true }], ['DELETE']]) assert.equal((await b(method, path, body)).status, 404, method)
  assert.equal((await visitor('GET', path)).status, 404)
  assert.equal((await visitor('PATCH', path, { shared: true })).status, 401)
  assert.equal((await visitor('DELETE', path)).status, 401)
  assert.deepEqual((await a('GET', path)).data.mine, true)
  for (const bad of [randomUUID(), 'x', `${research.id}'`]) assert.equal((await a('GET', `/api/pulso/research/${bad}`)).status, 404)
  ok('B can’t open, share or delete what only A asked, and can’t tell it exists')

  assert.equal((await a('PATCH', path, { shared: true }, other)).status, 400)
  assert.equal((await a('DELETE', path, undefined, other)).status, 400)
  assert.equal((await a('PATCH', path, { shared: 'yes' })).status, 400)
  assert.equal((await visitor('GET', path)).status, 404)
  ok('requests from other sites are refused')

  assert.equal((await a('PATCH', path, { shared: true })).status, 200)
  const opened = await visitor('GET', path)
  assert.deepEqual([opened.status, opened.data.mine, opened.data.research.shared], [200, false, true])
  assert.equal((await b('PATCH', path, { shared: false })).status, 404)
  assert.equal((await a('PATCH', path, { shared: false })).status, 200)
  assert.equal((await visitor('GET', path)).status, 404)
  await a('PATCH', path, { shared: true })
  assert.equal((await a('DELETE', path)).status, 200)
  assert.deepEqual([(await a('GET', path)).status, (await visitor('GET', path)).status], [404, 404])
  assert.deepEqual(await rows(db.from('pulso_research').select('id').eq('id', research.id)), [])
  assert.deepEqual(await rows(db.from('pulso_usage').select('id').eq('research_id', research.id)), [])
  ok('a shared link opens signed out, and closes when unshared or deleted; the question goes with it')

  // The same question, asked by two people: each one's sharing is their own.
  const both = `/api/pulso/research/${id}`
  assert.equal((await a('PATCH', both, { shared: true })).status, 200)
  assert.equal((await b('GET', both)).data.research.shared, false)
  assert.equal((await b('PATCH', both, { shared: false })).status, 200)
  assert.equal((await visitor('GET', both)).status, 200)
  assert.equal((await a('DELETE', both)).status, 200)
  assert.equal((await visitor('GET', both)).status, 404)
  assert.equal((await b('GET', both)).data.mine, true)
  assert.deepEqual(await rows(db.from('pulso_usage').select('id').eq('user_id', anaId).eq('research_id', id)), [])
  ok('B can’t close A’s link, and A deleting it closes it even though B asked the same')

  const { limit, used } = (await me(a)).allowance.standard
  const month = new Date().toISOString().slice(0, 7)
  await rows(db.from('pulso_usage').insert(Array.from({ length: limit - used - 1 }, () => (
    { month, kind: 'standard', user_id: anaId, estimated: 0, actual: 0, state: 'settled', ok: true, at: new Date(Date.now() - 120_000).toISOString() }
  ))).select('id'))
  const last = await search(a, question())
  assert.equal(last.status, 200)
  researchIds.add(last.data.research.id)
  const over = await search(a, question())
  assert.deepEqual([over.status, over.data], [429, { error: 'quota' }])
  assert.equal((await search(a, first)).data.cached, true)
  assert.deepEqual((await me(a)).allowance.standard, { used: limit, limit })
  ok(`search ${limit} of the month works, ${limit + 1} is refused, and saved answers still open`)

  const limits = { monthly: 0.05, sharedReserve: 0.015, daily: 1, perNetworkDaily: 1000, perMinute: 1000, tiers: [{ upTo: 1, standard: 1000, deep: 1000 }] }
  const begin = (p_user, at) => rows(db.rpc('pulso_begin', {
    p_user, p_network: 'check', p_key: randomUUID().replaceAll('-', '').repeat(2), p_question: `Presupuesto de prueba ${run} ${at}`, p_lang: 'es', p_depth: 'standard',
    p_country: null, p_mode: 'fixture', p_estimate: 0.007, p_month: FAKE_MONTH, p_limits: limits,
  }))
  const failed = (count) => rows(db.from('pulso_usage').insert(Array.from({ length: count }, () => (
    { month: FAKE_MONTH, kind: 'deep', user_id: anaId, estimated: 0, actual: 0, state: 'settled', ok: false }))).select('id'))
  const deepUsed = () => rows(db.rpc('pulso_used', { p_user: anaId, p_month: FAKE_MONTH, p_kind: 'deep' }))
  await failed(3)
  assert.equal(await deepUsed(), 0)
  await failed(2)
  assert.equal(await deepUsed(), 2)
  ok('three charged failures a month are free, and the rest count')

  const begun = await Promise.all(Array.from({ length: 20 }, (_, at) => begin(at % 2 ? anaId : betoId, at)))
  for (const one of begun) if (one.id) researchIds.add(one.id)
  assert.deepEqual([begun.filter((one) => one.state === 'started').length, begun.filter((one) => one.reason === 'paused').length], [5, 15])
  const reserved = await Promise.all(Array.from({ length: 10 }, () => rows(db.rpc('pulso_reserve', { p_kind: 'shared', p_topic: 'check', p_estimate: 0.007, p_month: FAKE_MONTH, p_monthly: 0.05 }))))
  assert.equal(reserved.filter(Boolean).length, 2)
  assert.ok(Number(await rows(db.rpc('pulso_spent', { p_month: FAKE_MONTH }))) <= 0.05)
  ok('twenty searches at once can’t pass the budget, and people can’t use the part kept for shared updates')

  const signIn = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: env.SUPABASE_ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: emails[1], password }),
  })
  const token = (await signIn.json()).access_token
  assert.ok(token)
  const direct = (path, bearer, body, method = body ? 'POST' : 'GET') => fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    method, headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${bearer}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
  })
  const calls = {
    pulso_spent: { p_month: month }, pulso_tier: { p_month: month, p_limits: limits }, pulso_used: { p_user: anaId, p_month: month, p_kind: 'standard' },
    pulso_begin: { p_user: betoId, p_network: 'x', p_key: 'a'.repeat(64), p_question: 'x', p_lang: 'es', p_depth: 'standard', p_country: null, p_mode: 'live', p_estimate: 0, p_month: month, p_limits: limits },
    pulso_reserve: { p_kind: 'shared', p_topic: 'x', p_estimate: 0, p_month: month, p_monthly: 1 },
    pulso_settle: { p_usage: usage[0].id, p_charged: false, p_actual: 0, p_ok: true, p_problem: null, p_latency: 0 },
  }
  for (const [role, bearer] of [['anon', env.SUPABASE_ANON_KEY], ['authenticated', token]]) {
    const refused = async (response, what) => assert.ok([401, 403].includes((await response).status), `${role} ${what}`)
    for (const table of ['pulso_research', 'pulso_history', 'pulso_usage', 'pulso_briefs', 'pulso_topics', 'pulso_reports', 'pulso_events']) {
      await refused(direct(`${table}?select=*`, bearer), `reads ${table}`)
      await refused(direct(table, bearer, {}), `writes ${table}`)
      const column = { pulso_history: 'user_id', pulso_topics: 'topic', pulso_reports: 'slug' }[table] ?? 'id'
      await refused(direct(`${table}?${column}=not.is.null`, bearer, undefined, 'DELETE'), `deletes ${table}`)
    }
    for (const [name, args] of Object.entries(calls)) await refused(direct(`rpc/${name}`, bearer, args), `calls ${name}`)
  }
  ok('the database refuses every Pulso table and function to visitors and to signed-in people')

  for (const headers of [{}, { authorization: 'Bearer wrong' }, { authorization: 'Bearer undefined' }, { authorization: 'Bearer ' }]) {
    assert.equal((await visitor('GET', '/api/pulso/refresh?topic=x', undefined, headers)).status, 401)
  }
  assert.equal((await visitor('GET', '/api/pulso/refresh?topic=no-such-topic', undefined, { authorization: `Bearer ${env.CRON_SECRET}` })).status, 404)
  ok('the scheduled update needs its secret')

  for (const body of [{ name: 'view', detail: eventMark }, { name: 'view', detail: '¿Pregunta de Ana?' }, { name: 'nope' }, null]) {
    assert.equal((await visitor('POST', '/api/pulso/event', body)).status, 204)
  }
  assert.equal((await visitor('POST', '/api/pulso/event', { name: 'view', detail: eventMark }, { 'user-agent': 'Googlebot/2.1' })).status, 204)
  assert.equal((await visitor('POST', '/api/pulso/event', { name: 'view', detail: eventMark }, { origin: 'null' })).status, 204)
  const events = await rows(db.from('pulso_events').select('*').eq('detail', eventMark))
  assert.equal(events.length, 1)
  assert.match(events[0].visitor, /^[\da-f]{64}$/)
  const all = await rows(db.from('pulso_events').select('detail').eq('visitor', events[0].visitor))
  assert.deepEqual(all.map((event) => event.detail).sort(), [eventMark, null].sort())
  await rows(db.from('pulso_events').delete().eq('visitor', events[0].visitor).select('id'))
  ok('use is counted without bots, addresses or free text')

  usage = await usageOf(anaId)
  for (const row of usage) usageIds.add(row.id)
  const kept = question()
  await rows(db.from('pulso_usage').delete().eq('user_id', betoId).neq('month', FAKE_MONTH).select('id'))
  const betosOwn = (await search(b, kept)).data.research
  researchIds.add(betosOwn.id)
  await b('PATCH', `/api/pulso/research/${betosOwn.id}`, { shared: true })
  for (const row of await usageOf(betoId)) usageIds.add(row.id)
  assert.equal((await a('DELETE', '/api/account', { userId: anaId })).status, 200)
  assert.equal((await b('DELETE', '/api/account', { userId: betoId })).status, 200)
  deleted = true
  assert.deepEqual(await rows(db.from('pulso_history').select('*').in('user_id', [anaId, betoId])), [])
  const left = await rows(db.from('pulso_usage').select('id, user_id').in('id', [...usageIds]))
  assert.equal(left.length, usageIds.size)
  assert.ok(left.every((row) => row.user_id === null))
  assert.equal((await visitor('GET', `/api/pulso/research/${betosOwn.id}`)).status, 404)
  ok('deleting an account removes its history and links, and keeps only anonymous totals')
} finally {
  if (!deleted) {
    for (const row of [...(await usageOf(anaId)), ...(await usageOf(betoId))]) usageIds.add(row.id)
    await a('DELETE', '/api/account', { userId: anaId })
    await b('DELETE', '/api/account', { userId: betoId })
  }
  await rows(db.from('pulso_usage').delete().eq('month', FAKE_MONTH).select('id'))
  if (usageIds.size) await rows(db.from('pulso_usage').delete().in('id', [...usageIds]).select('id'))
  // By text as well, for anything that failed before its id was noted.
  await rows(db.from('pulso_research').delete().like('question', `%rueba ${run} %`).eq('mode', 'fixture').select('id'))
  if (researchIds.size) await rows(db.from('pulso_research').delete().in('id', [...researchIds]).eq('mode', 'fixture').select('id'))
}
console.log('\nEverything this check made was deleted.')
