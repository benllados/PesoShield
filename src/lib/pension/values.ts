/** Reads money, months and days from printed text. Returns null rather than guess. */
import type { PensionCurrency } from './contract.ts'

export interface Money {
  /** Always positive. `negative` keeps the sign. */
  value: number
  negative: boolean
  /** False when the text had to be repaired to make sense of it. */
  clean: boolean
  /** Cents were printed. Without them it may be an ID number. */
  cents: boolean
  currency: CurrencyMark | null
}

/** A plain "$" is not enough to know the currency. */
export type CurrencyMark = PensionCurrency | '$'

export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

export function currencyMark(text: string): CurrencyMark | null {
  const t = plain(text).replace(/[().:\-]/g, '')
  if (/^(us\$|u\$s|u\$d|uss|usd|usd\$|\$usd|dolar|dolares)$/.test(t)) return 'USD'
  if (/^(€|eur|euro|euros)$/.test(t)) return 'EUR'
  if (/^(ars|ar\$|\$ars|pesos)$/.test(t)) return 'ARS'
  return t === '$' ? '$' : null
}

const MARK = String.raw`(?:US\$|U\$S|USD|EUR|ARS|AR\$|\$|€)`

/** Null unless the text is, as a whole, one amount. */
export function readMoney(text: string): Money | null {
  let t = text.trim().replace(/^[|:;'"_]+|[|:;'"_]+$/g, '')
  let negative = false
  let currency: CurrencyMark | null = null

  if (/^\(.*\)$/.test(t)) {
    negative = true
    t = t.slice(1, -1)
  }
  // The sign can come before or after the currency: "-$ 5", "$ -5", "5-".
  const before = t.match(new RegExp(`^([-–—−]?)\\s*(${MARK}?)\\s*([-–—−]?)\\s*`, 'i'))
  if (before) {
    if (before[1] || before[3]) negative = true
    if (before[2]) currency = currencyMark(before[2])
    t = t.slice(before[0].length)
  }
  const after = t.match(new RegExp(`\\s*([-–—−]?)\\s*(${MARK}?)$`, 'i'))
  if (after?.[0]) {
    if (after[1]) negative = true
    if (after[2]) currency = currencyMark(after[2])
    t = t.slice(0, t.length - after[0].length)
  }
  t = t.replace(/[.,]$/, '')

  let clean = true
  // Letters that a camera takes for digits, and only among real digits.
  if (/[OoIl|]/.test(t) && t.replace(/\D/g, '').length >= 3 && /^[\dOoIl|.,]+$/.test(t)) {
    t = t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1')
    clean = false
  }

  const result = (digits: string, cents: string | null, ok: boolean): Money | null => {
    // "028,03" is the tail of a longer number whose start was not seen.
    if (/^0\d/.test(digits)) return null
    const value = Number(`${digits.replace(/\D/g, '')}.${cents ?? '0'}`)
    return Number.isFinite(value) && value < 1e12 ? { value, negative, clean: clean && ok, cents: cents !== null, currency } : null
  }

  let m: RegExpMatchArray | null
  if ((m = t.match(/^(\d{1,3}(?:\.\d{3})+|\d{1,9}),(\d{2})$/))) return result(m[1], m[2], true)
  if ((m = t.match(/^(\d{1,3}(?:,\d{3})+)\.(\d{2})$/))) return result(m[1], m[2], true)
  if ((m = t.match(/^\d{1,3}(?:\.\d{3})+$/))) return result(m[0], null, true)
  // From here on a separator was lost or misread.
  if ((m = t.match(/^(\d{1,3}(?:[.,]\d{3})+)[.,](\d{2})$/))) return result(m[1], m[2], false)
  if ((m = t.match(/^(\d{1,9})\.(\d{2})$/))) return result(m[1], m[2], false)
  if ((m = t.match(/^(\d{1,3}(?:\.\d{3})*\.\d{3})(\d{2})$/))) return result(m[1], m[2], false)
  return null
}

const MONTHS = [
  ['enero', 'ene', 'january', 'jan'],
  ['febrero', 'feb', 'february'],
  ['marzo', 'mar', 'march'],
  ['abril', 'abr', 'april', 'apr'],
  ['mayo', 'may'],
  ['junio', 'jun', 'june'],
  ['julio', 'jul', 'july'],
  ['agosto', 'ago', 'august', 'aug'],
  ['septiembre', 'setiembre', 'sept', 'sep', 'set', 'september'],
  ['octubre', 'oct', 'october'],
  ['noviembre', 'nov', 'november'],
  ['diciembre', 'dic', 'december', 'dec'],
]
const MONTH_OF = new Map(MONTHS.flatMap((names, i) => names.map((name) => [name, i + 1] as const)))
const NAME = [...MONTH_OF.keys()].sort((a, b) => b.length - a.length).join('|')

export interface Found {
  value: string
  /** Where it sits in the searched text. */
  start: number
  end: number
}

const pad = (n: number) => String(n).padStart(2, '0')
const fullYear = (text: string) => (text.length === 2 ? 2000 + Number(text) : Number(text))
const believable = (year: number) => year >= 2000 && year <= 2099

function day(d: number, m: number, year: number) {
  const date = new Date(Date.UTC(year, m - 1, d))
  const real = date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  return real && believable(year) ? `${year}-${pad(m)}-${pad(d)}` : null
}

/**
 * Every full date in `text`, which must already be plain.
 *
 * A lone digit just before ("1 0/11/2026") means a number came apart, so the
 * rest of it cannot be trusted.
 */
export function findDates(text: string): Found[] {
  const found: Found[] = []
  const add = (m: RegExpMatchArray, value: string | null) => {
    if (value) found.push({ value, start: m.index!, end: m.index! + m[0].length })
  }
  for (const m of text.matchAll(/(?<![\d/.,-])(?<!(?<!\d)\d )(\d{1,2}) ?([/.-]) ?(\d{1,2}) ?\2 ?(\d{4}|\d{2})(?![\d/]|[.,-]\d)/g)) {
    add(m, day(Number(m[1]), Number(m[3]), fullYear(m[4])))
  }
  for (const m of text.matchAll(/(?<![\d/.,-])(\d{4})-(\d{2})-(\d{2})(?![\d/-])/g)) add(m, day(Number(m[3]), Number(m[2]), Number(m[1])))
  const named = new RegExp(`(?<![\\d/.,-])(?<!(?<!\\d)\\d )(\\d{1,2})[ /-]?(?:de )?(${NAME})\\.?[ /-]?(?:del? )?(\\d{4})(?!\\d)`, 'g')
  for (const m of text.matchAll(named)) add(m, day(Number(m[1]), MONTH_OF.get(m[2])!, Number(m[3])))
  return found.sort((a, b) => a.start - b.start)
}

/** Every month with a year in `text`, which must already be plain. */
export function findMonths(text: string): Found[] {
  const dates = findDates(text)
  const found: Found[] = []
  const add = (m: RegExpMatchArray, month: number, year: number) => {
    const start = m.index!
    const end = start + m[0].length
    if (month < 1 || month > 12 || !believable(year)) return
    if (dates.some((d) => start < d.end && end > d.start)) return
    found.push({ value: `${year}-${pad(month)}`, start, end })
  }
  for (const m of text.matchAll(/(?<![\d/.,-])(?<!(?<!\d)\d )(\d{1,2}) ?[/-] ?(\d{4})(?![\d/]|[.,-]\d)/g)) add(m, Number(m[1]), Number(m[2]))
  for (const m of text.matchAll(/(?<![\d/.,-])(\d{4})[/-](\d{2})(?![\d/-])/g)) add(m, Number(m[2]), Number(m[1]))
  // "11/26" could be a day and a month, so it needs a year that is no month.
  for (const m of text.matchAll(/(?<![\d/.,-])(?<!(?<!\d)\d )(\d{2})\/(\d{2})(?![\d/]|[.,-]\d)/g)) if (Number(m[2]) > 12) add(m, Number(m[1]), fullYear(m[2]))
  for (const m of text.matchAll(new RegExp(`(?<![a-z])(${NAME})\\.?[ /-]{0,2}(?:del? )?(\\d{4}|\\d{2})(?![\\d/]|[.,-]\\d)`, 'g'))) {
    add(m, MONTH_OF.get(m[1])!, fullYear(m[2]))
  }
  // "01/11/2026 al 30/11/2026" names a month by its first and last day.
  for (let i = 1; i < dates.length; i++) {
    const [a, b] = [dates[i - 1], dates[i]]
    const between = text.slice(a.end, b.start)
    if (/^ ?(al|a|hasta|-) ?(el )?$/.test(between) && a.value.slice(0, 7) === b.value.slice(0, 7)) {
      found.push({ value: a.value.slice(0, 7), start: a.start, end: b.end })
    }
  }
  return found.sort((a, b) => a.start - b.start)
}
