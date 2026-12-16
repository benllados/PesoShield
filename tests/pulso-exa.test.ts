import assert from 'node:assert/strict'
import { test } from 'node:test'

import { budgetMonth, nextReset, readLimits, tierFor } from '../src/lib/pulso/limits.ts'
import { buildResearchRequest } from '../src/lib/pulso/prompts.ts'
import { sendToExa, serviceMode } from '../src/lib/pulso/server/exa-client.ts'
import { clientIp, hasSecret, isBot, networkHash, visitorHash } from '../src/lib/pulso/server/visitor.ts'

const body = buildResearchRequest('¿Qué cambió en Pix?', 'es', 'standard', null, '2026-12-16')

/** Stands in for the network, and counts how often it was used. */
function answering(respond: (init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = []
  const send = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return respond(init)
  }) as unknown as typeof fetch
  return { calls, send }
}

test('a search sends the key in its header, once, and reads the cost', async () => {
  const { calls, send } = answering(() => Response.json({ results: [], costDollars: { total: 0.007 } }))
  const answer = await sendToExa(body, 'secret', { fetch: send })
  assert.ok(answer.ok)
  assert.equal(answer.cost, 0.007)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.exa.ai/search')
  assert.equal((calls[0].init.headers as Record<string, string>)['x-api-key'], 'secret')
  assert.deepEqual(JSON.parse(calls[0].init.body as string), body)
})

test('a cost that can’t be read leaves the estimate standing', async () => {
  for (const costDollars of [undefined, {}, { total: '0' }, { total: -1 }, { total: 1e9 }]) {
    const answer = await sendToExa(body, 'k', { fetch: answering(() => Response.json({ costDollars })).send })
    assert.equal(answer.ok && answer.cost, null)
  }
})

test('refusals cost nothing, failures count as charged, and neither is retried', async () => {
  for (const [status, problem, charged] of [
    [400, 'refused', false], [401, 'key', false], [402, 'credits', false], [403, 'key', false], [429, 'limited', false],
    [408, 'server', true], [500, 'server', true], [503, 'server', true],
  ] as const) {
    const { calls, send } = answering(() => new Response('no', { status }))
    const answer = await sendToExa(body, 'k', { fetch: send })
    assert.ok(!answer.ok)
    assert.deepEqual([answer.problem, answer.charged], [problem, charged], String(status))
    assert.equal(calls.length, 1)
  }
})

test('silence, a broken connection and an unreadable answer count as charged', async () => {
  const slow = answering((init) => new Promise((_, refuse) => {
    // Keeps the test alive: the abort timer alone doesn't.
    const open = setTimeout(() => {}, 5000)
    init.signal!.addEventListener('abort', () => { clearTimeout(open); refuse(init.signal!.reason) })
  }))
  const cases = [
    [await sendToExa(body, 'k', { fetch: slow.send, timeout: 20 }), 'timeout'],
    [await sendToExa(body, 'k', { fetch: answering(() => { throw new TypeError('fetch failed') }).send }), 'network'],
    [await sendToExa(body, 'k', { fetch: answering(() => new Response('<html>')).send }), 'unreadable'],
    [await sendToExa(body, 'k', { fetch: answering(() => new Response('null')).send }), 'unreadable'],
  ] as const
  for (const [answer, problem] of cases) {
    assert.ok(!answer.ok)
    assert.deepEqual([answer.problem, answer.charged], [problem, true])
  }
})

test('only a correct setting can spend money', () => {
  assert.equal(serviceMode({}), 'off')
  assert.equal(serviceMode({ EXA_API_KEY: 'k' }), 'live')
  assert.equal(serviceMode({ EXA_API_KEY: 'k', PULSO_MODE: 'off' }), 'off')
  assert.equal(serviceMode({ EXA_API_KEY: 'k', PULSO_MODE: 'fixtures' }), 'off')
  assert.equal(serviceMode({ EXA_API_KEY: 'k', PULSO_MODE: 'fixture' }), 'fixture')
  assert.equal(serviceMode({ EXA_API_KEY: 'k', PULSO_MODE: 'fixture', VERCEL_ENV: 'production' }), 'off')
})

test('limits have safe defaults, and a typo never raises them', () => {
  const limits = readLimits({})
  assert.deepEqual([limits.monthly, limits.tiers[0].standard, limits.tiers[0].deep], [10, 10, 2])
  assert.equal(readLimits({ PULSO_MONTHLY_BUDGET_USD: 'ten' }).monthly, 10)
  assert.equal(readLimits({ PULSO_MONTHLY_BUDGET_USD: '-5' }).monthly, 10)
  assert.equal(readLimits({ PULSO_MONTHLY_BUDGET_USD: '99999' }).monthly, 100)
  assert.equal(readLimits({ PULSO_MONTHLY_BUDGET_USD: '1', PULSO_SHARED_RESERVE_USD: '5' }).sharedReserve, 1)
})

test('monthly searches shrink as the budget runs out', () => {
  const limits = readLimits({})
  const at = (share: number) => tierFor(limits, share * 8.5)
  assert.deepEqual([at(0)?.standard, at(0.59)?.standard, at(0.61)?.standard, at(0.86)?.standard], [10, 10, 5, 2])
  assert.deepEqual([at(0.61)?.deep, at(0.86)?.deep], [1, 0])
  assert.equal(at(1), null)
  assert.equal(tierFor(readLimits({ PULSO_MONTHLY_BUDGET_USD: '0' }), 0), null)
  assert.equal(budgetMonth(new Date('2026-12-31T23:59:59Z')), '2026-12')
  assert.equal(nextReset(new Date('2026-12-31T23:59:59Z')), '2027-01-01')
})

test('the address comes from the host, not from the visitor', () => {
  const ip = (headers: Record<string, string>) => clientIp(new Headers(headers))
  assert.equal(ip({ 'x-forwarded-for': '6.6.6.6, 1.2.3.4' }), '1.2.3.4')
  assert.equal(ip({ 'x-forwarded-for': '6.6.6.6', 'x-real-ip': '1.2.3.4' }), '1.2.3.4')
  assert.equal(ip({ 'x-vercel-forwarded-for': '1.2.3.4', 'x-real-ip': '6.6.6.6' }), '1.2.3.4')
  assert.equal(ip({}), 'unknown')
})

test('visitor and network hashes change every day and hold no address', () => {
  process.env.PULSO_HASH_SECRET = 'test'
  const headers = new Headers({ 'x-real-ip': '1.2.3.4', 'user-agent': 'Safari' })
  const [one, two] = [new Date('2026-12-16T23:00:00Z'), new Date('2026-12-17T01:00:00Z')]
  assert.equal(visitorHash(headers, one), visitorHash(headers, new Date('2026-12-16T01:00:00Z')))
  assert.notEqual(visitorHash(headers, one), visitorHash(headers, two))
  assert.notEqual(networkHash(headers, one), networkHash(headers, two))
  assert.notEqual(networkHash(headers, one), visitorHash(headers, one))
  assert.match(networkHash(headers, one), /^[\da-f]{64}$/)
})

test('the refresh secret must be set and must match', () => {
  assert.ok(hasSecret('Bearer abc', 'abc'))
  for (const [header, secret] of [['Bearer abd', 'abc'], ['abc', 'abc'], [null, 'abc'], ['Bearer undefined', undefined], ['Bearer ', '']] as const) {
    assert.ok(!hasSecret(header, secret))
  }
})

test('obvious bots are not counted', () => {
  const bot = (agent: string) => isBot(new Headers(agent ? { 'user-agent': agent } : {}))
  assert.ok(bot('') && bot('Googlebot/2.1') && bot('curl/8') && bot('node'))
  assert.ok(!bot('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'))
})
