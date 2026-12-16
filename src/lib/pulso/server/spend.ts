import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { Allowance, Depth, ServiceState } from '../contract.ts'
import { budgetMonth, nextReset, PRICE, readLimits, tierFor, type Tier } from '../limits.ts'
import { call } from './db.ts'
import { serviceMode, type ExaAnswer } from './exa-client.ts'

/** Example answers cost nothing and must not use up the real budget. */
export const priceOf = (depth: Depth) => (serviceMode() === 'fixture' ? 0 : PRICE[depth])

/** True for an hour after Exa says the credits ran out, so nobody waits for a refusal. */
export async function creditsOut(db: SupabaseClient): Promise<boolean> {
  const { count, error } = await db.from('pulso_usage').select('id', { count: 'exact', head: true })
    .eq('problem', 'credits').gt('at', new Date(Date.now() - 3_600_000).toISOString())
  if (error) throw error
  return (count ?? 0) > 0
}

export interface Standing { state: ServiceState; tier: Tier | null }

export async function standing(db: SupabaseClient): Promise<Standing> {
  if (serviceMode() === 'off') return { state: 'off', tier: null }
  const limits = readLimits()
  const month = budgetMonth()
  const [personal, total, out] = await Promise.all([
    call<number>(db, 'pulso_spent', { p_month: month, p_personal: true }),
    call<number>(db, 'pulso_spent', { p_month: month }),
    creditsOut(db),
  ])
  const tier = tierFor(limits, Number(personal))
  const next = priceOf('standard')
  const room = Number(personal) + next <= limits.monthly - limits.sharedReserve && Number(total) + next <= limits.monthly
  if (out || !tier || !room) return { state: 'paused', tier: null }
  return { state: tier === limits.tiers[0] ? 'ok' : 'reduced', tier }
}

export async function allowance(db: SupabaseClient, userId: string, tier: Tier | null): Promise<Allowance> {
  const used = (kind: Depth) => call<number>(db, 'pulso_used', { p_user: userId, p_month: budgetMonth(), p_kind: kind })
  const [standard, deep] = await Promise.all([used('standard'), used('deep')])
  return {
    standard: { used: standard, limit: tier?.standard ?? 0 },
    deep: { used: deep, limit: tier?.deep ?? 0 },
    resets: nextReset(),
  }
}

/**
 * Closes a reservation. Tried twice, as it only touches our own database; if
 * both fail the reservation keeps counting against the budget.
 */
export async function settle(
  db: SupabaseClient, usage: string, answer: Pick<ExaAnswer, 'charged' | 'cost' | 'latency'>, ok: boolean, problem: string | null,
): Promise<void> {
  const args = {
    p_usage: usage, p_charged: answer.charged, p_actual: answer.cost, p_ok: ok, p_problem: problem, p_latency: Math.round(answer.latency),
  }
  try {
    await call(db, 'pulso_settle', args)
  } catch {
    await call(db, 'pulso_settle', args)
  }
}
