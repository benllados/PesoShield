/**
 * Runs the benchmark questions and scores the answers (method: bench/README.md).
 *
 *   node bench/run.mjs --config=standard --limit=5      shows the cost and stops
 *   node bench/run.mjs --config=standard --limit=5 --pay sends the requests
 *   node bench/run.mjs --score=standard                  scores a saved run again, free
 *
 * Configurations: standard and deep are what Pulso sends; answer is Exa's cheaper
 * /answer endpoint with the same instructions. Each request is first reserved in
 * the local database's budget, and answers already saved are never bought twice.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'

import { domainOf, tierOf } from '../src/data/pulso/sources.ts'
import { budgetMonth, PRICE, readLimits } from '../src/lib/pulso/limits.ts'
import { looksLike, normalizeResearch } from '../src/lib/pulso/normalize.ts'
import { buildResearchRequest } from '../src/lib/pulso/prompts.ts'

// As in src/instrumentation.ts: Node gives up on a connection after 250 ms otherwise.
setDefaultAutoSelectFamilyAttemptTimeout(3000)

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]))
const config = args.config ?? args.score
const COST = { standard: PRICE.standard, deep: PRICE.deep, answer: 0.005 }
if (!(config in COST)) throw new Error('--config=standard, deep or answer')
const run = args.run ?? '1'
const folder = new URL(`./runs/${config}-${run}/`, import.meta.url)
mkdirSync(folder, { recursive: true })

const env = Object.fromEntries(
  ['.env.local', '.env.development.local'].flatMap((file) =>
    readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n').filter((line) => /^\w+=/.test(line))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim().replace(/^"|"$/g, '')])),
)

const data = JSON.parse(readFileSync(new URL('./questions.json', import.meta.url), 'utf8'))
let questions = data.questions ?? data
if (args.referenced) questions = questions.filter((q) => q.reference)
if (args.ids) questions = questions.filter((q) => String(args.ids).split(',').includes(q.id))
// Evenly spread, so a small run still covers every country and type.
if (args.limit) questions = questions.filter((_, i) => Math.floor((i * args.limit) / questions.length) !== Math.floor(((i - 1) * args.limit) / questions.length))

const today = new Date().toISOString().slice(0, 10)
const file = (id) => new URL(`${id}.json`, folder)
const missing = questions.filter((q) => !existsSync(file(q.id)))

async function rpc(name, body) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`budget ledger: ${response.status}`)
  return response.status === 204 ? null : response.json()
}

async function ask(q) {
  const request = buildResearchRequest(q.question, q.lang, config === 'deep' ? 'deep' : 'standard', q.country, today)
  const [path, body] = config === 'answer'
    ? ['answer', { query: request.query, systemPrompt: request.systemPrompt, outputSchema: request.outputSchema }]
    : ['search', request]
  const usage = await rpc('pulso_reserve', {
    p_kind: 'benchmark', p_topic: `${config}-${q.id}`, p_estimate: COST[config], p_month: budgetMonth(), p_monthly: readLimits(env).monthly,
  })
  if (!usage) throw new Error('The monthly budget is used up. Nothing was sent.')
  const started = Date.now()
  let status = 0
  let answer = null
  try {
    const response = await fetch(`https://api.exa.ai/${path}`, {
      method: 'POST',
      headers: { 'x-api-key': env.EXA_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
      redirect: 'error',
    })
    status = response.status
    answer = await response.json()
  } catch (error) {
    answer = { error: error.name }
  }
  const ms = Date.now() - started
  const charged = status === 0 || status >= 500 || status === 200
  await rpc('pulso_settle', {
    p_usage: usage, p_charged: charged, p_actual: answer?.costDollars?.total ?? null, p_ok: status === 200,
    p_problem: status === 200 ? null : `http-${status}`, p_latency: ms,
  })
  writeFileSync(file(q.id), JSON.stringify({ id: q.id, config, status, ms, at: new Date().toISOString(), cost: charged ? answer?.costDollars?.total ?? COST[config] : 0, answer }, null, 1))
  console.log(status, `${ms} ms`, q.id)
  if (status === 402 || status === 401) throw new Error('Exa refused the key or has no credit left. Stopping.')
}

if (!args.score) {
  console.log(`${config}: ${missing.length} new requests, about $${(missing.length * COST[config]).toFixed(3)}`)
  if (!args.pay) process.exit()
  const queue = [...missing]
  await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await ask(queue.shift()) }))
}

const flat = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ')
const under = (domain, list) => list.some((d) => domain === d || domain.endsWith(`.${d}`))

/** Opens once per address. Sites that block scripts are "unknown", not broken. */
const opened = new Map()
async function opens(url) {
  if (!opened.has(url)) {
    opened.set(url, (async () => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; link check)' } })
        await response.body?.cancel()
        return response.ok ? 'yes' : [404, 410].includes(response.status) ? 'no' : 'unknown'
      } catch {
        return 'unknown'
      }
    })())
  }
  return opened.get(url)
}

const rows = []
for (const q of questions) {
  if (!existsSync(file(q.id))) continue
  const saved = JSON.parse(readFileSync(file(q.id), 'utf8'))
  const row = { id: q.id, type: q.type, lang: q.lang, ms: saved.ms, cost: saved.cost, ok: false, facts: 0, factsTotal: q.reference?.facts.length ?? 0, missed: [] }
  rows.push(row)
  let text = ''
  let cited = []
  if (config === 'answer') {
    // /answer gives one list of pages for the whole text and nothing per claim.
    const content = typeof saved.answer?.answer === 'object' ? saved.answer.answer : {}
    text = [content.summary, ...(content.findings ?? []).flatMap((f) => [f.title, f.detail]), content.uncertainty].filter(Boolean).join(' \n ')
    cited = (saved.answer?.citations ?? []).map((c) => ({ url: c.url, domain: domainOf(c.url), tier: tierOf(domainOf(c.url)) }))
    row.ok = Boolean(content.summary) && cited.length > 0
    row.findings = (content.findings ?? []).length
    row.traceable = 0
  } else {
    const outcome = saved.status === 200 ? normalizeResearch(saved.answer, q.lang, today) : { ok: false, problem: `http-${saved.status}` }
    if (!outcome.ok) { row.problem = outcome.problem; continue }
    const r = outcome.result
    text = [r.summary, ...r.findings.flatMap((f) => [f.title, f.detail]), r.uncertainty].join(' \n ')
    const used = new Set([...r.summaryCitations, ...r.findings.flatMap((f) => f.citations)])
    cited = r.sources.filter((_, i) => used.has(i))
    row.ok = Boolean(r.summary) && cited.length > 0
    row.findings = saved.answer.output.content.findings?.length ?? 0
    row.traceable = r.findings.length
    const returned = new Set(saved.answer.results.map((x) => x.url))
    const grounding = (saved.answer.output.grounding ?? []).flatMap((g) => g.citations)
    row.foreign = grounding.filter((c) => !returned.has(c.url)).length
    row.dated = cited.filter((s) => s.published).length
  }
  row.lang_ok = looksLike(q.lang, text)
  row.expected = cited.some((s) => under(s.domain, q.expectedDomains))
  row.cited = cited.length
  row.tiers = Object.groupBy(cited, (s) => s.tier)
  row.tiers = Object.fromEntries(Object.entries(row.tiers).map(([k, v]) => [k, v.length]))
  const links = await Promise.all(cited.map((s) => opens(s.url)))
  row.links = { yes: links.filter((l) => l === 'yes').length, no: links.filter((l) => l === 'no').length, unknown: links.filter((l) => l === 'unknown').length }
  const haystack = flat(text)
  for (const fact of q.reference?.facts ?? []) {
    if (fact.mustInclude.every((group) => group.some((spelling) => haystack.includes(flat(spelling))))) row.facts++
    else row.missed.push(fact.claim)
  }
}

const sum = (pick) => rows.reduce((total, row) => total + (pick(row) ?? 0), 0)
const ratio = (a, b) => (b ? `${a}/${b} (${Math.round((100 * a) / b)}%)` : 'no data')
const times = rows.map((r) => r.ms).sort((a, b) => a - b)
const at = (p) => times[Math.min(times.length - 1, Math.ceil(p * times.length) - 1)]
const tier = (name) => sum((r) => r.tiers?.[name])
const cited = sum((r) => r.cited)
const done = rows.filter((r) => r.ok)
console.log(`\n${config}, run ${run}: ${rows.length} questions`)
console.table({
  'answered with a source': ratio(done.length, rows.length),
  'cites an expected site': ratio(rows.filter((r) => r.expected).length, rows.length),
  'official, company or press': ratio(tier('official') + tier('company') + tier('press'), cited),
  'official alone': ratio(tier('official'), cited),
  'findings with their own citation': ratio(sum((r) => r.traceable), sum((r) => r.findings)),
  'cited links that open': ratio(sum((r) => r.links?.yes), cited),
  'cited links broken (404)': sum((r) => r.links?.no),
  'cited links that block checks': sum((r) => r.links?.unknown),
  'citations outside the results': sum((r) => r.foreign),
  'reference facts matched': ratio(sum((r) => r.facts), sum((r) => r.factsTotal)),
  'in the right language': ratio(rows.filter((r) => r.lang_ok).length, rows.length),
  'median time': `${(at(0.5) / 1000).toFixed(1)} s`,
  '95th percentile time': `${(at(0.95) / 1000).toFixed(1)} s`,
  'total cost': `$${sum((r) => r.cost).toFixed(3)}`,
  'cost per successful answer': done.length ? `$${(sum((r) => r.cost) / done.length).toFixed(4)}` : 'no data',
})
for (const row of rows) if (!row.ok || row.missed.length || !row.lang_ok || !row.expected) console.log(row.id, row.problem ?? '', row.lang_ok ? '' : 'LANG', row.expected ? '' : 'no expected site', row.missed.join(' | '))
writeFileSync(new URL('score.json', folder), JSON.stringify(rows, null, 1))
