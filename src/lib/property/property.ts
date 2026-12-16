import saved from '../../data/property-benchmarks.json' with { type: 'json' }

import { isDay } from '../records.ts'
import type {
  BenchmarkOption,
  BenchmarkSeries,
  EstimateResult,
  Property,
  PropertyArea,
  PropertyKind,
  RateOn,
  Valuation,
} from './contract.ts'

const SERIES = saved as BenchmarkSeries[]

/** Figures from this quarter on may still be revised by the source. */
export const PROVISIONAL_FROM = '2025-Q1'

export function findSeries(id: string | null): BenchmarkSeries | null {
  return SERIES.find((series) => series.id === id) ?? null
}

function cautionFor(rooms: number | null, covered: number): BenchmarkOption['caution'] {
  if (rooms === covered) return null
  if (rooms === null) {
    return {
      es: `No sabemos cuántos ambientes tiene tu departamento. Esta referencia es solo de ${covered} ambientes, y los precios del tuyo pueden cambiar distinto.`,
      en: `We don't know how many rooms your flat has. This reference covers only ${covered}-room flats, and prices for yours may change differently.`,
    }
  }
  return {
    es: `Tu departamento tiene ${rooms === 1 ? '1 ambiente' : `${rooms} ambientes`} y esta referencia es de ${covered}. Los precios del tuyo pueden cambiar distinto.`,
    en: `Your flat has ${rooms === 1 ? '1 room' : `${rooms} rooms`} and this reference is for ${covered}-room flats. Prices for yours may change differently.`,
  }
}

/**
 * The series that may carry this home's value forward. Only flats in Buenos
 * Aires city have one good enough: flats never stand in for houses, the city
 * never stands in for its suburbs, and new and used flats never mix.
 */
export function benchmarksFor(
  property: Pick<Property, 'area' | 'kind' | 'rooms' | 'isNew'>,
): BenchmarkOption[] {
  const { area, kind, rooms, isNew } = property
  if (area !== 'caba' || kind !== 'flat') return []
  const covered = rooms === null ? [2, 3] : rooms <= 2 ? [2] : [3]
  return covered.flatMap((size) => {
    const series = findSeries(`caba-flat-${size}-${isNew ? 'new' : 'used'}`)
    if (!series) return []
    const caution = cautionFor(rooms, size)
    return [{ series, fit: caution ? ('broader' as const) : ('match' as const), caution }]
  })
}

/** "2023-11-15" → "2023-Q4" */
export function quarterOf(day: string): string {
  return `${day.slice(0, 4)}-Q${Math.ceil(Number(day.slice(5, 7)) / 3)}`
}

/** Newest first. Of two on the same day, the one added last comes first. */
export function newestFirst(valuations: readonly Valuation[]): Valuation[] {
  return [...valuations].reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

export function latestValuation(property: Property): Valuation {
  return newestFirst(property.valuations)[0]
}

/**
 * Carries the latest valuation forward by the change in the chosen series,
 * from the quarter that holds the valuation to the last one published by
 * `today`. A valuation from that same last quarter comes back unchanged.
 */
export function estimate(property: Property, rateOn: RateOn, today: string): EstimateResult {
  const series = benchmarksFor(property).find((option) => option.series.id === property.benchmark)?.series
  if (!series) return { ok: false, reason: 'no-benchmark' }

  const start = latestValuation(property)
  const to = series.points.filter((point) => point.end <= today).at(-1)
  if (!to) return { ok: false, reason: 'not-covered' }
  if (start.date > to.end) return { ok: false, reason: 'too-recent' }
  const from = series.points.find((point) => point.period === quarterOf(start.date))
  if (!from) return { ok: false, reason: 'not-covered' }

  // The rate of the valuation's own day: today's would mix in later changes of the peso.
  const converts = start.currency !== series.currency
  const startRate = converts ? rateOn(start.date) : null
  if (converts && !(startRate && startRate.value > 0)) return { ok: false, reason: 'no-rate' }
  const startInSeriesCurrency = !startRate
    ? start.amount
    : series.currency === 'USD'
      ? start.amount / startRate.value
      : start.amount * startRate.value

  const ratio = to.value / from.value
  return {
    ok: true,
    estimate: {
      series,
      start,
      startInSeriesCurrency,
      startRate,
      from,
      to,
      change: ratio - 1,
      value: startInSeriesCurrency * ratio,
    },
  }
}

export const MAX_TEXT = 80
export const MAX_ROOMS = 20
export const MAX_VALUATIONS = 200
/** Earlier than this is a slip, such as a year typed with two digits. */
export const FIRST_DAY = '1900-01-01'
const MAX_AMOUNT = 99_999_999_999

const AREAS: readonly PropertyArea[] = ['caba', 'gba', 'pba', 'other']
const KINDS: readonly PropertyKind[] = ['flat', 'house', 'land', 'other']

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 1 && value.length <= 64

/** One short line. Control characters and half emojis are dropped: the database rejects them. */
function text(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .slice(0, 1000)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT)
    .replace(/[\ud800-\udfff]/gu, '')
    .trim()
}

function parseValuation(raw: unknown): Valuation | null {
  if (!isRecord(raw) || !isId(raw.id) || !isDay(raw.date) || raw.date < FIRST_DAY) return null
  if (raw.currency !== 'ARS' && raw.currency !== 'USD') return null
  if (typeof raw.amount !== 'number' || !(raw.amount > 0 && raw.amount <= MAX_AMOUNT)) return null
  const amount = Math.round(raw.amount * 100) / 100
  if (amount === 0) return null
  return { id: raw.id, date: raw.date, amount, currency: raw.currency, source: text(raw.source) }
}

/**
 * Returns a clean copy holding only known fields, or null when it can't be
 * trusted. Keys always come in the same order, so copies can be compared as
 * text. One bad valuation rejects the home: dropping it in silence would
 * change the estimate.
 */
export function parseProperty(raw: unknown): Property | null {
  if (!isRecord(raw) || !isId(raw.id)) return null
  const name = text(raw.name)
  const area = AREAS.find((value) => value === raw.area)
  const kind = KINDS.find((value) => value === raw.kind)
  if (!name || !area || !kind) return null

  if (!Array.isArray(raw.valuations)) return null
  if (raw.valuations.length < 1 || raw.valuations.length > MAX_VALUATIONS) return null
  const valuations: Valuation[] = []
  for (const item of raw.valuations) {
    const valuation = parseValuation(item)
    if (!valuation || valuations.some((other) => other.id === valuation.id)) return null
    valuations.push(valuation)
  }

  const flat = kind === 'flat'
  const { rooms } = raw
  const property: Property = {
    id: raw.id,
    name,
    area,
    town: text(raw.town),
    kind,
    rooms:
      flat && typeof rooms === 'number' && Number.isInteger(rooms) && rooms >= 1 && rooms <= MAX_ROOMS
        ? rooms
        : null,
    isNew: flat && raw.isNew === true,
    benchmark: null,
    valuations,
  }
  const chosen = benchmarksFor(property).find((option) => option.series.id === raw.benchmark)
  return { ...property, benchmark: chosen?.series.id ?? null }
}
