import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { CATEGORY_NAMES, COMPANIES, COUNTRY_NAMES, EXAMPLES, REGULATORS, TOPICS } from '../src/data/pulso/catalog.ts'
import { COMPANY_DOMAINS, OFFICIAL_DOMAINS, PRESS_DOMAINS, domainOf, tierOf } from '../src/data/pulso/sources.ts'
import { CATEGORIES, COUNTRIES, QUESTION_MAX, QUESTION_MIN } from '../src/lib/pulso/contract.ts'

interface Question {
  id: string
  lang: string
  type: string
  country: string | null
  category: string
  question: string
  expectedDomains: string[]
  terminology?: string
  reference?: {
    facts: { claim: string; mustInclude: string[][] }[]
    sourceUrl: string
    verifiedOn: string
    quoteLocation: string
  }
}

const questions: Question[] = JSON.parse(readFileSync(new URL('../bench/questions.json', import.meta.url), 'utf8'))

const assertUnique = (values: string[]) => assert.deepEqual(values.filter((v, i) => values.indexOf(v) !== i), [])
const isDomain = (value: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) && !value.startsWith('www.')

test('ids and slugs are unique', () => {
  assertUnique(COMPANIES.map(c => c.slug))
  assertUnique(TOPICS.map(t => t.id))
  assertUnique(TOPICS.map(t => t.query))
  assertUnique(EXAMPLES.map(e => e.id))
  assertUnique(REGULATORS.map(r => `${r.country} ${r.short}`))
  assertUnique(questions.map(q => q.id))
})

test('every country and category has a name in both languages', () => {
  for (const c of COUNTRIES) assert.ok(COUNTRY_NAMES[c].es && COUNTRY_NAMES[c].en)
  for (const c of CATEGORIES) assert.ok(CATEGORY_NAMES[c].es && CATEGORY_NAMES[c].en)
})

test('companies are complete', () => {
  assert.equal(COMPANIES.length, 10)
  for (const c of COMPANIES) {
    assert.ok(c.domains.length && c.domains.every(isDomain), c.slug)
    assert.ok(c.markets.length, c.slug)
    for (const text of [c.founded.es, c.founded.en, c.what.es, c.what.en, c.disambiguation]) assert.ok(text.trim(), c.slug)
  }
})

test('every country has regulators, a news topic and a regulation topic', () => {
  for (const country of COUNTRIES) {
    assert.ok(REGULATORS.some(r => r.country === country), country)
    for (const kind of ['news', 'regulation']) {
      assert.equal(TOPICS.filter(t => t.country === country && t.kind === kind).length, 1, `${country} ${kind}`)
    }
  }
  for (const r of REGULATORS) assert.equal(tierOf(domainOf(r.url)), 'official', r.short)
})

test('topics point to real companies, and every company has one', () => {
  assert.equal(TOPICS.length, 25)
  const slugs = COMPANIES.map(c => c.slug)
  for (const t of TOPICS) {
    assert.equal(t.kind === 'company', t.company !== null, t.id)
    if (t.company) assert.ok(slugs.includes(t.company), t.id)
    assert.equal(t.everyDays, 7)
    assert.doesNotMatch(t.query, /\b20\d\d\b|\bonly\b|\bexclude\b/i, t.id)
    assert.equal(t.query.startsWith('Prefer a specific primary or official answer page. '), t.kind === 'regulation', t.id)
  }
  for (const slug of slugs) assert.ok(TOPICS.some(t => t.company === slug), slug)
})

test('example questions fit the search box', () => {
  assert.equal(EXAMPLES.length, 6)
  for (const e of EXAMPLES) {
    for (const text of [e.question.es, e.question.en]) {
      assert.ok(text.length >= QUESTION_MIN && text.length <= QUESTION_MAX, e.id)
    }
  }
})

test('domainOf reads the host and nothing else', () => {
  assert.equal(domainOf('https://www.BCRA.gob.ar/noticias/?a=1'), 'bcra.gob.ar')
  assert.equal(domainOf('https://bcb.gov.br@evil.com/'), 'evil.com')
  assert.equal(domainOf('https://evil.com/?u=https://bcb.gov.br'), 'evil.com')
  assert.equal(domainOf('javascript:alert(1)'), '')
  assert.equal(domainOf('not a url'), '')
})

test('tiers match real sites', () => {
  for (const d of ['bcra.gob.ar', 'www.bcb.gov.br', 'normativos.bcb.gov.br', 'gov.br', 'www.gov.br', 'dof.gob.mx', 'superfinanciera.gov.co', 'cmfchile.cl', 'BIS.org']) {
    assert.equal(tierOf(d), 'official', d)
  }
  for (const d of ['nubank.com.br', 'international.nubank.com.br', 'blog.bitso.com', 'arqfinance.com']) assert.equal(tierOf(d), 'company', d)
  for (const d of ['valor.globo.com', 'cronista.com', 'prnewswire.com']) assert.equal(tierOf(d), 'press', d)
})

test('lookalike domains get no credit', () => {
  for (const d of [
    'bcb.gov.br.evil.com', 'gov.br.evil.com', 'notgov.br', 'bcra.gob.ar.co', 'fakegob.mx', 'bcra-gob.ar', 'bitso.com.evil.io', 'mybitso.com',
    'notreuters.com', 'gob.ar.example', '', 'br', 'com',
  ]) assert.equal(tierOf(d), 'other', d)
})

test('a domain is in one list only', () => {
  assertUnique([...OFFICIAL_DOMAINS, ...COMPANY_DOMAINS, ...PRESS_DOMAINS])
  for (const d of [...OFFICIAL_DOMAINS, ...COMPANY_DOMAINS, ...PRESS_DOMAINS]) assert.ok(isDomain(d), d)
})

test('the benchmark has the planned mix of questions', () => {
  const portuguese = questions.filter(q => q.terminology === 'pt')
  const rest = questions.filter(q => q.terminology === undefined)
  assert.equal(questions.length, 40)
  assert.equal(portuguese.length, 4)
  assert.equal(rest.filter(q => q.lang === 'es').length, 22)
  assert.equal(rest.filter(q => q.lang === 'en').length, 14)
  for (const type of ['time-sensitive', 'regulatory', 'company', 'comparison', 'terminology']) {
    assert.ok(questions.filter(q => q.type === type).length >= 4, type)
  }
  for (const country of COUNTRIES) assert.ok(questions.some(q => q.country === country), country)
})

test('benchmark questions are well formed', () => {
  for (const q of questions) {
    assert.ok(q.lang === 'es' || q.lang === 'en', q.id)
    assert.ok(q.country === null || (COUNTRIES as readonly string[]).includes(q.country), q.id)
    assert.ok((CATEGORIES as readonly string[]).includes(q.category), q.id)
    assert.ok(q.question.length >= QUESTION_MIN && q.question.length <= QUESTION_MAX, q.id)
    assert.ok(q.expectedDomains.length && q.expectedDomains.every(isDomain), q.id)
  }
})

test('every reference has a source, a date and facts a script can check', () => {
  const withReference = questions.filter(q => q.reference)
  assert.ok(withReference.length >= 15)
  for (const { id, reference, expectedDomains } of withReference) {
    const host = domainOf(reference!.sourceUrl)
    assert.ok(host, id)
    assert.notEqual(tierOf(host), 'other', `${id} ${host}`)
    assert.ok(expectedDomains.some(d => host === d || host.endsWith(`.${d}`)), `${id} ${host}`)
    assert.match(reference!.verifiedOn, /^\d{4}-\d{2}-\d{2}$/, id)
    assert.ok(reference!.quoteLocation.trim(), id)
    assert.ok(reference!.facts.length, id)
    for (const fact of reference!.facts) {
      assert.ok(fact.claim.trim() && fact.mustInclude.length, id)
      for (const group of fact.mustInclude) assert.ok(group.length && group.every(v => v.trim()), id)
    }
  }
})
