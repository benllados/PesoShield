/**
 * Homes someone keeps track of, and how their value is estimated.
 *
 * The person's own valuations are the only starting point. A benchmark may
 * carry the latest one forward, but only where a published series covers that
 * place and kind of property, and only after the person has chosen it.
 */

export type PropertyKind = 'flat' | 'house' | 'land' | 'other'
export type PropertyArea = 'caba' | 'gba' | 'pba' | 'other'
export type PropertyCurrency = 'ARS' | 'USD'

export interface Valuation {
  id: string
  /** The day the value was true, "YYYY-MM-DD". */
  date: string
  amount: number
  currency: PropertyCurrency
  /** Where the number came from, in the person's words. May be empty. */
  source: string
}

export interface Property {
  id: string
  /** What the person calls it: "Casa de 9 de Julio". */
  name: string
  area: PropertyArea
  /** Town or neighbourhood, as typed. */
  town: string
  kind: PropertyKind
  /** Argentine "ambientes". Null when unknown or not a flat. */
  rooms: number | null
  /** Newly built when valued. New and used flats have different series. */
  isNew: boolean
  /** The series the person agreed to use. Null means their own valuations only. */
  benchmark: string | null
  /** Any order. Always at least one. */
  valuations: Valuation[]
}

export interface BenchmarkSeries {
  id: string
  name: { es: string; en: string }
  /** What it covers, in plain words: place, kind, rooms, new or used. */
  coverage: { es: string; en: string }
  currency: PropertyCurrency
  /** Asking prices are what sellers advertise; closing prices are what buyers paid. */
  priceType: 'asking' | 'closing'
  source: { name: string; url: string }
  retrievedOn: string
  /** Oldest first. `period` is "2026-Q2"; `end` is its last day. Gaps are left out, never filled. */
  points: { period: string; end: string; value: number }[]
}

export interface BenchmarkOption {
  series: BenchmarkSeries
  /** match: same place, kind and size. broader: close enough to defend, and the person must be told how it differs. */
  fit: 'match' | 'broader'
  /** Why it is only broader. Null for a match. */
  caution: { es: string; en: string } | null
}

/** Pesos per dollar on that day or the last day before it, with the day used. Null when unknown. */
export type RateOn = (day: string) => { date: string; value: number } | null

export interface Estimate {
  series: BenchmarkSeries
  /** The valuation it starts from. */
  start: Valuation
  /** That value in the series' currency, and the rate used if it had to be converted. */
  startInSeriesCurrency: number
  startRate: { date: string; value: number } | null
  from: BenchmarkSeries['points'][number]
  to: BenchmarkSeries['points'][number]
  /** Market change alone, as a fraction. 0.118 is 11.8%. No currency effect. */
  change: number
  /** In the series' currency. */
  value: number
}

export type EstimateResult =
  | { ok: true; estimate: Estimate }
  | {
      ok: false
      reason:
        | 'no-benchmark'
        /** Valued after the last published period: there is nothing to apply yet. */
        | 'too-recent'
        /** Valued before the series starts, or in a gap. */
        | 'not-covered'
        | 'no-rate'
    }
