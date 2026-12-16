/** Dates resolve in Buenos Aires: "today" means today there, wherever the server runs. */
export const AR_TIME_ZONE = 'America/Argentina/Buenos_Aires'

const isoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: AR_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** "2026-08-01" for today in Buenos Aires. */
export function todayISO(now: Date = new Date()): string {
  return isoDay.format(now)
}

/** "2026-08" for the current month in Buenos Aires. */
export function currentMonthKey(now: Date = new Date()): string {
  return todayISO(now).slice(0, 7)
}

/** Shifts a month key by whole months: ("2026-08", -1) -> "2026-07" */
export function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 7)
}

/** Days remaining in the given month, counting from today. Zero once it's past. */
export function daysLeftInMonth(monthKey: string, now: Date = new Date()): number {
  const today = todayISO(now)
  if (!today.startsWith(monthKey)) return 0
  const [year, month, day] = today.split('-').map(Number)
  return new Date(Date.UTC(year, month, 0)).getUTCDate() - day
}

/** Feeds only publish while markets are open, so a shorter limit would warn every night. */
const STALE_AFTER_MS = 12 * 60 * 60 * 1000

export function isStale(value: string, now: Date = new Date()): boolean {
  return now.getTime() - new Date(value).getTime() > STALE_AFTER_MS
}
