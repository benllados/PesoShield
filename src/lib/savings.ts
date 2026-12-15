/**
 * What an amount of pesos kept its value as, after inflation.
 *
 * Looks backwards only. It reports what happened to cash, a peso money-market
 * fund and MEP dollars between two month ends, and never projects forward or
 * recommends one of them. Pure functions, no imports.
 */

export interface MonthPoint {
  /** "2025-10" */
  month: string
  /** Monthly inflation in percent, for this month. */
  inflation: number | null
  /** MEP dollar on the last day with a price. buy = what you are paid. */
  mep: { date: string; buy: number; sell: number } | null
  /** Price of one fund share, near month end. */
  fund: { date: string; value: number } | null
}

export type SavingsOption = 'cash' | 'fund' | 'mep'

export interface SavingsResult {
  option: SavingsOption
  /** Pesos held at the end. */
  nominal: number
  /** The same pesos, expressed in the purchasing power of the start month. */
  real: number
  /** real / starting amount. 1 means it exactly kept up with inflation. */
  kept: number
}

export interface SavingsComparison {
  start: string
  end: string
  /** Total inflation over the period, as a fraction. 0.33 = 33%. */
  inflation: number
  /** Sorted best first. Options with no data for the period are left out. */
  results: SavingsResult[]
  missing: SavingsOption[]
}

/** Inflation from the end of `start` to the end of `end`. Null if any month is missing. */
export function inflationBetween(
  points: readonly MonthPoint[],
  start: string,
  end: string,
): number | null {
  if (end <= start) return null
  const span = points.filter((p) => p.month > start && p.month <= end)
  if (span.length === 0 || span.at(-1)?.month !== end) return null

  let factor = 1
  for (const point of span) {
    if (point.inflation === null) return null
    factor *= 1 + point.inflation / 100
  }
  return factor - 1
}

export function compareSavings(
  points: readonly MonthPoint[],
  amount: number,
  start: string,
  end: string,
): SavingsComparison | null {
  const inflation = inflationBetween(points, start, end)
  const from = points.find((p) => p.month === start)
  const to = points.find((p) => p.month === end)
  if (inflation === null || !from || !to || amount <= 0) return null

  const results: SavingsResult[] = []
  const missing: SavingsOption[] = []

  function add(option: SavingsOption, growth: number | null) {
    if (growth === null) {
      missing.push(option)
      return
    }
    const nominal = amount * growth
    const real = nominal / (1 + inflation!)
    results.push({ option, nominal, real, kept: real / amount })
  }

  add('cash', 1)
  add('fund', from.fund && to.fund ? to.fund.value / from.fund.value : null)
  // Bought at the selling price, sold back at the buying price.
  add('mep', from.mep && to.mep ? to.mep.buy / from.mep.sell : null)

  results.sort((a, b) => b.real - a.real)
  return { start, end, inflation, results, missing }
}

export interface PeriodRecord {
  /** Periods in which all three options had data. */
  periods: number
  fundBeatMep: number
  mepBeatFund: number
  fundBeatInflation: number
  mepBeatInflation: number
  firstEnd: string | null
  lastEnd: string | null
}

/**
 * Every period of a given length the data allows. One start date can make any
 * option look good, so the page always shows this next to a single result.
 */
export function periodRecord(points: readonly MonthPoint[], length = 12): PeriodRecord {
  const record: PeriodRecord = {
    periods: 0,
    fundBeatMep: 0,
    mepBeatFund: 0,
    fundBeatInflation: 0,
    mepBeatInflation: 0,
    firstEnd: null,
    lastEnd: null,
  }

  for (let i = length; i < points.length; i += 1) {
    const comparison = compareSavings(points, 1, points[i - length].month, points[i].month)
    if (!comparison || comparison.missing.length > 0) continue

    const fund = comparison.results.find((r) => r.option === 'fund')!
    const mep = comparison.results.find((r) => r.option === 'mep')!

    record.periods += 1
    if (fund.real > mep.real) record.fundBeatMep += 1
    if (mep.real > fund.real) record.mepBeatFund += 1
    if (fund.kept >= 1) record.fundBeatInflation += 1
    if (mep.kept >= 1) record.mepBeatInflation += 1
    record.firstEnd ??= points[i].month
    record.lastEnd = points[i].month
  }

  return record
}

/** How many months of living costs an amount covers. */
export function monthsCovered(amount: number, monthlyCost: number): number | null {
  if (monthlyCost <= 0 || amount < 0) return null
  return amount / monthlyCost
}
