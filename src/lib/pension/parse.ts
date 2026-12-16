/**
 * Finds the pension figures in a page of positioned words.
 *
 * Everything here is pure, so the rules can be tested without opening a file.
 * The one rule above all others: a wrong value marked "sure" is the worst
 * result, so anything that cannot be cross-checked is marked "check".
 */
import type { FieldReading, PensionCurrency, PensionFields, PensionReading } from './contract.ts'
import { toRows, type Page, type Row } from './layout.ts'
import { currencyMark, findDates, findMonths, plain, readMoney, type CurrencyMark, type Found, type Money } from './values.ts'

/** Word confidence (0 to 100) below which a recognised word is not "read cleanly". */
const LEGIBLE = { money: 60, date: 85 }
/** Below this, a figure is only kept when the arithmetic confirms it. */
const FAINT = 30

/** The contract's tolerance for rounding in the printed totals. */
const ROUNDING = 1

type Figure = 'gross' | 'deductions' | 'net'
type LabelKind = Figure | 'period' | 'payment' | 'total' | 'other'

/** Small words carry no meaning in a label, and cameras often miss them. */
const SMALL = new Set(['a', 'al', 'de', 'del', 'el', 'en', 'la', 'las', 'lo', 'los', 'su', 'sus', 'the', 'of', 'to'])

/** Labels without their small words: "Neto a cobrar" is "neto cobrar". */
const STRONG: [LabelKind, string[]][] = [
  ['net', ['neto cobrar', 'neto percibir', 'neto pagar', 'neto depositar', 'neto acreditar', 'neto liquidar', 'liquido cobrar', 'liquido percibir', 'liquido pagar', 'liquido depositar', 'total neto', 'total liquido', 'neto total', 'liquido total', 'importe neto', 'importe liquido', 'haber neto', 'haberes netos', 'total haberes netos', 'pension neta', 'total cobrar', 'total percibir', 'importe cobrar', 'importe percibir', 'monto cobrar', 'importe depositado', 'importe acreditado', 'net amount', 'net payment', 'net pension']],
  ['gross', ['total haberes', 'total haberes brutos', 'total haber', 'total bruto', 'total haber bruto', 'bruto total', 'haber bruto', 'haberes brutos', 'importe bruto', 'pension bruta', 'total asignaciones', 'total remuneraciones', 'total ingresos', 'total devengado', 'importe integro', 'total integro', 'gross amount', 'gross payment', 'gross pension']],
  ['deductions', ['total descuentos', 'total descuento', 'total deducciones', 'total retenciones', 'total retenido', 'descuentos totales', 'total deductions']],
  // Parts of a total. Named so that nobody mistakes them for the whole.
  ['other', ['total remunerativo', 'total no remunerativo', 'total haberes con aporte', 'total haberes sin aporte', 'total haberes con aportes', 'total haberes sin aportes', 'total aportes', 'neto gravado', 'base imponible']],
  ['period', ['periodo', 'mensual', 'mes', 'mes liquidado', 'mes liquidacion', 'mes pago', 'mes pension', 'haberes mes', 'haber mes', 'periodo liquidado', 'periodo pago', 'periodo liquidacion', 'liquidacion', 'correspondiente', 'period']],
  ['payment', ['fecha pago', 'fecha cobro', 'fecha deposito', 'fecha acreditacion', 'dia pago', 'dia cobro', 'acreditacion cuenta', 'acreditacion', 'partir', 'disponible desde', 'pagadero', 'payment date']],
]
/** Only trusted when nothing else shares the space before the amount. */
const WEAK: [LabelKind, string[]][] = [
  ['net', ['neto', 'liquido']],
  ['gross', ['bruto', 'haberes']],
  ['deductions', ['descuentos', 'deducciones', 'retenciones']],
  ['total', ['total', 'totales']],
]
interface LabelRule {
  kind: LabelKind
  words: string[]
  strong: boolean
}
const RULES: LabelRule[] = [STRONG, WEAK]
  .flatMap((group) => group.flatMap(([kind, labels]) => labels.map((label) => ({ kind, words: label.split(' '), strong: group === STRONG }))))
  .sort((a, b) => b.words.length - a.words.length)

const EARNINGS = new Set(['haberes', 'haber', 'asignaciones', 'remuneraciones', 'ingresos', 'earnings'])
const DEDUCTIONS = new Set(['descuentos', 'descuento', 'deducciones', 'retenciones', 'egresos', 'deductions'])
const HEADER_EXTRAS = new Set(['importe', 'importes', 'con', 'sin', 'aporte', 'aportes', 'bruto', 'brutos', 'remunerativos', 'no', 'detalle'])

const NOT_THIS_TIME = /\b(proxim[oa]s?|siguientes?|anterior(es)?|next)\b/
const NOT_A_PAYDAY = /\b(proxim[oa]s?|siguientes?|anterior(es)?|next|venc\w*|vto|emi[st]\w*|impres\w*|nacimiento|alta|hasta|vigencia|aumento|retroactiv\w*)\b/
const NOT_THE_PERIOD = /\b(proxim[oa]s?|siguientes?|anterior(es)?|next|retroactiv\w*|cuotas?|venc\w*|emi[st]\w*|alta|vigencia|hasta|desde|nacimiento)\b/
const NOT_A_TOTAL = /\b(proxim[oa]s?|anterior(es)?|acumulad[oa]s?|anual|aportes?|gravado|imponible|year)\b/
const SIDE_NOTE = /\b(equivalen\w*|cotizacion|cambio|conversion)\b/
const NOT_A_ROW = /\b(minim[oa]|maxim[oa]|imponible|tope|saldo|valor|base|acumulad[oa]|limite|disponible|referencia|cobrar|proxim[oa])\b/
const DEDUCTION_CONCEPT = /\b(obra social|inssjp|pami|ioma|descuentos?|desc|dto|cuotas?|credito|prestamo|sindica\w*|afiliacion|retencion|ganancias|embargo|judicial|seguro|aportes?|tax|irpf)\b|\bs\/|\bsobre\b/
const EARNING_CONCEPT = /\b(haber|reparacion|complemento|suplemento|jubilacion|pension|puam|bonificacion|asignacion|movilidad|antiguedad|basico)\b/
const AGUINALDO = /\baguinaldo\b|\bs\.?a\.?c\b|\banual complementario\b/
const BONUS = /\bbonos?\b|\brefuerzo\b|\bayuda economica\b|\bsuma extraordinaria\b/

const PENSION = [/\banses\b/, /\bhaber(es)?\b/, /\bjubila\w*/, /\bpension\w*/, /\bprevision\w*/, /\bbeneficio n/, /\bbeneficiari[oa]\b/, /\bseguridad social\b/, /\bretiro\b/, /\b(neto|liquido) a (cobrar|percibir)\b/]
const SHOP = [/\b(ticket|tique)\b/, /\bfactura\b/, /\bconsumidor final\b/, /\biva\b/, /\bsupermercado\b/, /\bsubtotal\b/, /\bgracias por su compra\b/]
const ARGENTINE = /\b(anses|inssjp|pami|ioma|cuil|cbu|administracion nacional de la seguridad social|instituto de prevision social|provincia de|republica argentina)\b|\bc\.u\.i\.l/
const FOREIGN = /us\$|u\$s|\busd\b|\bdolar|€|\beuros?\b|\beur\b/
const ID_ROW = /\b(documento|dni|cuil|cuit|cbu|cuenta|beneficio|legajo|expediente|referencia|l\.?[ec])\b/

interface Amount extends Money {
  legible: boolean
  /** The recogniser was not even half sure of it. */
  faint: boolean
  first: number
  last: number
  x0: number
  x1: number
}

interface Label {
  rule: LabelRule
  first: number
  last: number
  x0: number
  x1: number
}

/** A row with its amounts and labels already picked out. */
interface Line {
  row: Row
  text: string
  /** Where each word starts in `text`. */
  starts: number[]
  words: string[]
  amounts: Amount[]
  labels: Label[]
}

const trimmed = (text: string) => plain(text).replace(/^[^a-z0-9$€]+|[^a-z0-9$€]+$/g, '')

function editDistance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = current
  }
  return previous[b.length]
}

/** Longer words may have a misread letter, but only when they came from a picture. */
const same = (word: string, wanted: string, recognised: boolean) =>
  word === wanted ||
  (recognised && wanted.length >= 6 && Math.abs(word.length - wanted.length) <= 1 && editDistance(word, wanted) <= (wanted.length >= 10 ? 2 : 1))

function findAmounts(row: Row): Amount[] {
  const { words, height, recognised } = row
  const gap = (i: number) => words[i + 1].x0 - words[i].x1
  const isMark = (i: number) => currencyMark(words[i].text) !== null || /^[-–—−]$/.test(words[i].text)
  const amounts: Amount[] = []

  for (let i = 0; i < words.length; i++) {
    for (let size = Math.min(4, words.length - i); size > 0; size--) {
      const last = i + size - 1
      let text = words[i].text
      let joined = true
      let repaired = false
      for (let j = i; j < last && joined; j++) {
        const mark = isMark(j) || isMark(j + 1)
        if (mark) joined = gap(j) < height * 2.5
        else {
          // Digits printed apart are only one number when they nearly touch.
          joined = gap(j) < height * 0.5 && /[\d.,]$/.test(words[j].text) && /^[\d.,]/.test(words[j + 1].text)
          if (recognised || gap(j) > height * 0.12) repaired = true
        }
        text += (mark ? ' ' : '') + words[j + 1].text
      }
      const money = joined ? readMoney(text) : null
      if (!money) continue
      if (words[last + 1]?.text.startsWith('%')) break

      // A digit touching the amount means a piece of it came off ("475 877,35").
      // Half a number is worse than none.
      const crowded = (i > 0 && gap(i - 1) < height * 0.6 && /\d$/.test(words[i - 1].text)) || (last + 1 < words.length && gap(last) < height * 0.6 && /^\d/.test(words[last + 1].text))
      if (crowded) break
      const confidence = Math.min(...words.slice(i, last + 1).map((w) => (currencyMark(w.text) ? 100 : w.confidence)))
      amounts.push({
        ...money,
        clean: money.clean && !repaired,
        legible: confidence >= LEGIBLE.money,
        faint: confidence < FAINT,
        first: i,
        last,
        x0: words[i].x0,
        x1: words[last].x1,
      })
      i = last
      break
    }
  }
  return amounts
}

function findLabels(row: Row, words: string[], amounts: Amount[]): Label[] {
  const inAmount = (i: number) => amounts.some((a) => i >= a.first && i <= a.last)
  const useful = words.map((_, i) => i).filter((i) => words[i] && !SMALL.has(words[i]))
  const labels: Label[] = []
  for (let at = 0; at < useful.length; at++) {
    const rule = RULES.find((r) =>
      r.words.every((wanted, k) => {
        const i = useful[at + k]
        if (i === undefined || inAmount(i) || !same(words[i], wanted, row.recognised)) return false
        // Two column headings side by side are not one label.
        return k === 0 || row.words[i].x0 - row.words[i - 1].x1 < row.height * 2
      }),
    )
    if (!rule) continue
    const first = useful[at]
    const last = useful[at + rule.words.length - 1]
    labels.push({ rule, first, last, x0: row.words[first].x0, x1: row.words[last].x1 })
    at += rule.words.length - 1
  }
  return labels
}

function toLine(row: Row): Line {
  const words = row.words.map((w) => trimmed(w.text))
  const raw = row.words.map((w) => plain(w.text))
  const starts: number[] = []
  let text = ''
  for (const word of raw) {
    if (text) text += ' '
    starts.push(text.length)
    text += word
  }
  const amounts = findAmounts(row)
  return { row, text, starts, words, amounts, labels: findLabels(row, words, amounts) }
}

/** The words just before a label that belong to the same phrase. */
function phraseBefore(line: Line, label: Label, reach = line.row.height * 2) {
  const previous = Math.max(
    -1,
    ...line.labels.filter((l) => l.last < label.first).map((l) => l.last),
    ...line.amounts.filter((a) => a.last < label.first).map((a) => a.last),
  )
  let first = label.first
  while (first - 1 > previous && line.row.words[first].x0 - line.row.words[first - 1].x1 < reach) first--
  return line.words.slice(first, label.first).filter((w) => /^[a-z]{3,}/.test(w) && !SMALL.has(w))
}

/** The words that follow a label in the same phrase, not those of the next column. */
function phraseAfter(line: Line, label: Label) {
  const { words, height } = line.row
  let last = label.last
  while (last + 1 < words.length && words[last + 1].x0 - words[last].x1 < height * 1.2) last++
  return line.words.slice(label.last + 1, last + 1)
}

interface Reading {
  value: number
  /** Printed next to its label, whole, and legible. */
  clean: boolean
  currency: CurrencyMark | null
}

interface Column {
  type: 'earning' | 'deduction' | 'net'
  x0: number
  x1: number
}

/** The row right under `line`, if it is close enough to belong to it. */
function below(lines: Line[], index: number) {
  const next = lines[index + 1]
  const row = lines[index].row
  return next && next.row.page === row.page && next.row.y - row.y < Math.max(next.row.height, row.height) * 3 ? next : null
}

const overlaps = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0

function columnOf(amount: Amount, columns: Column[], height: number): Column | null {
  const distance = (c: Column) => Math.min(Math.abs(amount.x1 - c.x1), Math.abs(amount.x0 - c.x0), Math.abs(amount.x0 + amount.x1 - c.x0 - c.x1) / 2)
  const [best, second] = [...columns].sort((a, b) => distance(a) - distance(b))
  if (!best || distance(best) > height * 6) return null
  return second && distance(second) < distance(best) * 1.5 + height * 0.5 ? null : best
}

/** Reads a heading row such as "Código  Concepto  Haberes  Descuentos". */
function findColumns(line: Line): Column[] {
  if (line.amounts.length) return []
  const cells: number[][] = []
  line.words.forEach((_, i) => {
    const { words, height } = line.row
    if (i && words[i].x0 - words[i - 1].x1 < height * 1.2) cells[cells.length - 1].push(i)
    else cells.push([i])
  })
  return cells.flatMap((cell): Column[] => {
    const words = cell.map((i) => line.words[i]).filter((w) => w && !SMALL.has(w) && !currencyMark(w))
    const any = (set: Set<string>) => words.some((w) => [...set].some((s) => same(w, s, line.row.recognised)))
    const only = (set: Set<string>) => any(set) && words.every((w) => HEADER_EXTRAS.has(w) || [...set].some((s) => same(w, s, line.row.recognised)))
    const type = only(EARNINGS) ? 'earning' : only(DEDUCTIONS) ? 'deduction' : only(new Set(['neto', 'liquido'])) ? 'net' : null
    return type ? [{ type, x0: line.row.words[cell[0]].x0, x1: line.row.words[cell[cell.length - 1]].x1 }] : []
  })
}

type Total = Reading & { strong: boolean; faint: boolean; cents: boolean }
type Totals = Record<Figure, Total[]>

/** Amounts printed beside or under the labels for gross, deductions and net. */
function readTotals(lines: Line[], columnsAt: Map<Line, Column[]>) {
  const totals: Totals = { gross: [], deductions: [], net: [] }
  const add = (kind: Figure, amount: Amount, strong: boolean, clean: boolean) =>
    totals[kind].push({ value: amount.value, clean: clean && amount.clean && amount.legible, currency: amount.currency, strong, faint: amount.faint, cents: amount.cents })

  lines.forEach((line, index) => {
    if (SIDE_NOTE.test(line.text)) return
    const figures = line.labels.filter((l) => l.rule.kind === 'gross' || l.rule.kind === 'deductions' || l.rule.kind === 'net')

    // "TOTALES  765.000,00  82.519,65" takes its meaning from the column headings.
    const bare = line.labels.find((l) => l.rule.kind === 'total')
    if (bare && !figures.length && line.amounts.length > 1) {
      const columns = columnsAt.get(line) ?? []
      for (const amount of line.amounts) {
        const column = columnOf(amount, columns, line.row.height)
        if (column) add(column.type === 'earning' ? 'gross' : column.type === 'deduction' ? 'deductions' : 'net', amount, true, true)
      }
      return
    }

    for (const label of figures) {
      const kind = label.rule.kind as Figure
      const before = phraseBefore(line, label)
      if (before.some((w) => !/^(importe|total|monto|suma|haber|haberes|son)$/.test(w))) continue

      const nextLabel = line.labels.find((l) => l.first > label.last)
      const beside = line.amounts.filter((a) => a.first > label.last && (!nextLabel || a.first < nextLabel.first))
      if (beside.length) {
        const between = line.words.slice(label.last + 1, beside[0].first).filter((w) => /^[a-z]{3,}/.test(w) && !SMALL.has(w) && !currencyMark(w))
        if (NOT_A_TOTAL.test(between.join(' '))) continue
        if (!label.rule.strong && (between.length || before.length)) continue
        add(kind, beside[0], label.rule.strong, !between.length && beside.every((a) => a.value === beside[0].value))
        continue
      }

      const next = below(lines, index)
      const onlyAmounts = next?.words.every((w, i) => next.amounts.some((a) => i >= a.first && i <= a.last) || !/[a-z]{3,}|\d/.test(w))
      if (!label.rule.strong || !next || !onlyAmounts) continue
      const under = next.amounts.filter((a) => overlaps(a, label))
      const shared = under.length === 1 && figures.some((other) => other !== label && overlaps(other, under[0]))
      if (under.length === 1 && !shared) add(kind, under[0], true, true)
    }
  })

  return totals
}

/** Keeps the trusted labels, and counts a figure printed twice once, as its best reading. */
function bestOfEach(readings: Total[]): Total[] {
  const strong = readings.filter((t) => t.strong)
  const kept = (strong.length ? strong : readings).map((t) => ({ ...t }))
  return kept.filter((t, i) => {
    const twin = kept.findIndex((o) => o.value === t.value)
    if (twin < i) {
      kept[twin].clean ||= t.clean
      kept[twin].faint &&= t.faint
    }
    return twin === i
  })
}

const firstSeen = (readings: Total[]) => readings.find((t) => !t.faint) ?? null

interface Concepts {
  earnings: number
  deductions: number
  /** Every amount in the list could be placed on one side or the other. */
  complete: boolean
  aguinaldo: Reading | null
  bonus: Reading | null
}

/** Which headings each line falls under, carried on to the next sheet. */
function mapColumns(lines: Line[]) {
  const at = new Map<Line, Column[]>()
  let columns: Column[] = []
  for (const line of lines) {
    const found = findColumns(line)
    if (found.some((c) => c.type === 'earning') && found.some((c) => c.type === 'deduction')) columns = found
    at.set(line, columns)
  }
  return at
}

function readConcepts(lines: Line[], columnsAt: Map<Line, Column[]>): Concepts {
  const result: Concepts = { earnings: 0, deductions: 0, complete: true, aguinaldo: null, bonus: null }
  let section: Column['type'] | null = null
  let closed = false
  let columns: Column[] = []
  let count = 0

  for (const line of lines) {
    const headings = findColumns(line)
    if (headings.length === 1 && line.words.filter((w) => /[a-z]{3,}/.test(w)).length <= 2) section = headings[0].type
    const here = columnsAt.get(line) ?? []
    if (here !== columns || headings.length > 1) {
      columns = here
      closed = false
      if (headings.length > 1) section = null
    }
    const isTotal = line.labels.some((l) => {
      if (l.rule.kind === 'period' || l.rule.kind === 'payment') return false
      // "Haber bruto" heads some lists as a concept and closes others as the total.
      if (l.rule.kind === 'gross' && !l.rule.words.includes('total')) return l.rule.strong && result.earnings > 0
      return true
    })
    if (isTotal && line.amounts.length && columns.length) closed = true
    const amounts = line.amounts.filter((a) => a.cents)
    const concept = line.words.filter((_, i) => !amounts.some((a) => i >= a.first && i <= a.last)).join(' ')
    if (isTotal || closed || !amounts.length || !/[a-z]{3,}|s\.a\.c/.test(concept)) continue
    if (SIDE_NOTE.test(line.text) || NOT_A_ROW.test(line.text) || ID_ROW.test(concept)) continue

    for (const amount of amounts) {
      const special = AGUINALDO.test(line.text) ? 'aguinaldo' : BONUS.test(line.text) ? 'bonus' : null
      let type: Column['type'] | null = null
      if (columns.length) type = columnOf(amount, columns, line.row.height)?.type ?? null
      else if (amounts.length > 1) type = null
      else if (section) type = section
      else if (amount.negative || DEDUCTION_CONCEPT.test(line.text)) type = 'deduction'
      else if (special || EARNING_CONCEPT.test(line.text)) type = 'earning'

      if (type === null || type === 'net') {
        result.complete = false
        continue
      }
      count++
      if (type === 'deduction') {
        result.deductions += amount.value
        continue
      }
      result.earnings += amount.negative ? -amount.value : amount.value
      if (!special || amount.negative || (!columns.length && DEDUCTION_CONCEPT.test(line.text))) continue
      const earlier = result[special]
      result[special] = {
        value: Math.round(((earlier?.value ?? 0) + amount.value) * 100) / 100,
        clean: (earlier?.clean ?? true) && amount.clean && amount.legible,
        currency: amount.currency,
      }
    }
  }
  if (!count) result.complete = false
  result.earnings = Math.round(result.earnings * 100) / 100
  result.deductions = Math.round(result.deductions * 100) / 100
  return result
}

interface Dated {
  value: string
  clean: boolean
}

/** Finds a month or a day next to, or right under, the labels of one kind. */
function readDated(lines: Line[], kind: 'period' | 'payment', find: (text: string) => Found[]): Dated[] {
  const refused = kind === 'period' ? NOT_THE_PERIOD : NOT_A_PAYDAY
  const found: Dated[] = []
  const wordsOf = (line: Line, hit: Found) => {
    const first = line.starts.findLastIndex((s) => s <= hit.start)
    const last = line.starts.findLastIndex((s) => s < hit.end)
    return line.row.words.slice(first, last + 1)
  }
  const add = (line: Line, hit: Found, clean: boolean) =>
    found.push({ value: hit.value, clean: clean && wordsOf(line, hit).every((w) => w.confidence >= LEGIBLE.date) })

  lines.forEach((line, index) => {
    // A concept row can name a month too: "Retroactivo mes 08/2026  12.000,00".
    if (line.amounts.some((a) => a.cents) && !line.labels.some((l) => l.rule.kind === 'net' || l.rule.kind === 'gross')) return
    for (const label of line.labels.filter((l) => l.rule.kind === kind)) {
      // "Próximo cobro:          a partir del ..." is one phrase however wide the gap.
      const before = phraseBefore(line, label, label.rule.words[0] === 'partir' ? Infinity : undefined)
      if (refused.test(before.join(' '))) continue
      const expected = kind === 'payment' ? /^(cobro|cobra|cobrar|cobras|pago|pagara|fecha|percibir|disponible|acredita|haber|haberes)$/ : /^(haber|haberes|fecha|recibo|jubilatorio|previsional|jubilacion|pension)$/
      const strange = before.some((w) => !expected.test(w))
      if (strange && kind === 'period') continue
      // "Haber mensual" is the name of a concept, not a label for the month.
      if (kind === 'period' && before.length && label.rule.words[0] === 'mensual') continue

      const nextLabel = line.labels.find((l) => l.first > label.last)
      const from = line.starts[label.last] + plain(line.row.words[label.last].text).length
      const to = nextLabel ? line.starts[nextLabel.first] : line.text.length
      const segment = line.text.slice(from, to)
      const hit = find(segment)[0]
      // A heading above can say these are the details of the next payment.
      const above = lines[index - 1]
      const aboveIsNear = above && below(lines, index - 1) === line
      if (aboveIsNear && NOT_THIS_TIME.test(above.text) && !findDates(above.text).length && above.row.words.some((w) => overlaps(w, label))) continue
      if (hit) {
        if (!refused.test(segment.slice(0, hit.start))) add(line, { ...hit, start: hit.start + from, end: hit.end + from }, !strange)
        continue
      }
      const next = below(lines, index)
      if (!next || /\d/.test(segment) || refused.test(phraseAfter(line, label).join(' '))) continue
      const under = find(next.text).filter((h) => wordsOf(next, h).some((w) => overlaps(w, label)))
      if (under.length === 1) add(next, under[0], !strange)
    }
  })
  return found
}

/** All the same value: one reading, as good as the best. Otherwise the first, in doubt. */
function settle(found: Dated[]): Dated | null {
  if (!found.length) return null
  const agree = found.every((f) => f.value === found[0].value)
  return { value: found[0].value, clean: agree && found.some((f) => f.clean) }
}

/** A month is normally paid within it, or a few days to either side. */
function paidAround(period: string, date: string) {
  const [year, month] = period.split('-').map(Number)
  const at = Date.parse(`${date}T00:00:00Z`)
  const DAY = 86_400_000
  return at >= Date.UTC(year, month - 1, 1) - 5 * DAY && at < Date.UTC(year, month, 1) + 7 * DAY
}

const field = <T,>(value: T | null, sure: boolean): FieldReading<T> => ({ value, confidence: value === null ? 'missing' : sure ? 'sure' : 'check' })

function readCurrency(lines: Line[], marks: (CurrencyMark | null)[]): FieldReading<PensionCurrency> {
  const text = lines
    .filter((l) => !SIDE_NOTE.test(l.text))
    .map((l) => l.text)
    .join('\n')
  const stated = text.match(/\b(?:moneda|expresad[oa]s? en|importes? en)\s*:?\s*([^\s.,;]+)/)
  const written = stated ? currencyMark(stated[1]) : null
  const named = new Set(marks.filter((m): m is PensionCurrency => m !== null && m !== '$'))
  if (written && written !== '$') named.add(written)
  if (named.size === 1) return field([...named][0], true)
  if (named.size > 1) return field([...named][0], false)

  const peso = marks.includes('$')
  return field<PensionCurrency>('ARS', peso && ARGENTINE.test(text) && !FOREIGN.test(text))
}

const adds = (gross: number, deductions: number, net: number, within: number) => Math.abs(gross - deductions - net) <= within + 0.001

/**
 * Null when the pages hold no pension figures.
 *
 * `attempts` holds the same pages once for each time they were read. Figures
 * from different attempts are pooled, and the arithmetic decides between them.
 */
export function parsePension(...attempts: Page[][]): Omit<PensionReading, 'source'> | null {
  const readings = attempts.map((pages) => {
    const lines = toRows(pages).map(toLine)
    const columnsAt = mapColumns(lines)
    return { lines, totals: readTotals(lines, columnsAt), concepts: readConcepts(lines, columnsAt) }
  })
  const lines = readings.flatMap((r) => r.lines)
  const all = lines.map((l) => l.text).join('\n')
  const hits = (list: RegExp[]) => list.filter((r) => r.test(all)).length
  if (!hits(PENSION) || hits(PENSION) <= hits(SHOP)) return null

  const recognised = attempts.some((pages) => pages.some((p) => p.recognised))
  // "804,96" in pesos is what remains of "767.804,96" after a fold or a glare.
  // Losing the same digits everywhere would even keep the arithmetic right.
  const foreign = FOREIGN.test(all)
  const withCents = lines.some((l) => l.amounts.some((a) => a.cents))
  const whole = (t: Total) => !recognised || ((foreign || t.value >= 1000) && (t.cents || !withCents))
  const totals: Totals = {
    gross: bestOfEach(readings.flatMap((r) => r.totals.gross).filter(whole)),
    deductions: bestOfEach(readings.flatMap((r) => r.totals.deductions).filter((t) => t.cents || !recognised || !withCents)),
    net: bestOfEach(readings.flatMap((r) => r.totals.net).filter(whole)),
  }

  // With several candidates, the arithmetic decides which ones belong together.
  const matches = totals.gross.flatMap((g) =>
    totals.deductions.flatMap((d) => totals.net.filter((n) => adds(g.value, d.value, n.value, ROUNDING)).map((n) => ({ gross: g, deductions: d, net: n }))),
  )
  const chosen: Record<Figure, Reading | null> = matches[0] ?? { gross: firstSeen(totals.gross), deductions: firstSeen(totals.deductions), net: firstSeen(totals.net) }
  const printed = chosen.gross !== null && chosen.deductions !== null && chosen.net !== null
  const ambiguous = matches.length > 1 || (!matches.length && Object.values(totals).some((t) => t.length > 1))

  // The attempt whose list agrees with the printed totals is the one that saw every row.
  const quality = (c: Concepts) => (c.complete ? 1 : 0) + (c.complete && c.earnings === chosen.gross?.value ? 2 : 0) + (c.complete && c.deductions === chosen.deductions?.value ? 1 : 0)
  const concepts = readings.map((r) => r.concepts).reduce((best, c) => (quality(c) > quality(best) ? c : best))

  let gross = chosen.gross?.value ?? null
  let deductions = chosen.deductions?.value ?? null
  let net = chosen.net?.value ?? null
  const cents = (n: number) => (n < 0 ? null : Math.round(n * 100) / 100)

  if (!printed) {
    if (gross !== null && deductions !== null) net = cents(gross - deductions)
    else if (gross !== null && net !== null) deductions = cents(gross - net)
    else if (deductions !== null && net !== null) gross = cents(deductions + net)
    else if (concepts.complete) {
      const total = cents(concepts.earnings - concepts.deductions)
      const agrees = net !== null ? net === total : gross !== null ? gross === concepts.earnings : deductions !== null && deductions === concepts.deductions
      // In a picture a row can go unseen, so its sum needs a printed figure to agree with.
      if (total !== null && (agrees || (!recognised && concepts.earnings > 0))) {
        gross ??= concepts.earnings
        deductions ??= concepts.deductions
        net ??= total
      }
    }
  }
  if (gross === null && net === null) return null

  const addsUp = gross === null || deductions === null || net === null ? null : adds(gross, deductions, net, ROUNDING)

  // In a picture, cents that are slightly off are more likely a misread digit than rounding.
  const within = recognised ? 0 : ROUNDING
  // Rows that add up to more than the total mean that the total was cut short.
  const cutShort = recognised && gross !== null && concepts.earnings > gross + 0.001
  const proven = printed && !ambiguous && !cutShort && addsUp === true && adds(gross!, deductions!, net!, within)
  const sameAsRows = (value: number | null, sum: number) => concepts.complete && value !== null && Math.abs(value - sum) <= within + 0.001
  const isSure = (figure: Figure, sum: number) => {
    const reading = chosen[figure]
    if (!reading?.clean || ambiguous || addsUp === false) return false
    return proven || (!printed && sameAsRows(reading.value, sum))
  }
  const grossSure = isSure('gross', concepts.earnings)
  const extras = (concepts.aguinaldo?.value ?? 0) + (concepts.bonus?.value ?? 0)
  const extraSure = (reading: Reading | null) =>
    !!reading?.clean && grossSure && extras <= gross! && (sameAsRows(gross, concepts.earnings) || (!recognised && !concepts.complete))

  const months = readDated(lines, 'period', findMonths)
  let period = settle(months)
  if (!period) {
    // A month in the title is a fair proposal when it is the only one around.
    const loose = new Set(lines.filter((l) => !l.amounts.length && !NOT_THE_PERIOD.test(l.text)).flatMap((l) => findMonths(l.text).map((f) => f.value)))
    if (loose.size === 1) period = { value: [...loose][0], clean: false }
  }
  const days = readDated(lines, 'payment', findDates)
  const inPeriod = period ? days.filter((d) => paidAround(period.value, d.value)) : []
  const payment = settle(days) && { ...settle(inPeriod.length ? inPeriod : days)!, clean: settle(days)!.clean }

  // Each date vouches for the other. Text from the file needs no such help, only no conflict.
  const agree = period && payment ? paidAround(period.value, payment.value) : !recognised

  const fields: PensionFields = {
    period: field(period?.value ?? null, !!period?.clean && agree),
    paymentDate: field(payment?.value ?? null, !!payment?.clean && agree),
    currency: readCurrency(lines, [chosen.gross, chosen.deductions, chosen.net].map((r) => r?.currency ?? null)),
    gross: field(gross, grossSure),
    deductions: field(deductions, isSure('deductions', concepts.deductions)),
    net: field(net, isSure('net', concepts.earnings - concepts.deductions)),
    aguinaldo: field(concepts.aguinaldo?.value ?? null, extraSure(concepts.aguinaldo)),
    bonus: field(concepts.bonus?.value ?? null, extraSure(concepts.bonus)),
  }
  return { fields, addsUp }
}
