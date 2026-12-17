import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import type { Topic } from '../src/data/pulso/types.ts'
import type { Brief, ResearchResult, Source } from '../src/lib/pulso/contract.ts'
import {
  checkResearch, dedupeBriefs, looksLike, normalizeBriefs, normalizeReport, normalizeResearch, plain,
  regulationStatus, tidyPair, tidySpanish, unlistedCredits, validDay, withCurrentStatus, withLanguageNote,
} from '../src/lib/pulso/normalize.ts'
import { fillExample } from '../src/lib/pulso/server/examples.ts'

const TODAY = '2026-12-16'
const FOUND = '2026-12-16T12:00:00.000Z'
const read = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/pulso/${name}.json`, import.meta.url), 'utf8')).response
const example = (name: string) => fillExample(JSON.stringify(read(`examples/${name}`)), 'demo', new Date(FOUND))
const topic = (kind: Topic['kind'], change: Partial<Topic> = {}): Topic =>
  ({ id: 'demo', kind, country: null, category: 'fintech', company: null, query: '', everyDays: 7, ...change })

function research(raw: unknown, lang: 'es' | 'en' = 'es') {
  const outcome = normalizeResearch(raw, lang, TODAY)
  assert.ok(outcome.ok, JSON.stringify(outcome))
  return outcome
}
function briefs(raw: unknown, about: Topic) {
  const outcome = normalizeBriefs(raw, about, TODAY, 'live', FOUND)
  assert.ok(outcome.ok)
  return outcome.briefs
}

/** A small answer whose parts each test changes. */
const page = (url: string, change: object = {}) => ({ url, title: 'Una página', publishedDate: '2026-12-10T00:00:00.000Z', ...change })
const ground = (field: string, ...urls: string[]) => ({ field, citations: urls.map((url) => ({ url, title: 'x' })) })
const answer = (content: object, results: object[], grounding: object[]) => ({ results, output: { content, grounding } })
const finding = { title: 'El BCRA cambió una norma', detail: 'La norma alcanza a las billeteras y rige desde diciembre.' }
const simple = (change: object = {}, results = [page('https://www.bcra.gob.ar/a')], grounding = [ground('findings[0].detail', 'https://www.bcra.gob.ar/a')]) =>
  answer({ summary: 'El BCRA cambió una norma que alcanza a las billeteras.', findings: [finding], ...change }, results, grounding)
const item = (change: object = {}) => ({
  date: '2026-12-10', headline_es: 'Una billetera lanza una cuenta para pymes', headline_en: 'A wallet launches an account for small firms',
  summary_es: 'La cuenta no tiene costo y está disponible en el país.', summary_en: 'The account is free and is available in the country.', ...change,
})
const news = (change: object = {}, pageChange: object = {}) =>
  answer({ items: [item(change)] }, [page('https://example.com/a', pageChange)], [ground('items[0].summary_es', 'https://example.com/a')])

/** What must hold for anything shown, whatever came back. */
function checkSources(sources: Source[], raw: { results: { url: string }[] }) {
  const returned = new Set(raw.results.map((result) => result.url))
  assert.ok(sources.length > 0)
  for (const source of sources) {
    assert.ok(returned.has(source.url), source.url)
    assert.match(source.url, /^https?:\/\//)
    assert.ok(source.title && source.domain)
    assert.ok(source.published === null || (validDay(source.published) && source.published <= TODAY))
  }
}
function checkResult(result: ResearchResult, raw: { results: { url: string }[] }) {
  checkSources(result.sources, raw)
  assert.equal(new Set(result.sources.map((source) => source.url)).size, result.sources.length)
  for (const one of result.findings) {
    assert.ok(one.citations.length > 0)
    assert.ok(one.citations.every((at) => at in result.sources))
  }
  assert.ok(result.summaryCitations.every((at) => at in result.sources))
  // Cited sources come first: the positions used are 0, 1, 2… with no gap.
  const used = new Set([...result.summaryCitations, ...result.findings.flatMap((one) => one.citations)])
  assert.deepEqual([...used].sort((a, b) => a - b), [...used.keys()].map((_, at) => at))
}

test('recorded deep answer: every finding keeps its sources', () => {
  const raw = read('research-deep')
  const { result, language } = research(raw)
  checkResult(result, raw)
  assert.equal(language, 'ok')
  assert.equal(result.findings.length, 6)
  assert.ok(result.companies.includes('Nubank') && result.companies.includes('BTG Pactual'))
  assert.match(result.findings[0].title, /PL 4\.308\/2024/)
  assert.equal(result.sources.find((source) => source.domain === 'bcb.gov.br')?.tier, 'official')
  assert.ok(JSON.stringify(result).length < 60_000)
})

test('recorded standard answer: the drift into Portuguese is noticed and said', () => {
  const raw = read('research-standard')
  const { result, language } = research(raw)
  checkResult(result, raw)
  assert.equal(language, 'drifted')
  assert.deepEqual(result.companies, [], 'the central bank is not a company')
  const noted = withLanguageNote(result, 'es')
  assert.ok(noted.uncertainty.startsWith(result.uncertainty.slice(0, 40)))
  assert.match(noted.uncertainty, /idioma original de las fuentes\.$/)
  assert.match(withLanguageNote({ ...result, uncertainty: '' }, 'en').uncertainty, /^Note: some/)
})

test('written English example reads as English', () => {
  const { result, language } = research(read('examples/research-en'), 'en')
  assert.equal(language, 'ok')
  assert.equal(result.findings.length, 4)
  assert.equal(research(read('examples/research-en'), 'es').language, 'drifted')
})

test('language check on the recorded texts', () => {
  const standard = read('research-standard').output.content
  for (const { title, detail } of standard.findings) {
    assert.ok(!looksLike('es', `${title}. ${detail}`), title)
    assert.ok(!looksLike('en', `${title}. ${detail}`), title)
  }
  assert.ok(looksLike('es', standard.summary) && !looksLike('en', standard.summary))
  for (const { title, detail } of read('research-deep').output.content.findings) assert.ok(looksLike('es', `${title}. ${detail}`), title)
  for (const name of ['regulation-ar', 'regulation-br-with-urls']) {
    for (const entry of read(name).output.content.items) {
      assert.ok(looksLike('es', entry.summary_es) && looksLike('en', entry.summary_en), entry.headline_en)
      assert.ok(!looksLike('en', entry.summary_es) && !looksLike('es', entry.summary_en), entry.headline_en)
    }
  }
  assert.ok(looksLike('es', 'Nubank, Ualá, Pix'), 'too little text to tell')
})

test('recorded regulation answers become briefs', () => {
  const argentina = read('regulation-ar')
  const list = briefs(argentina, topic('regulation', { country: 'ar', category: 'regulation' }))
  assert.equal(list.length, 2)
  for (const brief of list) checkSources(brief.sources, argentina)
  const [first, second] = list
  assert.deepEqual([first.kind, first.country, first.category, first.status, first.date], ['regulation', 'ar', 'regulation', 'approved', '2026-12-04'])
  assert.equal(argentina.output.content.items[0].status, 'in_force', 'the answer claims more than its date supports')
  assert.equal(second.status, 'consultation')
  assert.ok(first.impact?.es && first.impact.en && first.institution)
  assert.equal(first.sources[0].tier, 'official')
  assert.match(first.id, /^[\da-f]{20}$/)
})

test('a rule is in force only from a start date that a source states', () => {
  const day = '2026-12-16'
  assert.equal(regulationStatus('in_force', '2027-01-01', day), 'approved')
  assert.equal(regulationStatus('in_force', null, day), 'approved')
  assert.equal(regulationStatus('approved', '2026-12-16', day), 'in_force')
  assert.equal(regulationStatus('proposal', '2026-01-01', day), 'proposal')
  assert.equal(regulationStatus('consultation', null, day), 'consultation')
  const answer = read('regulation-ar')
  answer.output.content.items[0].effective_date = '2027-01-01'
  const [brief] = briefs(answer, topic('regulation', { country: 'ar', category: 'regulation' }))
  assert.deepEqual([brief.status, brief.effective], ['approved', '2027-01-01'])
  assert.equal(withCurrentStatus(brief, '2027-01-01').status, 'in_force')
})

test('a link the model wrote wrongly is never used', () => {
  const raw = read('regulation-br-with-urls')
  const wrong = raw.output.content.items[0].url
  assert.ok(!raw.results.some((result: { url: string }) => result.url === wrong), 'the recorded answer has one')
  const list = briefs(raw, topic('regulation', { country: 'br' }))
  assert.equal(list.length, 3)
  for (const brief of list) checkSources(brief.sources, raw)
  assert.ok(!JSON.stringify(list).includes('ja-acus-acompanha'))
})

test('written examples pass the same checks as real answers', () => {
  const each = (['news', 'company', 'regulation'] as const).map((kind) => {
    const raw = example(kind) as { results: { url: string }[] }
    const list = briefs(raw, topic(kind, { company: kind === 'company' ? 'lemon' : null }))
    for (const brief of list) checkSources(brief.sources, raw)
    return list
  })
  assert.deepEqual(each.map((list) => list.length), [3, 2, 1])
  assert.deepEqual(each[1].map((brief) => [brief.company, brief.event, brief.category]), [['lemon', 'product', 'fintech'], ['lemon', 'expansion', 'expansion']])
  const report = normalizeReport(example('report'), TODAY)
  assert.ok(report.ok)
  assert.equal(report.text.overviewSources.length, 2)
  assert.equal(report.text.opportunities.length, 1)
})

test('citations match a returned page in any spelling of its address, and no other page', () => {
  const spellings = ['http://bcra.gob.ar/a/', 'https://www.bcra.gob.ar/a?utm_source=x', 'https://www.BCRA.gob.ar/a#parte']
  for (const url of spellings) {
    const { result } = research(simple({}, undefined, [ground('findings[0].detail', url)]))
    assert.equal(result.sources[0].url, 'https://www.bcra.gob.ar/a')
  }
  for (const url of ['https://www.bcra.gob.ar/b', 'https://bcra.gob.ar.evil.com/a', 'javascript:alert(1)', '']) {
    assert.deepEqual(normalizeResearch(simple({}, undefined, [ground('findings[0].detail', url)]), 'es', TODAY), { ok: false, problem: 'ungrounded' })
  }
})

test('pages with unsafe addresses are ignored and tracking is removed', () => {
  const results = [
    page('javascript:alert(1)'), page('data:text/html,x'), page('ftp://example.com/x'), page('https://user:pass@example.com/x'), page('http://localhost/x'),
    page('https://example.com/a?utm_source=x&id=7&fbclid=1#top'), page('http://www.example.com/a/?id=7'),
  ]
  const { result } = research(simple({}, results, [ground('findings[0]', 'https://example.com/a?id=7')]))
  assert.deepEqual(result.sources.map((source) => source.url), ['https://example.com/a?id=7'])
})

test('a finding without a source is dropped', () => {
  const { result } = research(simple({ findings: [{ title: 'Sin fuente', detail: 'Esto no lo dice nadie.' }, finding] }, undefined, [ground('findings[1].title', 'https://www.bcra.gob.ar/a')]))
  assert.deepEqual(result.findings.map((one) => one.title), [finding.title])
  assert.deepEqual(result.findings[0].citations, [0])
})

test('a statement is credited to its own pages, not to its title’s', () => {
  const results = [page('https://example.com/title'), page('https://example.com/detail')]
  const { result } = research(simple({}, results, [ground('findings[0].title', results[0].url), ground('findings[0].detail', results[1].url)]))
  assert.deepEqual(result.findings[0].citations.map((at) => result.sources[at].url), ['https://example.com/detail'])
})

test('text comes out plain and bounded', () => {
  assert.equal(plain('<b>Hola</b> <img src=x onerror=alert(1)>mundo', 100), 'Hola mundo')
  assert.equal(plain('<script>alert(1)</script>Hola', 100), 'Hola')
  assert.equal(plain('Ver [la norma](https://evil.com/x) del BCRA (https://evil.com/y).', 100), 'Ver la norma del BCRA.')
  assert.equal(plain('Entrá a www.evil.com/x, evil.com/pagar o javascript://x ya', 100), 'Entrá a o ya')
  assert.equal(plain('**Suba** de `tasas` [1]', 100), 'Suba de tasas')
  assert.equal(plain('a‮b​c\u0007d\ne', 100), 'abc d e')
  assert.equal(plain('PL 4.308/2024, 3 < 5 y S.A./Ltda. el 16/12/2026', 100), 'PL 4.308/2024, 3 < 5 y S.A./Ltda. el 16/12/2026')
  assert.equal(plain(7, 100), '')
  const long = plain('palabra '.repeat(100), 50)
  assert.ok(long.length <= 50 && long.endsWith('palabra…'))
})

test('broken and hostile answers fail without throwing', () => {
  for (const raw of [null, undefined, 'x', [], {}, { output: null }, { output: { content: '{' } }, answer({}, [], []), answer({ summary: 'x', findings: 'y' }, [], [])]) {
    assert.deepEqual(normalizeResearch(raw, 'es', TODAY), { ok: false, problem: 'empty' })
    assert.equal(normalizeBriefs(raw, topic('news'), TODAY, 'live', FOUND).ok, false)
    assert.equal(normalizeReport(raw, TODAY).ok, false)
  }
  const odd = simple({ companies: [1, null, {}, 'Circle', 'circle', '  '], countries: 'Brasil', related_questions: [{}, 'corta', '¿Qué cambió en las billeteras de Chile?'], uncertainty: 5 })
  const { result } = research({ ...odd, output: { ...odd.output, grounding: [...odd.output.grounding, null, { field: 3 }, { field: 'summary', citations: 'x' }] } })
  assert.deepEqual([result.companies, result.countries, result.related, result.uncertainty], [['Circle'], [], ['¿Qué cambió en las billeteras de Chile?'], ''])
})

test('a valid answer sent as text is read too', () => {
  const raw = simple()
  assert.ok(normalizeResearch({ ...raw, output: { ...raw.output, content: JSON.stringify(raw.output.content) } }, 'es', TODAY).ok)
})

test('an answer of any size is cut to a size the database takes', () => {
  const big = 'texto muy largo '.repeat(5000)
  const findings = Array.from({ length: 80 }, () => ({ title: big, detail: big }))
  const results = Array.from({ length: 200 }, (_, at) => page(`https://example.com/${at}`, { title: big }))
  const { result } = research(simple({ summary: big, findings, uncertainty: big, companies: Array(500).fill(big) }, results, findings.map((_, at) => ground(`findings[${at}]`, ...results.map((one) => one.url)))))
  assert.ok(JSON.stringify(result).length < 60_000)
})

test('public bodies are not listed as companies', () => {
  const { result } = research(simple({ companies: ['BCRA', 'Banco Central do Brasil', 'Comisión Nacional de Valores (CNV)', 'Banxico', 'Ministerio de Economía', 'Banco Galicia', 'Itaú Unibanco', 'Circle'] }))
  assert.deepEqual(result.companies, ['Banco Galicia', 'Itaú Unibanco', 'Circle'])
})

test('dates must exist, and publication dates can’t be in the future', () => {
  assert.equal(validDay('2026-12-16T13:04:00.000Z'), '2026-12-16')
  for (const bad of ['2026-02-30', '2026-13-01', '16/12/2026', '2026-12', '0001-01-01', '', null, 20261216]) assert.equal(validDay(bad), null)
  const published = (publishedDate: unknown) => research(simple({}, [page('https://www.bcra.gob.ar/a', { publishedDate })])).result.sources[0].published
  assert.equal(published('2026-12-16T13:04:00.000Z'), '2026-12-16')
  assert.equal(published('2026-12-17T00:00:00.000Z'), null)
  assert.equal(published(undefined), null)
})

test('news is recent, dated and not from the future', () => {
  assert.equal(briefs(news(), topic('news')).length, 1)
  assert.equal(briefs(news({ date: '' }), topic('news'))[0].date, '2026-12-10', 'falls back to the page’s date')
  assert.equal(briefs(news({ date: '2026-02-30' }), topic('news'))[0].date, '2026-12-10')
  assert.deepEqual(briefs(news({ date: '2026-12-17' }), topic('news')), [])
  assert.deepEqual(briefs(news({ date: '2026-11-15' }), topic('news')), [])
  assert.deepEqual(briefs(news({ date: '' }, { publishedDate: null }), topic('news')), [])
})

test('a measure that applies later is dated by its page, never after today', () => {
  const about = topic('regulation', { country: 'mx' })
  assert.equal(briefs(news({ date: '2027-03-01' }), about)[0].date, '2026-12-10')
  assert.equal(briefs(news({ date: '2027-03-01' }, { publishedDate: null }), about)[0].date, null)
})

test('the institution comes from the regulator’s own address, not from a shared portal', () => {
  const at = (url: string) => {
    const answer = news({})
    const was = (answer.results[0] as { url: string }).url
    return briefs(JSON.parse(JSON.stringify(answer).replaceAll(was, url)), topic('regulation'))[0].institution
  }
  assert.match(at('https://www.bcra.gob.ar/a.pdf')!, /Central/)
  assert.match(at('https://www.bcb.gov.br/a')!, /Banco Central do Brasil/)
  assert.equal(at('https://dof.gob.mx/nota.php'), null)
  assert.equal(at('https://www.argentina.gob.ar/normativa/1'), null)
})

test('unknown values fall back instead of being stored', () => {
  const [regulation] = briefs(news({ status: 'law', impact_es: 'Podría subir costos.' }), topic('regulation', { country: 'mx' }))
  assert.deepEqual([regulation.status, regulation.institution, regulation.impact], ['unclear', null, null])
  const [one] = briefs(news({ category: 'sports', country: 'us', company: 'Ualá (Argentina)' }), topic('news', { country: 'co', category: 'payments' }))
  assert.deepEqual([one.category, one.country, one.company, one.event, one.status], ['payments', 'co', 'uala', null, null])
  assert.equal(briefs(news({ country: 'regional' }), topic('news', { country: 'co' }))[0].country, null)
  assert.equal(briefs(news({ event: 'party' }), topic('company', { company: 'wise' }))[0].event, 'other')
})

test('items missing a language, or written in the wrong one, are dropped', () => {
  assert.deepEqual(briefs(news({ headline_en: '' }), topic('news')), [])
  const portuguese = { headline_es: 'O banco central publica novas regras para as carteiras', summary_es: 'As empresas não podem mais usar ativos virtuais em pagamentos com o exterior.' }
  assert.deepEqual(briefs(news(portuguese), topic('news')), [])
})

test('the same story is kept once', () => {
  const [first] = briefs(news(), topic('news'))
  const reworded: Brief = { ...first, id: 'b', headline: { ...first.headline, en: 'Wallet launches account for small firms' } }
  const other: Brief = { ...first, id: 'c', headline: { ...first.headline, en: 'Central bank opens consultation' } }
  assert.deepEqual(dedupeBriefs([first, reworded, other]).map((brief) => brief.id), [first.id, 'c'])
  assert.deepEqual(dedupeBriefs([reworded, other], [first]).map((brief) => brief.id), ['c'])
})

test('example briefs can’t take a real one’s id', () => {
  const outcome = normalizeBriefs(news(), topic('news'), TODAY, 'fixture', FOUND)
  assert.ok(outcome.ok)
  assert.equal(outcome.briefs[0].id, `fx-${briefs(news(), topic('news'))[0].id}`)
})

test('a report needs sources for its overview and for each opportunity', () => {
  const content = {
    overview_es: 'En la semana hubo cambios en los pagos y en las normas.', overview_en: 'The week brought changes to payments and to the rules.',
    opportunities: [{ title_es: 'Controles', title_en: 'Controls', detail_es: 'Podría crecer la demanda.', detail_en: 'Demand could grow.' }],
  }
  const results = [page('https://example.com/a')]
  const withOverview = normalizeReport(answer(content, results, [ground('overview_es', results[0].url)]), TODAY)
  assert.ok(withOverview.ok)
  assert.deepEqual(withOverview.text.opportunities, [])
  assert.deepEqual(normalizeReport(answer(content, results, []), TODAY), { ok: false, problem: 'ungrounded' })
})

test('one company’s story told by two outlets appears once', () => {
  const [base] = briefs(news({}), topic('news'))
  const told = (change: Partial<Brief>, url: string): Brief => ({ ...base, company: 'mercado-pago', date: '2026-12-01', ...change, sources: [{ ...base.sources[0], url }] })
  const first = told({ headline: { es: '', en: 'Mercado Pago obtains banking license from BCRA to launch Mercado Banco' } }, 'https://a.com/1')
  const second = told({ headline: { es: '', en: 'Mercado Pago obtains banking license from the Central Bank of Argentina' } }, 'https://b.com/2')
  const later = told({ date: '2026-12-11', headline: { es: '', en: 'Mercado Pago obtains banking license in Chile' } }, 'https://c.com/3')
  const other = told({ headline: { es: '', en: 'Mercado Pago launches a credit card in Mexico' } }, 'https://d.com/4')
  assert.deepEqual(dedupeBriefs([first, second, later, other]), [first, later, other])
  assert.deepEqual(dedupeBriefs([second], [first]), [])
  assert.equal(dedupeBriefs([{ ...first, company: null }, { ...second, company: null }]).length, 2, 'without a company it can’t be sure')
})

test('pieces of the model’s own output are cut off the end', () => {
  // Both came back in live answers.
  assert.equal(plain('según la definición normativa.}}},top_results:[1,7,8]}\');', 200), 'según la definición normativa.')
  assert.equal(plain('what is publicly documented.}}},top_results:[1,2]} outreach_data:{} }finish(content={companies:{', 200), 'what is publicly documented.')
  assert.equal(plain('Un tope {opcional} de 1.000 UVB (2026).', 200), 'Un tope {opcional} de 1.000 UVB (2026).')
})

test('numbers in Spanish are written the Spanish way, and only when there is no doubt', () => {
  assert.deepEqual(tidyPair({ es: 'en sus 2,000 tiendas y 7,234 cajeros', en: 'at its 2,000 stores and 7,234 ATMs' }), { es: 'en sus 2.000 tiendas y 7.234 cajeros', en: 'at its 2,000 stores and 7,234 ATMs' })
  assert.equal(tidySpanish('US$1,234.56, 1,250,000 usuarios, 22,000 tiendas.'), 'US$1.234,56, 1.250.000 usuarios, 22.000 tiendas.')
  assert.equal(tidySpanish('un TPV de $18.3 mil millones, $76.2 millones y 1.30% en crédito'), 'un TPV de $18,3 mil millones, $76,2 millones y 1,30% en crédito')
  for (const right of [
    'el dólar a 5,432 reales', 'una tasa de 4,125%', 'un 2,500 % más', '0,500 USD', '22.000 tiendas', 'US$14,5 millones', 'COP 5.798,30',
    'Transferencias 3.0', 'PL 4.308/2024', 'Resolución 5.050', 'los días 1,2 y 3', 'la versión 2.1 de la norma', '1.200 millones',
  ]) assert.equal(tidySpanish(right), right)
  assert.equal(tidySpanish("una alianza pa' que los usuarios sumen millas"), 'una alianza para que los usuarios sumen millas')
})

// The sources and sentences of the answers that were live on 16 December 2026.
const ARQ = [
  ['arqfinance.com', 'ARQ | Costes y comisiones de ARQ - Argentina'], ['bases.global66.com', 'TARIFAS DE LOS DEPÓSITOS ELECTRÓNICOS'],
  ['help.lemon.me', 'Comisiones y cargos que cobra Lemon | Centro de Ayuda | Lemon Argentina'], ['comercioelectronico.lat', 'Qué es Mercado Pago y cómo funciona: guía LATAM 2026'],
  ['mejorestools.com', 'ARQ (antes DolarApp): qué es y comisiones | Mejores Tools'], ['minuto60.com', '¿Es mejor ARQ o Global66 para ahorrar dólares e invertir? | Minuto60'],
  ['16idc.com', 'Mercado Pago: LATAM Acquiring, Wallet & Installments - 16IDC'], ['larepublica.co', '"Colombia es uno de los mercados líderes para ARQ"'],
].map(([domain, title]) => ({ domain, title }))
const FIRMS = ['ARQ (DolarApp)', 'Global66', 'Lemon', 'Mercado Pago (MercadoLibre)']
const credits = (text: string) => unlistedCredits(text, ARQ, FIRMS)

test('who a text credits without listing is found', () => {
  assert.deepEqual(credits('ARQ emite Mastercard (sin markup de cambio según Finflags; en Argentina la física global cuesta 2,99 USDs).'), ['Finflags'])
  assert.deepEqual(credits('Lemon emite Visa prepaga en Argentina, Perú, Colombia y Brasil según UCard Radar. Mercado Pago ofrece tarjetas.'), ['UCard Radar'])
  assert.deepEqual(credits('Lemon: tarjeta disponible en Argentina, Perú, Colombia y Brasil (UCard Radar, 5/12/2026); su sitio oficial enfatiza Argentina.'), ['UCard Radar'])
  assert.deepEqual(credits('Brasil cerró operaciones en septiembre 2026 según UCard Observer y Sweepbase.'), ['UCard Observer', 'Sweepbase'])
  assert.deepEqual(credits('Card shipping is $4.99 per neobanks.fyi, according to Finflags (Finflags, October 2026).'), ['neobanks.fyi', 'Finflags'])
  assert.deepEqual(credits('iKiwi (March 19, 2026) reported 21.55%; other rates differ (December 2026, Sweepbase).').sort(), ['Sweepbase', 'iKiwi'])
})

test('listed pages, regulators, laws, units and the firms themselves are not reported', () => {
  for (const text of [
    'Hasta 3,1% E.A. según Minuto60, y 1,49% a 35 días según 16IDC.', 'Según su sitio (actualizado 7/12/2026), ARQ abre cuenta gratis.',
    'La República (March 19, 2026) reported 6%, and Diario La República, 4%; according to La República it rose.',
    'Comisiones en Argentina, según fuentes de terceros, de ~6,29% + IVA.', 'Lanzada en mayo (anuncio de Lemon, mayo 2026).',
    'De acuerdo con el Banco Central de Chile y según la CMF, rige desde julio.', 'Según la Resolución BCB nº 520 y de acuerdo con la Ley 27.739.',
    'According to Mercado Libre and per ARQ’s Colombia director, volume grew 280%.', 'El 31,9% según el INDEC y, de acuerdo con el Banco Mundial, baja.',
    'A cap of 1,000 UVB per transaction, 3.49% + MXN 4 per USDT, and 12 USD per Wire.', 'Usa dólares digitales (USDT), PSP (PSPCP) y Ley Fintech (Chile, 2023).',
    'DolarApp (March 2, 2026), Prestige (USD 199/year) y Serie C (noviembre 2026).', 'Los costos varían según Colombia o México.',
  ]) assert.deepEqual(credits(text), [], text)
})

test('a finding says whom it credits without listing, in new answers and in stored ones', () => {
  const detail = 'La norma alcanza a las billeteras desde diciembre según Finflags.'
  const { result } = research(simple({ findings: [{ ...finding, detail }] }))
  assert.deepEqual(result.findings[0].unlisted, ['Finflags'])
  const { unlisted, ...older } = result.findings[0]
  assert.ok(unlisted)
  const stored = { ...result, findings: [older], uncertainty: 'Faltan 2,000 datos.}}},top_results:[1]}' }
  const checked = checkResearch(stored, 'es')
  assert.deepEqual([checked.findings[0].unlisted, checked.uncertainty], [['Finflags'], 'Faltan 2.000 datos.'])
  assert.deepEqual(checkResearch(checked, 'es'), checked, 'checking twice changes nothing')
  assert.ok(!('unlisted' in research(simple()).result.findings[0]))
})

const PAGES = [page('https://www.bcra.gob.ar/a'), page('https://example.com/b'), page('https://example.com/c')]
const table = (comparison: unknown, ...grounding: ReturnType<typeof ground>[]) =>
  research(simple({ comparison }, PAGES, [ground('findings[0].detail', PAGES[0].url), ...grounding])).result

test('a comparison becomes a table, each row with its pages', () => {
  const lines = ['Aspecto | ARQ | Lemon', '--- | --- | ---', '| Retiro en cajero | 1% | - |', 'Cuentas | 2,000 | <b>3</b>']
  const result = table(lines, ground('comparison', PAGES[1].url), ground('comparison[3]', PAGES[2].url))
  assert.deepEqual(result.comparison, {
    columns: ['ARQ', 'Lemon'],
    rows: [{ label: 'Retiro en cajero', cells: ['1%', 'Sin dato'], citations: [1] }, { label: 'Cuentas', cells: ['2.000', '3'], citations: [2] }],
  })
  assert.deepEqual(result.sources.map(({ url }) => url), PAGES.map(({ url }) => url))
})

test('a broken table is left out, and a broken row doesn’t take the rest with it', () => {
  const all = ground('comparison', PAGES[1].url)
  const good = ['Aspecto | A | B', 'Uno | 1 | 2', 'Dos | 3 | 4']
  assert.equal(table([...good, 'Tres | 5', 'Cuatro | 6 | 7 | 8', ' | 9 | 9', 'Cinco | - | n/a', 7], all).comparison?.rows.length, 2)
  assert.equal(table([good[0], ...Array.from({ length: 15 }, (_, at) => `Fila ${at} | 1 | 2`)], all).comparison?.rows.length, 8)
  for (const bad of [undefined, [], 'x', good.slice(0, 2), ['Aspecto | A', 'Uno | 1', 'Dos | 2'], ['Aspecto | A | A', 'Uno | 1 | 2', 'Dos | 3 | 4'], ['Aspecto | A | ', 'Uno | 1 | 2', 'Dos | 3 | 4'], [`Aspecto${' | Firma'.repeat(6)}`, 'x', 'y']]) {
    assert.equal(table(bad, all).comparison, null, JSON.stringify(bad))
  }
  assert.equal(table(good).comparison, null, 'no page stands behind it')
  assert.equal(table(good, ground('comparison[1]', PAGES[1].url)).comparison, null, 'only one row has a page')
})
