/**
 * What a payment from abroad turns into, in pesos.
 *
 * Pure arithmetic with no imports, so it can be tested directly and so the
 * ranking has nowhere to hide a preference. The rules:
 *
 *   1. Every route starts from the same dollars, sent the same way, and ends in
 *      pesos. A route that cannot meet that is listed but never ranked.
 *   2. Receiving fees and withdrawal fees are separate steps. An "end-to-end"
 *      fee replaces the steps it covers; it is never added on top of them.
 *   3. Where the sources leave something open, the result is a range.
 *   4. Two routes whose ranges overlap, or sit within 1% of each other, are
 *      reported as too close to call.
 */

export type ProviderId = 'arq' | 'bitso' | 'prex'

/**
 * How the money arrives.
 *   ach     — a US client pays by bank transfer (ACH)
 *   balance — the dollars are already in a Payoneer balance
 */
export type PaymentMethod = 'ach' | 'balance'

/**
 * How far a number can be trusted.
 *   published — the provider states it on its own page
 *   estimate  — we calculated it, or it comes from a third-party feed
 *   verified  — it was read off a real, completed transaction
 */
export type Evidence = 'published' | 'estimate' | 'verified'

export interface Source {
  label: string
  url: string
  /** ISO date on which the page was last read. */
  checkedOn: string
  /** "excerpt" when the page blocked us and we read it through a search index. */
  readVia: 'page' | 'excerpt'
}

/** Pesos received per dollar sold, for each route's own conversion. */
export interface RouteRates {
  arq: number | null
  bitso: number | null
  mep: number | null
}

export interface FeeStep {
  kind: 'receive' | 'withdraw' | 'convert'
  /** Dollars taken by this step, in the best and worst reading. */
  usdLow: number
  usdHigh: number
  evidence: Evidence
  note: NoteId
}

export type NoteId =
  | 'arqReceive'
  | 'arqConvert'
  | 'payoneerReceive'
  | 'payoneerReceiveWaived'
  | 'payoneerReceiveFree'
  | 'bitsoWithdraw'
  | 'bitsoConvert'
  | 'prexWithdraw'

export interface PayoutEstimate {
  provider: ProviderId
  /** Pesos received under the least and most favourable reading. */
  low: number
  high: number
  rate: number
  steps: FeeStep[]
  /** How many days a payment this size needs under the provider's limits. */
  days: number
  /** How many separate withdrawals it needs. */
  transfers: number
}

export type Unranked = {
  provider: ProviderId
  reason: 'noRate' | 'feeUnconfirmed' | 'belowMinimum' | 'aboveLimit'
}

export interface PayoutComparison {
  ranked: PayoutEstimate[]
  unranked: Unranked[]
  /** Null when the top two are too close to call, or only one route is ranked. */
  winner: ProviderId | null
  tooClose: boolean
}

/* Published terms ---------------------------------------------------------- */

export const ARQ_ACH_RECEIVE_USD = 3

export const PAYONEER_RECEIVE_RATE = 0.01
export const PAYONEER_RECEIVE_MIN_USD = 1

export const BITSO_WITHDRAW_RATE = 0.029
/**
 * Bitso's published taker fee on its own USD/ARS market. The in-app conversion
 * rate is not published, so this is the pessimistic reading: the market price
 * less the standard fee. The optimistic reading is the market price itself.
 */
export const BITSO_MARKET_TAKER_RATE = 0.006
export const BITSO_LIMITS = { min: 10, perDay: 1_000, per30Days: 6_000 }

/** Prex's own commission. It does not say what its exchange rate adds. */
export const PREX_COMMISSION_RATE = 0.02
/** Payoneer's "end to end" figure for the same route. Includes the commission. */
export const PREX_END_TO_END_RATE = 0.038
export const PREX_LIMITS = { min: 10, perTransfer: 2_000 }

/** Differences smaller than this are noise, given how the rates are sourced. */
export const TOO_CLOSE = 0.01

/* Routes ------------------------------------------------------------------- */

/** Payoneer charges 0% or 1% depending on the account, so the user sets it. */
function payoneerReceive(amount: number, method: PaymentMethod, feeRate: number): FeeStep {
  if (method === 'balance') {
    return {
      kind: 'receive',
      usdLow: 0,
      usdHigh: 0,
      evidence: 'published',
      note: 'payoneerReceiveWaived',
    }
  }
  if (feeRate === 0) {
    return {
      kind: 'receive',
      usdLow: 0,
      usdHigh: 0,
      evidence: 'published',
      note: 'payoneerReceiveFree',
    }
  }
  const fee = Math.max(PAYONEER_RECEIVE_MIN_USD, amount * feeRate)
  return {
    kind: 'receive',
    usdLow: fee,
    usdHigh: fee,
    evidence: 'published',
    note: 'payoneerReceive',
  }
}

export function estimateArq(amount: number, rate: number): PayoutEstimate {
  const net = Math.max(0, amount - ARQ_ACH_RECEIVE_USD)
  return {
    provider: 'arq',
    low: net * rate,
    high: net * rate,
    rate,
    steps: [
      {
        kind: 'receive',
        usdLow: ARQ_ACH_RECEIVE_USD,
        usdHigh: ARQ_ACH_RECEIVE_USD,
        evidence: 'published',
        note: 'arqReceive',
      },
      { kind: 'convert', usdLow: 0, usdHigh: 0, evidence: 'estimate', note: 'arqConvert' },
    ],
    days: 1,
    transfers: 1,
  }
}

export function estimateBitso(
  amount: number,
  method: PaymentMethod,
  rate: number,
  feeRate = PAYONEER_RECEIVE_RATE,
): PayoutEstimate {
  const receive = payoneerReceive(amount, method, feeRate)
  const inPayoneer = Math.max(0, amount - receive.usdHigh)
  const withdrawal = inPayoneer * BITSO_WITHDRAW_RATE
  const digitalDollars = inPayoneer - withdrawal
  const spread = digitalDollars * BITSO_MARKET_TAKER_RATE

  return {
    provider: 'bitso',
    low: (digitalDollars - spread) * rate,
    high: digitalDollars * rate,
    rate,
    steps: [
      receive,
      {
        kind: 'withdraw',
        usdLow: withdrawal,
        usdHigh: withdrawal,
        evidence: 'published',
        note: 'bitsoWithdraw',
      },
      { kind: 'convert', usdLow: 0, usdHigh: spread, evidence: 'estimate', note: 'bitsoConvert' },
    ],
    days: Math.max(1, Math.ceil(inPayoneer / BITSO_LIMITS.perDay)),
    transfers: Math.max(1, Math.ceil(inPayoneer / BITSO_LIMITS.perDay)),
  }
}

export function estimatePrex(
  amount: number,
  method: PaymentMethod,
  mepRate: number,
  feeRate = PAYONEER_RECEIVE_RATE,
): PayoutEstimate {
  const receive = payoneerReceive(amount, method, feeRate)
  const inPayoneer = Math.max(0, amount - receive.usdHigh)
  const commission = inPayoneer * PREX_COMMISSION_RATE
  const endToEnd = inPayoneer * PREX_END_TO_END_RATE

  return {
    provider: 'prex',
    low: (inPayoneer - endToEnd) * mepRate,
    high: (inPayoneer - commission) * mepRate,
    rate: mepRate,
    steps: [
      receive,
      // One step, not two: the end-to-end figure already contains the commission.
      {
        kind: 'withdraw',
        usdLow: commission,
        usdHigh: endToEnd,
        evidence: 'published',
        note: 'prexWithdraw',
      },
    ],
    days: 1,
    transfers: Math.max(1, Math.ceil(inPayoneer / PREX_LIMITS.perTransfer)),
  }
}

/* Comparison --------------------------------------------------------------- */

const midpoint = (estimate: PayoutEstimate) => (estimate.low + estimate.high) / 2

export function areTooClose(a: PayoutEstimate, b: PayoutEstimate): boolean {
  const [top, next] = midpoint(a) >= midpoint(b) ? [a, b] : [b, a]
  if (top.low <= next.high) return true
  return (top.low - next.high) / next.high < TOO_CLOSE
}

export function comparePayouts(
  amount: number,
  method: PaymentMethod,
  rates: RouteRates,
  feeRate = PAYONEER_RECEIVE_RATE,
): PayoutComparison {
  const ranked: PayoutEstimate[] = []
  const unranked: Unranked[] = []

  // ARQ from a Payoneer balance needs a Payoneer-to-US-bank withdrawal, whose
  // fee for Argentine accounts we could not confirm. Unranked beats guessed.
  if (method === 'balance') unranked.push({ provider: 'arq', reason: 'feeUnconfirmed' })
  else if (rates.arq === null) unranked.push({ provider: 'arq', reason: 'noRate' })
  else if (amount <= ARQ_ACH_RECEIVE_USD) {
    unranked.push({ provider: 'arq', reason: 'belowMinimum' })
  } else ranked.push(estimateArq(amount, rates.arq))

  const afterReceiving = amount - payoneerReceive(amount, method, feeRate).usdHigh

  if (rates.bitso === null) unranked.push({ provider: 'bitso', reason: 'noRate' })
  else if (afterReceiving < BITSO_LIMITS.min) {
    unranked.push({ provider: 'bitso', reason: 'belowMinimum' })
  } else if (afterReceiving > BITSO_LIMITS.per30Days) {
    unranked.push({ provider: 'bitso', reason: 'aboveLimit' })
  } else ranked.push(estimateBitso(amount, method, rates.bitso, feeRate))

  if (rates.mep === null) unranked.push({ provider: 'prex', reason: 'noRate' })
  else if (afterReceiving < PREX_LIMITS.min) {
    unranked.push({ provider: 'prex', reason: 'belowMinimum' })
  } else ranked.push(estimatePrex(amount, method, rates.mep, feeRate))

  ranked.sort((a, b) => midpoint(b) - midpoint(a))

  const tooClose = ranked.length > 1 && areTooClose(ranked[0], ranked[1])
  return {
    ranked,
    unranked,
    tooClose,
    winner: ranked.length > 1 && !tooClose ? ranked[0].provider : null,
  }
}
