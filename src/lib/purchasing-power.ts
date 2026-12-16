import { valueIn, type Series } from './series.ts'
import type { Transaction } from './types.ts'

/** What a pension buys in one month compared with another, using INDEC's price index. */

export interface PensionMonth {
  month: string
  /** Pesos that came in, without aguinaldo, and without bonuses unless asked for. */
  regular: number
  /** Everything that came in from pensions. */
  total: number
  aguinaldo: boolean
  bonus: boolean
  /** How many pensions were added that month. */
  count: number
  /** Deductions on the aguinaldo had to be shared out, or weren't known. */
  approximate: boolean
}

/**
 * One payment without its extras, in pesos. Aguinaldo carries the same
 * deductions as the pension itself, and bonuses carry none, so the aguinaldo
 * takes its share of the deductions with it.
 */
function regularPart(tx: Transaction, withBonus: boolean) {
  const { net, gross, deductions, aguinaldo, bonus } = tx.pension!
  const extra = aguinaldo ?? 0
  const bonuses = bonus ?? 0
  const taxed = (gross ?? 0) - bonuses
  const known = gross !== null && deductions !== null && taxed > extra
  const aguinaldoNet = known ? extra * (1 - deductions / taxed) : extra
  const regular = net - aguinaldoNet - (withBonus ? 0 : bonuses)
  // A pension in another currency is counted at the pesos it brought in.
  return { regular: Math.max(0, regular) * (tx.amount / net), approximate: extra > 0 }
}

export function pensionIn(
  month: string,
  movements: readonly Transaction[],
  { withBonus = false } = {},
): PensionMonth | null {
  const payments = movements.filter((tx) => tx.pension && tx.date.startsWith(month))
  if (payments.length === 0) return null
  const parts = payments.map((tx) => regularPart(tx, withBonus))
  return {
    month,
    regular: parts.reduce((sum, part) => sum + part.regular, 0),
    total: payments.reduce((sum, tx) => sum + tx.amount, 0),
    aguinaldo: payments.some((tx) => tx.pension!.aguinaldo),
    bonus: payments.some((tx) => tx.pension!.bonus),
    count: payments.length,
    approximate: parts.some((part) => part.approximate),
  }
}

export interface PriceChange {
  from: string
  /** The month asked for, or the latest published one when that isn't out yet. */
  to: string
  /** Prices in `to` over prices in `from`. 1.33 is 33% more. */
  factor: number
  /** The index has nothing yet for the month asked for. */
  behind: boolean
}

/** Null when the index has no figure for the starting month, or nothing after it. */
export function priceChange(ipc: Series, from: string, asked: string): PriceChange | null {
  const latest = ipc.at(-1)?.[0]
  if (!latest) return null
  const to = asked > latest ? latest : asked
  const before = valueIn(ipc, from)
  const after = valueIn(ipc, to)
  if (before === null || after === null || to <= from) return null
  return { from, to, factor: after / before, behind: asked > latest }
}

export interface PurchasingPower {
  /** What today's pension buys against then: 0.94 buys 6% less. */
  kept: number
  /** Pesos needed now to buy what the pension bought then. */
  needed: number
}

export function purchasingPower(now: number, then: number, prices: PriceChange): PurchasingPower {
  const needed = then * prices.factor
  return { kept: now / needed, needed }
}
