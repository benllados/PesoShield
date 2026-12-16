import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { Mode, Research } from '../contract.ts'
import { serviceMode } from './exa-client.ts'

export const pulsoAvailable = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY)

/**
 * The only way to Pulso's tables. This key passes over row security, so what a
 * person may see is checked in this folder, and the key never leaves the server.
 */
export function pulsoDb(): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      // A slow database must not hold a page: the saved copy answers instead.
      fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10_000) }),
    },
  })
}

/** Example rows are only ever shown by a process that runs on examples. */
export const visibleMode = (): Mode => (serviceMode() === 'fixture' ? 'fixture' : 'live')

/** Budget, quota and cache rules live in the database; this throws when one can't be applied. */
export async function call<T>(db: SupabaseClient, name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(name, args)
  if (error) throw error
  return data as T
}

export const RESEARCH_COLUMNS = 'id, question, lang, depth, country, state, mode, created_at'

/** The database gives up on a silent run after three minutes; people waiting see the same. */
const RUN_LIMIT_MS = 180_000

export function toResearch(row: Record<string, unknown>, shared = false): Research {
  const lost = row.state === 'pending' && Date.now() - Date.parse(String(row.created_at)) > RUN_LIMIT_MS
  return {
    id: row.id, question: row.question, lang: row.lang, depth: row.depth, country: row.country, mode: row.mode,
    state: lost ? 'failed' : row.state,
    createdAt: row.created_at,
    shared,
    result: row.state === 'ready' ? row.result ?? null : null,
  } as Research
}

export function toSummary(row: Record<string, unknown>, sharedByAsker = false) {
  const { id, question, lang, depth, country, state, createdAt, shared } = toResearch(row, sharedByAsker)
  return { id, question, lang, depth, country, state, createdAt, shared }
}
