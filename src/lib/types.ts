import type { ProviderId } from './payout.ts'
import type { PensionCurrency } from './pension/contract.ts'

export const BUDGET_CATEGORIES = [
  { key: 'vivienda', es: 'Vivienda', en: 'Housing' },
  { key: 'alimentos', es: 'Alimentos', en: 'Food' },
  { key: 'servicios', es: 'Servicios', en: 'Utilities' },
  { key: 'transporte', es: 'Transporte', en: 'Transport' },
  { key: 'salud', es: 'Salud', en: 'Health' },
  { key: 'otros', es: 'Otros gastos', en: 'Other' },
] as const

export type CategoryKey = (typeof BUDGET_CATEGORIES)[number]['key']

export interface Transaction {
  id: string
  /** YYYY-MM-DD */
  date: string
  description: string
  /** Always positive; `type` carries the direction. */
  amount: number
  type: 'gasto' | 'ingreso'
  /** Stored for income too, as "otros", but only shown for spending. */
  category: CategoryKey
  /** Set when it was added from Cobrar and has not been renamed. */
  payout?: ProviderId
  /** Set when it was confirmed from a pension statement. */
  pension?: PensionDetails
  /** Set when it pays a recurring cost. `month` is the month the bill was for. */
  bill?: { id: string; month: string }
}

/** A cost that comes back every month. Expected, not spent, until a movement pays it. */
export interface Bill {
  id: string
  name: string
  /** What it usually costs, in pesos. */
  amount: number
  category: CategoryKey
  /** Day of the month it is due. Short months use their last day. */
  day: number
  /** First month it applies to, "YYYY-MM". */
  since: string
}

/** The confirmed statement, in its own currency. `amount` on the movement is always pesos. */
export interface PensionDetails {
  /** The month the payment is for, "YYYY-MM". The movement's date is when it was paid. */
  period: string
  currency: PensionCurrency
  net: number
  /** Null when the statement does not show it. */
  gross: number | null
  /** Kept as a detail. Never counted as spending: `net` already has them taken out. */
  deductions: number | null
  aguinaldo: number | null
  bonus: number | null
}

export function categoryName(key: CategoryKey, lang: 'es' | 'en'): string {
  return BUDGET_CATEGORIES.find((category) => category.key === key)?.[lang] ?? key
}
