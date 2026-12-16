/**
 * Spending and usage limits. Every number can be changed with an environment
 * variable; the database applies them inside one lock (see the pulso migration),
 * so two requests at once can't both take the last cent.
 */

/** Exa's list prices in US dollars per request, read from exa.ai/pricing on 2026-12-16. */
export const PRICE = { standard: 0.007, deep: 0.012 } as const

export interface Tier {
  /** Applies while the share of the month's budget already spent is below this. */
  upTo: number
  standard: number
  deep: number
}

export interface Limits {
  /** Hard ceiling for the calendar month, in US dollars, for everything. */
  monthly: number
  /** Part of `monthly` that personal searches can't touch, so shared updates keep running. */
  sharedReserve: number
  /** Ceiling for personal searches in one day, against a burst of throwaway accounts. */
  daily: number
  /** New personal searches from one network in a day, across accounts. */
  perNetworkDaily: number
  /** New personal searches by one person in a minute. */
  perMinute: number
  /** Monthly searches per person; they shrink as the budget runs down. */
  tiers: Tier[]
}

type Env = Record<string, string | undefined>

function amount(env: Env, name: string, fallback: number, max: number) {
  const raw = env[name]
  if (raw === undefined || raw.trim() === '') return fallback
  const value = Number(raw)
  // A typo must never raise the ceiling, so anything unreadable keeps the default.
  return Number.isFinite(value) && value >= 0 ? Math.min(value, max) : fallback
}

export function readLimits(env: Env = process.env): Limits {
  const monthly = amount(env, 'PULSO_MONTHLY_BUDGET_USD', 10, 100)
  const standard = Math.floor(amount(env, 'PULSO_STANDARD_PER_MONTH', 10, 1000))
  const deep = Math.floor(amount(env, 'PULSO_DEEP_PER_MONTH', 2, 1000))
  return {
    monthly,
    sharedReserve: Math.min(amount(env, 'PULSO_SHARED_RESERVE_USD', 1.5, 100), monthly),
    daily: amount(env, 'PULSO_DAILY_BUDGET_USD', 1, 100),
    perNetworkDaily: Math.floor(amount(env, 'PULSO_NETWORK_PER_DAY', 25, 10_000)),
    perMinute: Math.floor(amount(env, 'PULSO_PER_MINUTE', 4, 1000)),
    tiers: [
      { upTo: 0.6, standard, deep },
      { upTo: 0.85, standard: Math.ceil(standard / 2), deep: Math.floor(deep / 2) },
      { upTo: 1, standard: Math.ceil(standard / 5), deep: 0 },
    ],
  }
}

/** The tier that applies once `spent` dollars of the month's personal budget are gone. */
export function tierFor(limits: Limits, spent: number): Tier | null {
  const budget = limits.monthly - limits.sharedReserve
  if (budget <= 0) return null
  const share = spent / budget
  return limits.tiers.find((tier) => share < tier.upTo) ?? null
}

/** Budget months follow UTC, as Exa's monthly credit does. */
export const budgetMonth = (now: Date = new Date()) => now.toISOString().slice(0, 7)

export function nextReset(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10)
}
