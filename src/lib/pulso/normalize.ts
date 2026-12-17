/**
 * Turns Exa's raw answer into what the site stores. The answer is written by a
 * model reading other people's pages, so none of it is trusted: text is reduced
 * to plain text, everything is bounded, and links come only from the pages the
 * search returned. In the first live test the model misspelled a URL it wrote.
 */
import { createHash } from 'node:crypto'

import { COMPANIES, REGULATORS } from '../../data/pulso/catalog.ts'
import { domainOf, tierOf } from '../../data/pulso/sources.ts'
import type { Topic } from '../../data/pulso/types.ts'
import {
  CATEGORIES, COMPANY_EVENTS, COUNTRIES, REGULATION_STATUS,
  type RegulationStatus, type Bilingual, type Brief, type Category, type CompanyEvent, type Comparison, type Finding, type Mode, type PulsoLang, type Report,
  type ResearchResult, type Source,
} from './contract.ts'
import { UNKNOWN, WINDOW_DAYS } from './prompts.ts'
import { normalizeQuestion, questionProblem } from './question.ts'

type Dict = Record<string, unknown>
const dict = (value: unknown): Dict => (typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Dict : {})
const array = (value: unknown, max: number): unknown[] => (Array.isArray(value) ? value.slice(0, max) : [])
const oneOf = <T extends string>(value: unknown, options: readonly T[]): T | null => options.find((option) => option === value) ?? null

// ---------- Text ----------

/** Plain text on one line: no tags, links, addresses or invisible characters. */
export function plain(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const text = value
    .slice(0, max * 4)
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/[\p{Cf}\p{Co}\p{Cs}]/gu, '')
    .replace(/<(script|style)\b[^>]*>.*?<\/\1\s*>/gi, ' ')
    .replace(/<!--.*?-->|<\/?[a-z][^>]*>/gi, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\b(?:[a-z][a-z\d+.-]*:\/\/|www\.)[^\s<>"'”»)\]]+/gi, '')
    .replace(/\b(?:[a-z\d-]+\.)+[a-z]{2,}\/[^\s<>"'”»)\]]*/gi, '')
    // Two live answers ended in pieces of the model's own output: "…normativa.}}},top_results:[1,7,8]}".
    .replace(/[\]"']*\}\s*[\]},].*$/, '')
    .replace(/\*\*|__|`+|\[\d+\]/g, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:])/g, '$1')
    .trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).replace(/[\s,;:.]+$/, '')}…`
}

/**
 * Spanish writes 2.000 and 1,5. "5,432" could be either one, so a comma changes only when
 * the number can't be a decimal: the English text has it too, it repeats, or it ends in 00.
 */
export function tidySpanish(text: string, english = ''): string {
  return text
    .replace(/(?<![\p{L}\d.,])[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{1,2})?(?![\d%]|[.,]\d| ?%| por ciento)/gu, (number) => {
      const sure = /,\d{3},|\.|00$/.test(number) || (english.match(/\d[\d.,]*\d/g) ?? [] as string[]).some((one) => one === number)
      return sure ? number.replace(/[.,]/g, (mark) => (mark === ',' ? '.' : ',')) : number
    })
    .replace(/(?<![\d.,])(\d{1,3})\.(\d{1,2})(?= ?%| (?:mil(?:lones)?|billones|por ciento)(?!\p{L}))/gu, '$1,$2')
    .replace(/(?<!\p{L})(p)a['’](?= (?:que|el|la|los|las)(?!\p{L}))/giu, '$1ara')
}

const words = (list: string) => new Set(list.split(' '))
// Only words the three languages don't share, or that one uses far more than the others.
const STOPWORDS: Record<'es' | 'pt' | 'en', Set<string>> = {
  es: words('el la los las del y con una un en es al más su sus lo según fue son ya hasta pero también esta este sin ser hay muy cuando donde quien sobre'),
  pt: words('os as do da das em com uma um ao aos à às não são é foi mais ou seu sua seus suas pelo pela pelos pelas na nas nos até também esta este sem ser há muito quando onde quem sobre'),
  en: words('the of and to in for is on with by from that its are has have will was were which an at this be been it or not new'),
}

/**
 * Whether a text is in the language it should be. Spanish and Portuguese share
 * many words, so it compares counts. Too little text to tell counts as right.
 */
export function looksLike(lang: PulsoLang, text: string): boolean {
  const tokens = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const score = { es: 0, pt: 0, en: 0 }
  for (const token of tokens) {
    for (const each of ['es', 'pt', 'en'] as const) if (STOPWORDS[each].has(token)) score[each] += 1
    if (/(?:ção|ções|ões|ão|nh[oa]s?)$/.test(token)) score.pt += 1
    if (/(?:ción|ciones|ñ[oa]s?)$/.test(token)) score.es += 1
  }
  const others = Math.max(...(['es', 'pt', 'en'] as const).filter((each) => each !== lang).map((each) => score[each]))
  return others < 2 || score[lang] >= others
}

// ---------- Dates ----------

/** A real calendar day, or null. Accepts a date with a time after it. */
export function validDay(value: unknown): string | null {
  const day = typeof value === 'string' ? /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/.exec(value.trim())?.[1] : null
  if (!day || day < '1990') return null
  const date = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day) ? day : null
}

const pastDay = (value: unknown, today: string) => {
  const day = validDay(value)
  return day && day <= today ? day : null
}

const daysApart = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

// ---------- Sources ----------

const TRACKING = /^(?:utm_\w+|fbclid|gclid|dclid|msclkid|mc_[ce]id|igshid|_ga|_gl|yclid|ref_src|cmpid|srsltid)$/i

/** The address to show: web pages only, without tracking, or null. */
function cleanUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password || !url.hostname.includes('.')) return null
  url.hash = ''
  const tracking = [...url.searchParams.keys()].filter((key) => TRACKING.test(key))
  // Touching the parameters rewrites the whole query, so leave clean addresses as they came.
  for (const key of tracking) url.searchParams.delete(key)
  return url.href
}

/** The same page under http or https, with or without www or a final slash. */
function pageKey(value: unknown): string | null {
  const clean = cleanUrl(value)
  if (!clean) return null
  const url = new URL(clean)
  return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}${url.search}`
}

/** The pages the search returned, by address. Nothing else may be cited. */
function readSources(raw: Dict, today: string): Map<string, Source> {
  const found = new Map<string, Source>()
  for (const entry of array(raw.results, 50)) {
    const result = dict(entry)
    const url = cleanUrl(result.url)
    const key = pageKey(result.url)
    if (!url || !key || found.has(key)) continue
    const domain = domainOf(url)
    found.set(key, {
      url,
      domain,
      title: plain(result.title, 200) || domain,
      published: pastDay(result.publishedDate, today),
      tier: tierOf(domain),
    })
  }
  return found
}

/** Citations per field, as keys of pages that were really returned. */
function readGrounding(raw: Dict, sources: Map<string, Source>): Map<string, string[]> {
  const byField = new Map<string, string[]>()
  for (const entry of array(dict(raw.output).grounding, 400)) {
    const { field, citations } = dict(entry)
    if (typeof field !== 'string') continue
    const keys = array(citations, 30)
      .map((citation) => pageKey(dict(citation).url))
      .filter((key): key is string => key !== null && sources.has(key))
    byField.set(field, [...new Set([...(byField.get(field) ?? []), ...keys])])
  }
  return byField
}

/** Every page cited for one item, most cited first. */
function itemSources(grounding: Map<string, string[]>, item: string): string[] {
  const counts = new Map<string, number>()
  for (const [field, keys] of grounding) {
    if (field !== item && !field.startsWith(`${item}.`)) continue
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([key]) => key)
}

function readContent(raw: Dict): Dict {
  const content = dict(raw.output).content
  if (typeof content !== 'string') return dict(content)
  try {
    return dict(JSON.parse(content))
  } catch {
    return {}
  }
}

// ---------- Research ----------

const PUBLIC_BODY = /\b(?:banco central|central bank|banco de (?:la republica|mexico)|banxico|comision (?:nacional|para)|comissao de valores|conselho (?:monetario|de controle)|superintendencia|superfinanciera|ministerio|ministry|secretaria|senado|senate|congreso|congresso|camara dos|camara de diputados|receita federal|federal reserve|gobierno|governo|government|tesoro nacional|tesouro nacional|fondo monetario|regulator|boletin oficial|bcra|cnv|uif|arca|afip|bcb|cvm|coaf|cnbv|condusef|cmf|sii)\b/

function isPublicBody(name: string): boolean {
  const flat = normalizeQuestion(name)
  return PUBLIC_BODY.test(flat)
    || REGULATORS.some((regulator) => flat === normalizeQuestion(regulator.short) || flat === normalizeQuestion(regulator.name))
}

const uniqueNames = (value: unknown, max: number) => {
  const names = array(value, 40).map((name) => plain(name, 80)).filter(Boolean)
  const flat = names.map(normalizeQuestion)
  return names.filter((_, at) => flat.indexOf(flat[at]) === at).slice(0, max)
}

const squash = (text: string) => normalizeQuestion(text).replace(/ /g, '')

const WORD = "(?:\\d*\\p{Lu}|i\\p{Lu})[\\p{L}\\d&’'+-]*(?:\\.[\\p{L}\\d]+)*"
const NAME = `(?:${WORD}(?: (?:(?:de|del|la|of|the|&) ){0,2}${WORD}){0,4}|[\\p{L}\\d-]+\\.(?:com|net|org|io|ai|fyi|app|lat|me)(?:\\.\\p{Ll}{2})?)`
const CREDIT = new RegExp(
  `(?:(?<!\\p{L})(?:[Ss]egún|[Dd]e acuerdo (?:con|a)|[Cc]itado por|[Aa]ccording to|[Cc]ited by|[Aa]s reported by|[Pp]er)) (?:(?:el|la|los|las|the|an?) )?(${NAME}(?: (?:y|and) ${NAME})?)`, 'gu')
const MONTH = '(?:[Jj]an|[Ee]ne|[Ff]eb|[Mm]a[ry]|[Aa][bp]r|[Jj]u[nl]|[Aa][gu][og]|[Ss]ep|[Oo]ct|[Nn]ov|[Dd]i?e?c)\\p{L}*\\.?'
/** "(Minuto60, dic. 2026)": a name with a date is a citation. A bare name in brackets usually isn't. */
const DATED = new RegExp(`^(${NAME}), (?:${MONTH}|\\d{1,2}[/ .-]|20\\d{2}$)`, 'u')
const DATE_FIRST = new RegExp(`^(?:${MONTH}[ \\d,.]*20\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|20\\d{2}), (${NAME})$`, 'u')
/** "La República (March 19, 2026) reported that…" */
const REPORTS = new RegExp(`(?<![\\p{L}] )(${NAME}) \\([^()]*20\\d{2}\\) (?:reports?|reported|says?|said|states?|stated|published|inform[aó]|report[aó]|public[aó]|dice|dijo|señal[aó]|indic[aó])(?!\\p{L})`, 'gu')
const OUTLET = new RegExp(`^(${NAME})$`, 'u')
const LIKE_OUTLET = /\b(?:radar|news|noticias|times|review|journal|diario|blog|insights|research|magazine|tracker|flags)\b|\.\p{Ll}{2,}$/iu

/** Laws, places, months and bodies whose figures others are right to report. */
const NOT_A_PUBLISHER = new RegExp(
  '^(?:ley|law|act|resolu|circular|decre|comunicacion|communication|norma|regulation|directiv|articulo|article|serie|series|pix|spei|bre b|usd|iva|vat|wire|ach|swift|sepa'
  + '|argentina|mexico|bra[sz]il|colombia|chile|peru|uruguay|ecuador|bolivia|paraguay|latin america|america latina|latam'
  + '|january|february|march|april|may|june|july|august|september|october|november|december)\\b'
  + '|\\b(?:indec|inegi|ibge|dane|ine|fmi|imf|bis|bid|idb|iadb|ocde|oecd|cepal|eclac|gafi|fatf|gafilat|fsb|bndes|sec|banco mundial|world bank|banco interamericano)\\b')

/**
 * Who a text credits without being one of its sources: a live answer gave card fees
 * "según Finflags", a site the search never returned. Regulators and the firms being
 * discussed may be quoted through somebody else's page, so they don't count.
 */
export function unlistedCredits(text: string, sources: Pick<Source, 'domain' | 'title'>[], firms: string[]): string[] {
  const credited = [...text.matchAll(CREDIT)]
    // "1.000 por UVB" in English is "per UVB": capitals after "per" are a unit.
    .filter(([all, names]) => !/^per/i.test(all) || /\p{Ll}/u.test(names))
    .flatMap(([, names]) => names.split(/ (?:y|and) /))
  for (const [, name] of text.matchAll(REPORTS)) credited.push(name)
  for (const [, inside] of text.matchAll(/\(([^()]{2,120})\)/g)) {
    for (const part of inside.split(/; ?/)) {
      const name = DATED.exec(part)?.[1] ?? DATE_FIRST.exec(part)?.[1] ?? OUTLET.exec(part)?.[1]
      if (name && (!OUTLET.test(part) || LIKE_OUTLET.test(name))) credited.push(name)
    }
  }
  const discussed = [...COMPANIES.map(({ name }) => name), ...firms.flatMap((firm) => firm.split(/[()/]/))].map(normalizeQuestion).filter(Boolean)
  const names = credited.map((name) => name.replace(/['’]s\b.*$/, '').replace(/[.'’-]+$/, '')).filter((name) => {
    const flat = normalizeQuestion(name)
    const tight = squash(name)
    if (tight.length < 3 || NOT_A_PUBLISHER.test(flat) || isPublicBody(name)) return false
    if (discussed.some((firm) => ` ${flat} `.includes(` ${firm} `) || ` ${firm} `.includes(` ${flat} `) || firm.replace(/ /g, '') === tight)) return false
    return !sources.some(({ domain, title }) => squash(domain).includes(tight) || ` ${normalizeQuestion(title)} `.includes(` ${flat} `) || squash(title).includes(tight)
      // "Diario La Nación" is lanacion.com.ar.
      || domain.split('.').some((label) => label.length >= 5 && tight.includes(squash(label))))
  })
  return names.filter((name, at) => names.findIndex((other) => squash(other) === squash(name)) === at).slice(0, 5)
}

/** The checks that only need the finished answer, so answers stored before them can get them too. */
export function checkResearch(result: ResearchResult, lang: PulsoLang): ResearchResult {
  const tidy = lang === 'es' ? (text: string) => tidySpanish(text) : (text: string) => text
  return {
    ...result,
    summary: tidy(plain(result.summary, 1800)),
    uncertainty: tidy(plain(result.uncertainty, 1500)),
    findings: result.findings.map(({ title, detail, citations }) => {
      const finding: Finding = { title: tidy(title), detail: tidy(detail), citations }
      const unlisted = unlistedCredits(`${title}. ${detail}`, result.sources, result.companies)
      return unlisted.length > 0 ? { ...finding, unlisted } : finding
    }),
  }
}

/**
 * Rows arrive as "Costo | 3 USD | 0,5%", as a table of objects would pass Exa's field limit.
 * Anything that isn't a clean table is left out. Exa ties citations to the list or to each
 * row; the row's own come first.
 */
function readComparison(value: unknown, grounding: Map<string, string[]>, lang: PulsoLang) {
  const read = array(value, 20).map((line, at) => ({
    at,
    cells: typeof line === 'string' ? line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => plain(cell, 160)) : [],
  })).filter(({ cells }) => !cells.every((cell) => /^[\s:-]*$/.test(cell)))
  const [head, ...body] = read
  const columns = head?.cells.slice(1) ?? []
  if (columns.length < 2 || columns.length > 5 || columns.some((name) => !name) || new Set(columns.map(normalizeQuestion)).size < columns.length) return null
  const rows = body.flatMap(({ at, cells: [label, ...cells] }) => {
    const own = grounding.get(`comparison[${at}]`)
    const keys = own?.length ? own : grounding.get('comparison') ?? []
    const filled = cells.map((cell) => (/^(?:[-–—?]|n\/?[ad])?$/i.test(cell) ? UNKNOWN[lang] : cell))
    if (!label || cells.length !== columns.length || keys.length === 0 || filled.every((cell) => cell === UNKNOWN[lang])) return []
    return [{ label, cells: filled, keys }]
  }).slice(0, 8)
  return rows.length < 2 ? null : { columns, rows }
}

export type ResearchOutcome =
  | { ok: true; result: ResearchResult; language: 'ok' | 'drifted' }
  | { ok: false; problem: 'empty' | 'ungrounded' }

export function normalizeResearch(value: unknown, lang: PulsoLang, today: string): ResearchOutcome {
  const raw = dict(value)
  const content = readContent(raw)
  const summary = plain(content.summary, 1800)
  const items = array(content.findings, 10).map(dict)
  if (!summary || items.length === 0) return { ok: false, problem: 'empty' }

  const sources = readSources(raw, today)
  const grounding = readGrounding(raw, sources)
  const cited: string[] = []
  const cite = (keys: string[]) => keys.slice(0, 8).map((key) => {
    if (!cited.includes(key)) cited.push(key)
    return cited.indexOf(key)
  })

  const summaryKeys = grounding.get('summary') ?? []
  const kept = items.flatMap((item, at) => {
    const title = plain(item.title, 180)
    const detail = plain(item.detail, 1500)
    // The pages behind the statement itself. The title's only stand in when it has none.
    const own = [grounding.get(`findings[${at}].detail`), grounding.get(`findings[${at}]`), grounding.get(`findings[${at}].title`)]
    const keys = own.find((list) => list && list.length > 0)
    return title && detail && keys ? [{ title, detail, keys }] : []
  })
  if (kept.length === 0) return { ok: false, problem: 'ungrounded' }

  const summaryCitations = cite(summaryKeys)
  const findings: Finding[] = kept.map(({ title, detail, keys }) => ({ title, detail, citations: cite(keys) }))
  const table = readComparison(content.comparison, grounding, lang)
  const tidy = (text: string) => (lang === 'es' ? tidySpanish(text) : text)
  const comparison: Comparison | null = table && {
    columns: table.columns,
    rows: table.rows.map(({ label, cells, keys }) => ({ label: tidy(label), cells: cells.map(tidy), citations: cite(keys) })),
  }
  const rest = [...sources.keys()].filter((key) => !cited.includes(key))
  const drifted = !looksLike(lang, summary) || findings.some(({ title, detail }) => !looksLike(lang, `${title}. ${detail}`))

  return {
    ok: true,
    language: drifted ? 'drifted' : 'ok',
    result: checkResearch({
      summary,
      summaryCitations,
      findings,
      comparison,
      companies: uniqueNames(content.companies, 20).filter((name) => !isPublicBody(name)),
      countries: uniqueNames(content.countries, 10),
      related: uniqueRelated(content.related_questions),
      uncertainty: plain(content.uncertainty, 1500),
      sources: [...cited, ...rest].slice(0, Math.max(cited.length, 20)).map((key) => sources.get(key)!),
    }, lang),
  }
}

/** Follow-ups become searches with one click, so each must pass as a question. */
const uniqueRelated = (value: unknown) =>
  [...new Set(array(value, 10).map((question) => plain(question, 400)))].filter((question) => questionProblem(question) === null).slice(0, 4)

const DRIFT_NOTE: Record<PulsoLang, string> = {
  es: 'Nota: parte de las conclusiones quedó en el idioma original de las fuentes.',
  en: 'Note: some of the findings were left in the language of the sources.',
}

/** Says so when the answer came back in another language. Asking again would cost another search. */
export function withLanguageNote(result: ResearchResult, lang: PulsoLang): ResearchResult {
  return { ...result, uncertainty: [result.uncertainty, DRIFT_NOTE[lang]].filter(Boolean).join(' ') }
}

// ---------- Briefs ----------

export const tidyPair = ({ es, en }: Bilingual): Bilingual => ({ es: tidySpanish(es, en), en })

const pair = (item: Dict, name: string, max: number): Bilingual | null => {
  const both = { es: plain(item[`${name}_es`], max), en: plain(item[`${name}_en`], max) }
  return both.es && both.en ? tidyPair(both) : null
}

const EVENT_CATEGORY: Partial<Record<CompanyEvent, Category>> = { funding: 'funding', expansion: 'expansion', regulation: 'regulation' }

function companySlug(name: unknown): string | null {
  const flat = normalizeQuestion(plain(name, 80).replace(/\(.*$/, ''))
  return COMPANIES.find((company) => normalizeQuestion(company.name) === flat)?.slug ?? null
}

function similarity(a: string, b: string): number {
  const [left, right] = [a, b].map((text) => new Set(normalizeQuestion(text).split(' ')))
  const shared = [...left].filter((word) => right.has(word)).length
  return shared / (left.size + right.size - shared)
}

/** Two tellings of one story: the same main page and headline, or the same company's news on the same days. */
function sameStory(a: Brief, b: Brief): boolean {
  const alike = similarity(a.headline.en, b.headline.en)
  const page = (brief: Brief) => pageKey(brief.sources[0]?.url)
  if (page(a) === page(b) && alike >= 0.6) return true
  if (!a.company || a.company !== b.company || !a.date || !b.date || Math.abs(daysApart(a.date, b.date)) > 2) return false
  const pages = new Set(a.sources.map((source) => pageKey(source.url)))
  return alike >= 0.4 || (a.category === b.category && b.sources.some((source) => pages.has(pageKey(source.url))))
}

/** Keeps the first telling of each story, and none already in `known`. */
export function dedupeBriefs(briefs: Brief[], known: Brief[] = []): Brief[] {
  const kept: Brief[] = []
  for (const brief of briefs) if (![...known, ...kept].some((told) => sameStory(told, brief))) kept.push(brief)
  return kept
}

/** Government portals that several bodies share: an address there doesn't say which one spoke. */
const SHARED_PORTALS = ['gob.mx', 'gov.br', 'argentina.gob.ar']

/** The regulator whose own site is the main source. Exa allows ten fields, and this one can be read off the address. */
const issuer = ([main]: Source[]) => REGULATORS.find(({ domains }) => domains.some((domain) =>
  !SHARED_PORTALS.includes(domain) && (main.domain === domain || main.domain.endsWith(`.${domain}`))))?.name ?? null

/**
 * A rule counts as in force only from a start date that a source states. In the
 * first live run the model called a rule in force that started two weeks later.
 */
export function regulationStatus(claimed: RegulationStatus, effective: string | null | undefined, today: string): RegulationStatus {
  if (claimed !== 'in_force' && claimed !== 'approved') return claimed
  return effective && effective <= today ? 'in_force' : 'approved'
}

/** A rule approved last month may apply today, so stored items are read again against the calendar. */
export const withCurrentStatus = (brief: Brief, today: string): Brief =>
  (brief.status ? { ...brief, status: regulationStatus(brief.status, brief.effective, today) } : brief)

export type BriefsOutcome =
  | { ok: true; briefs: Brief[]; dropped: number }
  | { ok: false; problem: 'empty' }

export function normalizeBriefs(value: unknown, topic: Topic, today: string, mode: Mode, foundAt: string): BriefsOutcome {
  const raw = dict(value)
  const content = readContent(raw)
  if (!Array.isArray(content.items)) return { ok: false, problem: 'empty' }
  const sources = readSources(raw, today)
  const grounding = readGrounding(raw, sources)
  const items = array(content.items, 12)

  const briefs = items.flatMap((entry, at): Brief[] => {
    const item = dict(entry)
    const headline = pair(item, 'headline', 180)
    const summary = pair(item, 'summary', 700)
    const pages = itemSources(grounding, `items[${at}]`).slice(0, 5).map((key) => sources.get(key)!)
    if (!headline || !summary || pages.length === 0) return []
    if (!looksLike('es', `${headline.es}. ${summary.es}`) || !looksLike('en', `${headline.en}. ${summary.en}`)) return []

    const regulation = topic.kind === 'regulation'
    const stated = validDay(item.date)
    // A measure can apply from a future date, but nothing can have happened after today.
    if (!regulation && stated && stated > today) return []
    const date = (stated && stated <= today ? stated : null) ?? pages.find((page) => page.published)?.published ?? null
    if (!regulation && (!date || daysApart(date, today) > WINDOW_DAYS)) return []

    const effective = regulation ? validDay(item.effective_date) : null
    const event = topic.kind === 'company' ? oneOf(item.event, COMPANY_EVENTS) ?? 'other' : null
    const country = item.country === 'regional' ? null : oneOf(item.country, COUNTRIES) ?? topic.country
    const company = topic.company ?? (topic.kind === 'news' ? companySlug(item.company) : null)
    const id = createHash('sha256')
      .update([topic.kind, company ?? country ?? '', pages[0].url, date ?? '', headline.en].join('|'))
      .digest('hex').slice(0, 20)
    return [{
      // Example rows must never take the place of a real one.
      id: mode === 'fixture' ? `fx-${id}` : id,
      kind: topic.kind,
      category: (topic.kind === 'news' ? oneOf(item.category, CATEGORIES) : event && EVENT_CATEGORY[event]) ?? topic.category,
      country,
      company,
      event,
      date,
      headline,
      summary,
      status: regulation ? regulationStatus(oneOf(item.status, REGULATION_STATUS) ?? 'unclear', effective, today) : null,
      effective,
      institution: regulation ? issuer(pages) : null,
      impact: regulation ? pair(item, 'impact', 400) : null,
      sources: pages,
      mode,
      foundAt,
    }]
  })
  const unique = dedupeBriefs(briefs)
  return { ok: true, briefs: unique, dropped: items.length - unique.length }
}

// ---------- Weekly report ----------

export type ReportText = Pick<Report, 'overview' | 'overviewSources' | 'opportunities'>
export type ReportOutcome = { ok: true; text: ReportText } | { ok: false; problem: 'empty' | 'ungrounded' }

export function normalizeReport(value: unknown, today: string): ReportOutcome {
  const raw = dict(value)
  const content = readContent(raw)
  const overview = pair(content, 'overview', 2000)
  if (!overview || !looksLike('es', overview.es) || !looksLike('en', overview.en)) return { ok: false, problem: 'empty' }
  const sources = readSources(raw, today)
  const grounding = readGrounding(raw, sources)
  const pages = (keys: string[]) => keys.slice(0, 8).map((key) => sources.get(key)!)
  const overviewSources = pages([...new Set(['overview_es', 'overview_en'].flatMap((field) => grounding.get(field) ?? []))])
  if (overviewSources.length === 0) return { ok: false, problem: 'ungrounded' }
  const opportunities = array(content.opportunities, 6).flatMap((entry, at) => {
    const item = dict(entry)
    const title = pair(item, 'title', 160)
    const detail = pair(item, 'detail', 700)
    const own = pages(itemSources(grounding, `opportunities[${at}]`))
    return title && detail && own.length > 0 ? [{ title, detail, sources: own }] : []
  })
  return { ok: true, text: { overview, overviewSources, opportunities } }
}
