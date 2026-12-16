import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { parseProperty } from '@/lib/property/property'
import type { Property } from '@/lib/property/contract'
import { parseBill, parseMovement, parsePlan } from '@/lib/records'
import type { PlansByMonth, Records } from '@/lib/store'
import type { Bill, Transaction } from '@/lib/types'

/** How each kind of record is checked, stored and read back. */

export const RECORD_TABLES = ['movements', 'budget_plans', 'bills', 'properties'] as const

interface Items {
  movements: Transaction
  bills: Bill
  properties: Property
}
export type ListName = keyof Items

const PARSE: { [K in ListName]: (raw: unknown) => Items[K] | null } = {
  movements: parseMovement,
  bills: parseBill,
  properties: parseProperty,
}

export const COLUMNS: Record<ListName, string> = {
  movements: 'id,date,description,amount,type,category,payout,pension,bill',
  bills: 'id,name,amount,category,day,since',
  properties: 'id,data',
}

export const toRow = (name: ListName, item: Items[ListName]): object => {
  if (name === 'properties') return { id: item.id, data: item }
  if (name === 'bills') return item
  const tx = item as Transaction
  // Written out, so clearing one of these on the device clears it here too.
  return { ...tx, payout: tx.payout ?? null, pension: tx.pension ?? null, bill: tx.bill ?? null }
}

export function fromRow<K extends ListName>(name: K, row: unknown): Items[K] | null {
  return PARSE[name](name === 'properties' ? (row as { data: unknown }).data : row)
}

export const parseItems = <K extends ListName>(name: K, raw: unknown) =>
  (Array.isArray(raw) ? raw : []).map(PARSE[name]) as (Items[K] | null)[]

/** `{ save: [...], remove: [...] }` from a request. Invalid if any item can't be trusted. */
export function parseChanges(name: ListName, raw: unknown) {
  const changes = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const parsed = parseItems(name, changes.save)
  const save = parsed.filter((item) => item !== null)
  const remove = (Array.isArray(changes.remove) ? changes.remove : []).filter(
    (id): id is string => typeof id === 'string' && id.length <= 64,
  )
  return { save, remove, invalid: save.length !== parsed.length }
}

export async function readRecords(db: SupabaseClient): Promise<Records> {
  const read = async <K extends ListName>(name: K) => {
    const { data, error } = await db.from(name).select(COLUMNS[name]).order('created_at').order('id')
    if (error) throw error
    return data.map((row) => fromRow(name, row)).filter((item) => item !== null)
  }
  const [movements, bills, properties, planRows] = await Promise.all([
    read('movements'),
    read('bills'),
    read('properties'),
    db.from('budget_plans').select('month,category,planned'),
  ])
  if (planRows.error) throw planRows.error

  const plans: PlansByMonth = {}
  for (const row of planRows.data) {
    const plan = parsePlan(row)
    if (plan) plans[plan.month] = { ...plans[plan.month], [plan.category]: plan.planned }
  }
  return { movements, plans, bills, properties }
}
