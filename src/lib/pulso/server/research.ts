import 'server-only'

import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'

import { logFailure } from '@/lib/server/account'

import { COUNTRIES, type Depth, type PulsoProblem, type Research, type ResearchReply, type ResearchRequest } from '../contract.ts'
import { budgetMonth, readLimits } from '../limits.ts'
import { normalizeResearch, withLanguageNote } from '../normalize.ts'
import { buildResearchRequest, PROMPT_VERSION } from '../prompts.ts'
import { cacheKeyParts, cleanQuestion, questionProblem } from '../question.ts'
import { call, pulsoAvailable, pulsoDb, RESEARCH_COLUMNS, toResearch, visibleMode } from './db.ts'
import { askExa } from './exa.ts'
import { serviceMode, type ExaAnswer } from './exa-client.ts'
import { creditsOut, priceOf, settle } from './spend.ts'

const STATUS: Record<PulsoProblem, number> = {
  invalid: 400, personal: 400, 'signed-out': 401, 'not-found': 404, quota: 429, rate: 429, paused: 503, off: 503, unavailable: 503,
}

export interface Outcome { status: number; body: ResearchReply }
export const refuse = (error: PulsoProblem): Outcome => ({ status: STATUS[error], body: { error } })

/** Days an answer is reused before the same question is searched again. */
function keepFor(depth: Depth): number {
  const hours = Number(process.env[depth === 'deep' ? 'PULSO_DEEP_CACHE_HOURS' : 'PULSO_STANDARD_CACHE_HOURS'])
  return (Number.isFinite(hours) && hours > 0 ? hours : depth === 'deep' ? 168 : 72) * 3_600_000
}

export const expiry = (depth: Depth) => new Date(Date.now() + keepFor(depth)).toISOString()

/** The request as the page sent it, or null if it isn't one. The text itself is checked later. */
export function parseRequest(body: Record<string, unknown>): ResearchRequest | null {
  const { lang, depth, country } = body
  if (lang !== 'es' && lang !== 'en') return null
  if (depth !== 'standard' && depth !== 'deep') return null
  const place = country === null || country === undefined ? null : COUNTRIES.find((one) => one === country)
  if (place === undefined) return null
  return { question: cleanQuestion(body.question), lang, depth, country: place }
}

export const cacheKey = (request: ResearchRequest) =>
  createHash('sha256').update(cacheKeyParts(request, visibleMode(), PROMPT_VERSION)).digest('hex')

/** Sends one research question and checks the answer. Never throws, so the caller can always settle. */
export async function runResearch(request: ResearchRequest) {
  const today = new Date().toISOString().slice(0, 10)
  const body = buildResearchRequest(request.question, request.lang, request.depth, request.country, today)
  let answer: ExaAnswer = { ok: false, charged: true, cost: null, latency: 0, problem: 'network' }
  try {
    answer = await askExa(body, { kind: 'research', lang: request.lang })
    if (!answer.ok) return { answer, result: null, problem: answer.problem }
    const read = normalizeResearch(answer.data, request.lang, today)
    if (!read.ok) return { answer, result: null, problem: read.problem }
    const drifted = read.language === 'drifted'
    return { answer, result: drifted ? withLanguageNote(read.result, request.lang) : read.result, problem: drifted ? 'language' : null }
  } catch (error) {
    logFailure('pulso-research', error)
    return { answer, result: null, problem: 'crashed' }
  }
}

async function readResearch(db: SupabaseClient, id: string): Promise<Research | null> {
  const { data, error } = await db.from('pulso_research').select(`${RESEARCH_COLUMNS}, result`)
    .eq('id', id).eq('mode', visibleMode()).maybeSingle()
  if (error) throw error
  return data && toResearch(data)
}

type Begun =
  | { state: 'cached' | 'pending'; id: string }
  | { state: 'started'; id: string; usage: string }
  | { state: 'refused'; reason: 'paused' | 'quota' | 'rate' }

/** Answers from the cache, joins an identical search already running, or pays for a new one. */
export async function startResearch(userId: string, network: string, request: ResearchRequest): Promise<Outcome> {
  const problem = questionProblem(request.question)
  if (problem) return refuse(problem)
  if (serviceMode() === 'off') return refuse('off')
  if (!pulsoAvailable()) return refuse('unavailable')

  const db = pulsoDb()
  const limits = readLimits()
  const begun = await call<Begun>(db, 'pulso_begin', {
    p_user: userId, p_network: network, p_key: cacheKey(request), p_question: request.question,
    p_lang: request.lang, p_depth: request.depth, p_country: request.country, p_mode: visibleMode(),
    p_estimate: priceOf(request.depth), p_month: budgetMonth(),
    // Without credits nothing new starts, but saved answers still open.
    p_limits: (await creditsOut(db)) ? { ...limits, monthly: 0, sharedReserve: 0 } : limits,
  })
  if (begun.state === 'refused') return refuse(begun.reason)
  if (begun.state !== 'started') {
    const research = await readResearch(db, begun.id)
    if (!research || research.state === 'failed') return refuse('unavailable')
    return { status: research.state === 'ready' ? 200 : 202, body: { research, cached: true } }
  }

  const { answer, result, problem: failure } = await runResearch(request)
  let research: Research | null = null
  try {
    if (result) {
      const { data, error } = await db.from('pulso_research')
        .update({ state: 'ready', result, expires_at: expiry(request.depth) })
        .eq('id', begun.id).eq('state', 'pending').select(`${RESEARCH_COLUMNS}, result`).maybeSingle()
      if (error) throw error
      research = data && toResearch(data)
    }
    if (!research) await db.from('pulso_research').update({ state: 'failed' }).eq('id', begun.id).eq('state', 'pending')
  } catch (error) {
    // Left pending, it is given up after three minutes.
    logFailure('pulso-store', error)
  } finally {
    await settle(db, begun.usage, answer, research !== null, research ? failure : failure ?? 'store')
      .catch((error) => logFailure('pulso-settle', error))
  }
  if (research) return { status: 200, body: { research, cached: false } }
  return refuse(failure === 'credits' ? 'paused' : 'unavailable')
}

/** Research this person may open: what they asked, or what was shared or featured. */
export async function openResearch(id: string, userId: string | null): Promise<{ research: Research; mine: boolean } | null> {
  const db = pulsoDb()
  const { data, error } = await db.from('pulso_research')
    .select(`${RESEARCH_COLUMNS}, featured, result, pulso_history(user_id)`)
    .eq('id', id).eq('mode', visibleMode()).maybeSingle()
  if (error) throw error
  if (!data) return null
  const askers = data.pulso_history.map((entry) => entry.user_id)
  const mine = userId !== null && askers.includes(userId)
  // A link stops working once nobody who asked is left to close it.
  const open = data.featured || (data.shared && askers.length > 0)
  return mine || open ? { research: toResearch(data), mine } : null
}

const asked = async (db: SupabaseClient, id: string, userId: string) => {
  const { data, error } = await db.from('pulso_history').select('research_id, pulso_research!inner(mode, state)')
    .eq('research_id', id).eq('user_id', userId).eq('pulso_research.mode', visibleMode()).maybeSingle()
  if (error) throw error
  return data !== null
}

/** False when this person never asked it, which looks the same as not existing. */
export async function shareResearch(id: string, userId: string, shared: boolean): Promise<boolean> {
  const db = pulsoDb()
  if (!(await asked(db, id, userId))) return false
  const { data, error } = await db.from('pulso_research').update({ shared }).eq('id', id).eq('state', 'ready').select('id')
  if (error) throw error
  return data.length === 1
}

export async function forgetResearch(id: string, userId: string): Promise<boolean> {
  const db = pulsoDb()
  if (!(await asked(db, id, userId))) return false
  const removed = await db.from('pulso_history').delete().eq('research_id', id).eq('user_id', userId)
  if (removed.error) throw removed.error
  // The answer stays for others who ask the same, but a link nobody can close is closed.
  const { count, error } = await db.from('pulso_history').select('user_id', { count: 'exact', head: true }).eq('research_id', id)
  if (error) throw error
  if (count === 0) {
    const closed = await db.from('pulso_research').update({ shared: false }).eq('id', id)
    if (closed.error) throw closed.error
  }
  return true
}

export async function history(userId: string): Promise<Record<string, unknown>[]> {
  const { data, error } = await pulsoDb().from('pulso_history')
    .select(`asked_at, pulso_research!inner(${RESEARCH_COLUMNS})`)
    .eq('user_id', userId).eq('pulso_research.mode', visibleMode()).neq('pulso_research.state', 'failed')
    .order('asked_at', { ascending: false }).limit(50)
  if (error) throw error
  return data.map((entry) => entry.pulso_research as unknown as Record<string, unknown>)
}
