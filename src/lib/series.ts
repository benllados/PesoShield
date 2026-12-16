/** Published figures by date, oldest first: [day or month, value]. */
export type Series = readonly (readonly [string, number])[]

export interface Reading {
  date: string
  value: number
}

/** Markets close on weekends and holidays. Longer than this is a gap, not a holiday. */
const MAX_DAYS_BACK = 10

/**
 * The value on that day, or the last one before it, with the day it belongs to.
 * Null before the series starts and inside or after a long gap.
 */
export function valueOn(series: Series, day: string): Reading | null {
  let low = 0
  let high = series.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (series[middle][0] <= day) low = middle + 1
    else high = middle
  }
  const found = series[low - 1]
  if (!found) return null
  const daysBack = (Date.parse(day) - Date.parse(found[0])) / 86_400_000
  return daysBack <= MAX_DAYS_BACK ? { date: found[0], value: found[1] } : null
}

export const valueIn = (series: Series, month: string): number | null =>
  series.find(([key]) => key === month)?.[1] ?? null
