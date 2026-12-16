/** The one request Pulso sends to Exa. No 'server-only' here so tests can run it with a fake fetch. */
import type { Mode } from '../contract.ts'
import type { ExaRequest } from '../prompts.ts'

const ENDPOINT = 'https://api.exa.ai/search'
export const TIMEOUT_MS = { auto: 45_000, deep: 100_000 } as const

export type Service = Mode | 'off'

/**
 * live: real searches, with a key. fixture: example answers at no cost, never in
 * production. Anything else, a misspelled value included, is off: a typo must not spend.
 */
export function serviceMode(env: Record<string, string | undefined> = process.env): Service {
  const mode = env.PULSO_MODE?.trim() || 'live'
  if (mode === 'fixture') return env.VERCEL_ENV === 'production' ? 'off' : 'fixture'
  return mode === 'live' && env.EXA_API_KEY ? 'live' : 'off'
}

export type ExaProblem = 'credits' | 'key' | 'limited' | 'refused' | 'timeout' | 'network' | 'server' | 'unreadable'

export type ExaAnswer =
  /** `cost` is null when the answer doesn't say: the estimate stands. */
  | { ok: true; charged: true; cost: number | null; latency: number; data: unknown }
  /** `charged` is true whenever it can't be ruled out, so the budget never counts too little. */
  | { ok: false; charged: boolean; cost: null; latency: number; problem: ExaProblem }

const REFUSALS: Record<number, ExaProblem> = { 401: 'key', 402: 'credits', 403: 'key', 429: 'limited' }

function readCost(data: unknown): number | null {
  const total = (data as { costDollars?: { total?: unknown } } | null)?.costDollars?.total
  return typeof total === 'number' && Number.isFinite(total) && total >= 0 && total < 100 ? total : null
}

/** Sends one paid request, once. A failure is reported and never retried here. */
export async function sendToExa(
  body: ExaRequest, key: string, options: { fetch?: typeof fetch; timeout?: number } = {},
): Promise<ExaAnswer> {
  const { fetch: send = fetch, timeout = TIMEOUT_MS[body.type] } = options
  const started = Date.now()
  const failed = (problem: ExaProblem, charged: boolean): ExaAnswer =>
    ({ ok: false, charged, cost: null, latency: Date.now() - started, problem })
  try {
    const response = await send(ENDPOINT, {
      method: 'POST',
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
      cache: 'no-store',
      // A redirect would carry the key somewhere else.
      redirect: 'error',
    })
    if (!response.ok) {
      const refused = response.status >= 400 && response.status < 500 && response.status !== 408
      return failed(REFUSALS[response.status] ?? (refused ? 'refused' : 'server'), !refused)
    }
    const text = await response.text()
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      return failed('unreadable', true)
    }
    if (typeof data !== 'object' || data === null) return failed('unreadable', true)
    return { ok: true, charged: true, cost: readCost(data), latency: Date.now() - started, data }
  } catch (error) {
    const name = (error as Error)?.name
    return failed(name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network', true)
  }
}
