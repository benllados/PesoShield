import type { BudgetLine, MonthTotals } from './budget.ts'
import type { Format, Lang } from './locale.tsx'
import { categoryName, type CategoryKey } from './types.ts'

/**
 * The month in a few sentences. Plain arithmetic: the same movements always
 * give the same words, and every figure can be found elsewhere on the page.
 */

/** Below this, there isn't enough of a month to describe. */
export const MIN_TRANSACTIONS = 3

/** Paid once a month, so a pace must not multiply them. */
const MONTHLY_BILLS: readonly CategoryKey[] = ['vivienda', 'servicios']

/** One large bill on day one would otherwise become an alarming forecast. */
export const MIN_DAYS_FOR_PACE = 7

export interface SummaryInput {
  month: string
  previousMonth: string
  lines: readonly BudgetLine[]
  totals: MonthTotals
  previous: MonthTotals
  /** Day of the month today. Null when looking at a finished month. */
  today: number | null
  daysLeft: number
  lang: Lang
  f: Pick<Format, 'ars' | 'percent' | 'monthName'>
}

/** Null when there are too few movements to say anything. */
export function buildMonthlySummary(input: SummaryInput): string[] | null {
  const { month, previousMonth, lines, totals, previous, today, daysLeft, lang, f } = input
  if (totals.transactionCount < MIN_TRANSACTIONS) return null

  const t = (es: string, en: string) => (lang === 'es' ? es : en)
  const name = f.monthName(month)
  const balance = f.ars(Math.abs(totals.available))
  const sentences: string[] = []
  const bills = lines
    .filter((line) => MONTHLY_BILLS.includes(line.category))
    .reduce((sum, line) => sum + line.spent, 0)
  const everyday = totals.spent - bills

  if (today === null) {
    sentences.push(
      totals.available >= 0
        ? t(`Cerraste ${name} con ${balance} a favor.`, `You finished ${name} with ${balance} left over.`)
        : t(
            `En ${name} gastaste ${balance} más de lo que entró.`,
            `In ${name} you spent ${balance} more than came in.`,
          ),
    )
  } else if (today >= MIN_DAYS_FOR_PACE && daysLeft > 0 && everyday > 0) {
    const projected = f.ars(
      Math.round((bills + (everyday / today) * (today + daysLeft)) / 1000) * 1000,
    )
    sentences.push(
      t(
        `A este ritmo, vas a gastar cerca de ${projected} en todo ${name}${bills > 0 ? ', contando vivienda y servicios una sola vez' : ''}.`,
        `At this pace, you will spend about ${projected} in all of ${name}${bills > 0 ? ', counting housing and utilities once' : ''}.`,
      ),
    )
  } else {
    sentences.push(
      totals.available >= 0
        ? t(`Hasta hoy tenés ${balance} a favor.`, `So far you have ${balance} left over.`)
        : t(
            `Hasta hoy gastaste ${balance} más de lo que entró.`,
            `So far you have spent ${balance} more than came in.`,
          ),
    )
  }

  for (const line of lines) {
    const category = categoryName(line.category, lang)
    if (line.status === 'over') {
      const excess = f.ars(Math.abs(line.remaining))
      sentences.push(
        t(`${category} se pasó del plan por ${excess}.`, `${category} went over plan by ${excess}.`),
      )
    } else if (line.status === 'near' && line.remaining > 0) {
      const left = f.ars(line.remaining)
      sentences.push(
        t(`En ${category} te quedan ${left}.`, `${category} has ${left} left.`),
      )
    }
  }

  const top = [...lines].sort((a, b) => b.spent - a.spent)[0]
  if (top && top.spent > 0) {
    const category = categoryName(top.category, lang)
    const share = f.percent(top.spent / totals.spent)
    sentences.push(
      t(
        `Tu categoría con más gasto fue ${category}: el ${share} del total.`,
        `Your largest category was ${category}, at ${share} of spending.`,
      ),
    )
  }

  // A part-finished month always looks cheaper than a whole one, so only
  // finished months are compared, and only with a month that has enough in it.
  if (today === null && previous.transactionCount >= MIN_TRANSACTIONS && previous.spent > 0) {
    const change = totals.spent / previous.spent - 1
    const size = f.percent(Math.abs(change))
    const before = f.monthName(previousMonth)
    sentences.push(
      Math.abs(change) < 0.005
        ? t(`Gastaste casi lo mismo que en ${before}.`, `You spent about the same as in ${before}.`)
        : change < 0
          ? t(`Gastaste ${size} menos que en ${before}.`, `You spent ${size} less than in ${before}.`)
          : t(`Gastaste ${size} más que en ${before}.`, `You spent ${size} more than in ${before}.`),
    )
  }

  return sentences
}
