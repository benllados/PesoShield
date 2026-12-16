import { accountRecords, replaceMovements } from './store.ts'
import type { Transaction } from './types.ts'

const STORAGE_KEY = 'pesoshield-transactions'

/** The open account's movements, or this browser's own when there is no account. */
export function getTransactions(): Transaction[] {
  const account = accountRecords()
  return account ? [...account.movements] : getBrowserTransactions()
}

/** What is stored in this browser, whoever is signed in. */
export function getBrowserTransactions(): Transaction[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Transaction[]) : []
  } catch {
    return []
  }
}

export function saveTransactions(txs: Transaction[]): void {
  if (accountRecords()) replaceMovements(txs)
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(txs))
}

/** Adding the same movement again, as a double tap does, changes nothing. */
export function addTransaction(tx: Transaction): Transaction[] {
  const txs = getTransactions()
  if (txs.some((saved) => saved.id === tx.id)) return txs
  txs.push(tx)
  saveTransactions(txs)
  return txs
}

export function clearBrowserTransactions(): void {
  localStorage.removeItem(STORAGE_KEY)
}

/** Puts one movement back as it was. Null means it did not exist. */
export function restoreTransaction(id: string, before: Transaction | null): Transaction[] {
  if (!before) return deleteTransaction(id)
  return getTransactions().some((tx) => tx.id === id) ? updateTransaction(before) : addTransaction(before)
}

/** Replaces the movement with the same id. */
export function updateTransaction(tx: Transaction): Transaction[] {
  const txs = getTransactions().map((t) => (t.id === tx.id ? tx : t))
  saveTransactions(txs)
  return txs
}

export function deleteTransaction(id: string): Transaction[] {
  const txs = getTransactions().filter((t) => t.id !== id)
  saveTransactions(txs)
  return txs
}
