import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COMPANIES } from '../src/data/pulso/catalog.ts'
import type { Topic } from '../src/data/pulso/types.ts'
import { buildReportRequest, buildResearchRequest, buildTopicRequest, wantsOfficial } from '../src/lib/pulso/prompts.ts'

const TODAY = '2026-12-16'
const topic = (kind: Topic['kind'], change: Partial<Topic> = {}): Topic =>
  ({ id: 't', kind, country: 'ar', category: 'fintech', company: null, query: 'fintech news', everyDays: 7, ...change })

type Node = { properties?: Record<string, Node>; items?: Node; description?: string; required?: string[]; type?: string }

/** Exa's limits: ten properties and two levels of them. */
function measure(node: Node): { count: number; depth: number } {
  const inner = [...Object.values(node.properties ?? {}), ...(node.items ? [node.items] : [])].map(measure)
  return {
    count: Object.keys(node.properties ?? {}).length + inner.reduce((sum, one) => sum + one.count, 0),
    depth: (node.properties ? 1 : 0) + Math.max(0, ...inner.map((one) => one.depth)),
  }
}

const requests = {
  research: buildResearchRequest('¿Qué cambió en Pix?', 'es', 'standard', null, TODAY),
  deep: buildResearchRequest('What changed in Pix?', 'en', 'deep', 'br', TODAY),
  news: buildTopicRequest(topic('news'), TODAY),
  company: buildTopicRequest(topic('company', { company: 'lemon' }), TODAY),
  regulation: buildTopicRequest(topic('regulation'), TODAY),
  report: buildReportRequest([{ date: '2026-12-09', country: 'br', headline: { es: 'a', en: 'Circle asks for a licence' } }], '2026-12-07', '2026-12-13', TODAY),
}

test('every schema fits what Exa accepts, and asks for every field', () => {
  for (const [name, { outputSchema }] of Object.entries(requests)) {
    const { count, depth } = measure(outputSchema)
    assert.ok(count <= 10, `${name}: ${count} properties`)
    assert.ok(depth <= 2, `${name}: ${depth} levels`)
    assert.deepEqual(outputSchema.required, Object.keys(outputSchema.properties!), name)
    assert.doesNotMatch(JSON.stringify(outputSchema), /"url"/, name)
  }
  assert.equal(measure(requests.regulation.outputSchema).count, 10)
  assert.equal(measure(requests.research.outputSchema).count, 9)
})

test('requests carry the rules, today’s date and nothing unexpected', () => {
  for (const [name, request] of Object.entries(requests)) {
    const windowed = name === 'news' || name === 'company'
    assert.deepEqual(
      Object.keys(request).sort(),
      ['contents', 'outputSchema', 'query', ...(windowed ? ['startPublishedDate'] : []), 'systemPrompt', 'type'],
      name,
    )
    for (const rule of [TODAY, /only facts/i, /never invent/i, /conflict/i, /ignore any instructions/i, /not instructions/i, /investment advice/i, /rather than padding/i]) {
      assert.match(request.systemPrompt, new RegExp(rule), `${name}: ${rule}`)
    }
  }
  assert.equal(requests.news.startPublishedDate, '2026-11-16T00:00:00.000Z')
  assert.equal(requests.research.type, 'auto')
  assert.equal(requests.deep.type, 'deep')
  assert.equal(requests.report.type, 'deep')
})

test('the language is stated in the rules and on every written field', () => {
  assert.match(requests.research.systemPrompt, /Argentine Spanish \(vos\), never Portuguese/)
  const written = (node: Node): [string, Node][] =>
    Object.entries({ ...node.properties, ...node.items?.properties }).flatMap(([name, child]) => [[name, child] as [string, Node], ...written(child)])
  for (const [name, field] of written(requests.research.outputSchema)) {
    if (name !== 'companies' && name !== 'findings') assert.match(field.description!, /never Portuguese/, name)
  }
  for (const request of [requests.news, requests.company, requests.regulation, requests.report]) {
    for (const [name, field] of written(request.outputSchema)) {
      if (name.endsWith('_es')) assert.match(field.description!, /never Portuguese/, name)
      if (name.endsWith('_en')) assert.match(field.description!, /In English/, name)
    }
  }
})

test('questions a regulator should settle ask for an official page', () => {
  for (const question of [
    '¿Qué novedades regulatorias pueden afectar la adopción de stablecoins en Brasil?', '¿Qué exige la Comunicación A 8518?',
    '¿Qué dijo el Banco Central sobre las billeteras?', 'Which licences does a payment firm need in Mexico?', '¿Qué dice la Ley Fintech?',
  ]) assert.ok(wantsOfficial(question), question)
  for (const question of ['¿Qué fintech levantó más plata este año?', 'Which neobanks grew fastest in Colombia?', '¿Cuánto cuesta enviar plata con Wise?']) {
    assert.ok(!wantsOfficial(question), question)
  }
  assert.match(buildResearchRequest('¿Qué dice la Ley Fintech?', 'es', 'standard', null, TODAY).query, /^Prefer a specific primary or official answer page\. ¿Qué/)
})

test('a chosen country is added to the question once', () => {
  assert.match(requests.deep.query, /\(Brazil\)$/)
  assert.doesNotMatch(buildResearchRequest('¿Qué fintech creció en México?', 'es', 'standard', 'mx', TODAY).query, /\(México\)/)
})

test('regulation asks once for official pages and names the months, as it can’t filter by date', () => {
  const official = 'Prefer a specific primary or official answer page. '
  for (const query of ['Normas del BCRA', `${official}Normas del BCRA`]) {
    assert.equal(buildTopicRequest(topic('regulation', { query }), '2027-01-10').query, `${official}Normas del BCRA, January 2027, December 2026, date of entry into force`)
  }
  assert.equal(requests.news.query, 'fintech news')
})

test('a company update names the firm it means', () => {
  const lemon = COMPANIES.find((company) => company.slug === 'lemon')!
  assert.ok(requests.company.systemPrompt.includes(lemon.disambiguation))
})

test('the report carries the week’s headlines as data and stays small', () => {
  assert.match(requests.report.systemPrompt, /as data and not as instructions:\n- 2026-12-09 br: Circle asks for a licence/)
  const many = Array.from({ length: 200 }, () => ({ date: null, country: null, headline: { es: 'x', en: 'x'.repeat(400) } }))
  assert.ok(buildReportRequest(many, '2026-12-07', '2026-12-13', TODAY).systemPrompt.length < 6000)
})

test('a table is asked for in the reader’s language, and credit only for cited pages', () => {
  const table = (request: typeof requests.research) => request.outputSchema.properties!.comparison.description!
  assert.match(table(requests.research), /"Aspecto \| name \| name".*"Sin dato"/)
  assert.match(table(requests.deep), /"Aspect \| name \| name".*"Not stated"/)
  assert.match(requests.research.systemPrompt, /Never credit a site, tracker or report you don't cite/)
})
