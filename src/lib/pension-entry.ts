import type { PensionCurrency, PensionReading } from './pension/contract.ts'
import type { PensionDetails, Transaction } from './types.ts'

/** What the review screen holds while a statement is being checked. Zero means empty. */
export interface PensionDraft {
  period: string
  paymentDate: string
  currency: PensionCurrency
  gross: number
  deductions: number
  net: number
  aguinaldo: number
  bonus: number
  /** Pesos that came in, asked only when the pension is paid in another currency. */
  pesos: number
}

export type PensionField = keyof PensionDraft

export const emptyDraft = (period: string): PensionDraft => ({
  period,
  paymentDate: '',
  currency: 'ARS',
  gross: 0,
  deductions: 0,
  net: 0,
  aguinaldo: 0,
  bonus: 0,
  pesos: 0,
})

export function draftFromReading(reading: PensionReading, fallbackPeriod: string): PensionDraft {
  const { fields } = reading
  return {
    period: fields.period.value ?? fallbackPeriod,
    paymentDate: fields.paymentDate.value ?? '',
    currency: fields.currency.value ?? 'ARS',
    gross: fields.gross.value ?? 0,
    deductions: fields.deductions.value ?? 0,
    net: fields.net.value ?? 0,
    aguinaldo: fields.aguinaldo.value ?? 0,
    bonus: fields.bonus.value ?? 0,
    pesos: 0,
  }
}

export function draftFromMovement(movement: Transaction): PensionDraft {
  const pension = movement.pension!
  return {
    period: pension.period,
    paymentDate: movement.date,
    currency: pension.currency,
    gross: pension.gross ?? 0,
    deductions: pension.deductions ?? 0,
    net: pension.net,
    aguinaldo: pension.aguinaldo ?? 0,
    bonus: pension.bonus ?? 0,
    pesos: pension.currency === 'ARS' ? 0 : movement.amount,
  }
}

/** Gross minus deductions, when it disagrees with the net by more than a peso. */
export function mismatch(draft: PensionDraft): number | null {
  if (draft.gross <= 0 || draft.net <= 0) return null
  const expected = draft.gross - draft.deductions
  return Math.abs(expected - draft.net) > 1 ? expected : null
}

export function draftProblem(draft: PensionDraft, today: string): { field: PensionField; kind: 'empty' | 'future' } | null {
  if (draft.net <= 0) return { field: 'net', kind: 'empty' }
  if (draft.currency !== 'ARS' && draft.pesos <= 0) return { field: 'pesos', kind: 'empty' }
  if (!draft.paymentDate) return { field: 'paymentDate', kind: 'empty' }
  // Mi mes counts what came in, so a payment that hasn't arrived can't be added yet.
  if (draft.paymentDate > today) return { field: 'paymentDate', kind: 'future' }
  return null
}

/** The net becomes income on the day it was paid. Deductions stay as details. */
export function toMovement(draft: PensionDraft, id: string): Transaction {
  const pension: PensionDetails = {
    period: draft.period,
    currency: draft.currency,
    net: draft.net,
    gross: draft.gross || null,
    // Zero deductions is an answer when the gross is known.
    deductions: draft.gross || draft.deductions ? draft.deductions : null,
    aguinaldo: draft.aguinaldo || null,
    bonus: draft.bonus || null,
  }
  return {
    id,
    date: draft.paymentDate,
    description: '',
    amount: draft.currency === 'ARS' ? draft.net : draft.pesos,
    type: 'ingreso',
    category: 'otros',
    pension,
  }
}

export interface Duplicate {
  /**
   * same: this statement is already saved.
   * income: the same pesos were already added by hand that month.
   * month: another pension for the same month. Can be right: some people have two.
   */
  kind: 'same' | 'income' | 'month'
  movement: Transaction
}

export function findDuplicate(movement: Transaction, saved: readonly Transaction[]): Duplicate | null {
  const pension = movement.pension!
  const others = saved.filter((tx) => tx.id !== movement.id && tx.type === 'ingreso')
  const close = (a: number, b: number) => Math.abs(a - b) <= 1

  const sameMonth = others.filter((tx) => tx.pension?.period === pension.period)
  const same = sameMonth.find(
    (tx) => tx.pension!.currency === pension.currency && close(tx.pension!.net, pension.net),
  )
  if (same) return { kind: 'same', movement: same }

  const income = others.find(
    (tx) => !tx.pension && tx.date.slice(0, 7) === movement.date.slice(0, 7) && close(tx.amount, movement.amount),
  )
  if (income) return { kind: 'income', movement: income }
  return sameMonth.length > 0 ? { kind: 'month', movement: sameMonth[0] } : null
}
