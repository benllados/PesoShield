import { BUDGET_CATEGORIES, type Bill, type CategoryKey, type PensionDetails, type Transaction } from './types.ts'

/**
 * Checks on saved records, shared by the browser and the server. Anything that
 * arrives from outside passes through here before it is stored.
 */

export interface PlanEntry {
  month: string
  category: CategoryKey
  planned: number
}

const MAX_AMOUNT = 99_999_999_999
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
const PROVIDER = /^[a-z0-9-]{1,40}$/

const isCategory = (value: unknown): value is CategoryKey =>
  BUDGET_CATEGORIES.some((category) => category.key === value)

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 1 && value.length <= 64

const cents = (value: number) => Math.round(value * 100) / 100

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_AMOUNT

/** True only for a real calendar day: "2026-02-30" is not one. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export const isMonth = (value: unknown): value is string =>
  typeof value === 'string' && MONTH.test(value)

function parsePension(raw: unknown): PensionDetails | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (!isMonth(r.period) || !isAmount(r.net) || r.net === 0) return null
  if (r.currency !== 'ARS' && r.currency !== 'USD' && r.currency !== 'EUR') return null
  const optional = (value: unknown) => (isAmount(value) ? cents(value) : null)
  return {
    period: r.period,
    currency: r.currency,
    net: cents(r.net),
    gross: optional(r.gross),
    deductions: optional(r.deductions),
    aguinaldo: optional(r.aguinaldo),
    bonus: optional(r.bonus),
  }
}

/** Returns a clean copy holding only known fields, or null when it can't be trusted. */
export function parseMovement(raw: unknown): Transaction | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (!isId(r.id)) return null
  if (!isDay(r.date) || !isAmount(r.amount) || cents(r.amount) === 0) return null
  if (r.type !== 'gasto' && r.type !== 'ingreso') return null

  const movement: Transaction = {
    id: r.id,
    date: r.date,
    description: typeof r.description === 'string' ? r.description.slice(0, 200) : '',
    amount: cents(r.amount),
    type: r.type,
    category: isCategory(r.category) ? r.category : 'otros',
  }
  if (typeof r.payout === 'string' && PROVIDER.test(r.payout)) {
    movement.payout = r.payout as Transaction['payout']
  }
  if (r.pension != null) {
    const pension = r.type === 'ingreso' ? parsePension(r.pension) : null
    if (!pension) return null
    movement.pension = pension
  }
  if (r.bill != null) {
    const bill = r.bill as Record<string, unknown>
    if (r.type !== 'gasto' || !isId(bill.id) || !isMonth(bill.month)) return null
    movement.bill = { id: bill.id, month: bill.month }
  }
  return movement
}

export function parseBill(raw: unknown): Bill | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (!isId(r.id) || typeof r.name !== 'string' || !r.name.trim()) return null
  if (!isAmount(r.amount) || cents(r.amount) === 0 || !isCategory(r.category) || !isMonth(r.since)) return null
  if (!Number.isInteger(r.day) || (r.day as number) < 1 || (r.day as number) > 31) return null
  return {
    id: r.id,
    name: r.name.trim().slice(0, 80),
    amount: cents(r.amount),
    category: r.category,
    day: r.day as number,
    since: r.since,
  }
}

export function parsePlan(raw: unknown): PlanEntry | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (!isMonth(r.month) || !isCategory(r.category) || !isAmount(r.planned)) return null
  return { month: r.month, category: r.category, planned: cents(r.planned) }
}

/** Same content, whatever order the fields are in and whether empty ones are present. */
export function sameMovement(a: Transaction, b: Transaction): boolean {
  const key = (tx: Transaction) => {
    const clean = parseMovement(tx)
    return JSON.stringify(clean && [clean.date, clean.description, clean.amount, clean.type, clean.category, clean.payout ?? null, clean.pension ?? null, clean.bill ?? null])
  }
  return key(a) === key(b)
}
