import type { Bill, Transaction } from './types.ts'

/**
 * Recurring costs for one month. A bill is only what someone expects to pay;
 * it becomes spending when a movement says it was paid.
 */

export interface BillStatus {
  bill: Bill
  /** "2026-12-10". Day 31 falls on the last day of shorter months. */
  due: string
  payment: Transaction | null
  state: 'paid' | 'due' | 'late'
}

export function dueDate(bill: Bill, month: string): string {
  const [year, number] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, number, 0)).getUTCDate()
  return `${month}-${String(Math.min(bill.day, lastDay)).padStart(2, '0')}`
}

/** By due date, with what is still to pay first. */
export function billsFor(
  month: string,
  bills: readonly Bill[],
  movements: readonly Transaction[],
  today: string,
): BillStatus[] {
  return bills
    .filter((bill) => bill.since <= month)
    .map((bill): BillStatus => {
      const due = dueDate(bill, month)
      const payment = movements.find((tx) => tx.bill?.id === bill.id && tx.bill.month === month) ?? null
      return { bill, due, payment, state: payment ? 'paid' : due < today ? 'late' : 'due' }
    })
    .sort((a, b) => Number(Boolean(a.payment)) - Number(Boolean(b.payment)) || a.due.localeCompare(b.due))
}

export const stillToPay = (list: readonly BillStatus[]) =>
  list.reduce((sum, item) => sum + (item.payment ? 0 : item.bill.amount), 0)
