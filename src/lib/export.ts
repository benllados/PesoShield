import { getAllPlannedBudgets } from './budget.ts'
import { getList, getState } from './store.ts'
import { getTransactions } from './transactions.ts'

/** Settings saved by earlier versions. Nothing writes them now, but they are the user's data. */
function savedPreferences(): unknown {
  try {
    return JSON.parse(localStorage.getItem('pesoshield-preferences') ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

/** Downloads every saved record, from the account or from this browser, as one JSON file. */
export function exportUserData(): void {
  const now = new Date().toISOString()
  const user = getState().user
  const data = {
    exportedAt: now,
    app: 'Alcanza',
    account: user ? { name: user.name, email: user.email } : undefined,
    transactions: getTransactions(),
    recurringCosts: getList('bills'),
    properties: getList('properties'),
    budget: getAllPlannedBudgets(),
    preferences: savedPreferences(),
  }

  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `alcanza-${now.slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}
