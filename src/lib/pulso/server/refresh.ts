import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { EXAMPLES, TOPICS } from '@/data/pulso/catalog'
import type { Topic } from '@/data/pulso/types'
import { logFailure } from '@/lib/server/account'

import type { Brief, ResearchRequest } from '../contract.ts'
import { budgetMonth, readLimits } from '../limits.ts'
import { dedupeBriefs, normalizeBriefs, normalizeReport } from '../normalize.ts'
import { buildReportRequest, buildTopicRequest, type ExaRequest } from '../prompts.ts'
import { call, pulsoDb, visibleMode } from './db.ts'
import { askExa } from './exa.ts'
import { TIMEOUT_MS, type ExaAnswer } from './exa-client.ts'
import type { Ask } from './examples.ts'
import { cacheKey, expiry, runResearch } from './research.ts'
import { creditsOut, priceOf, settle, standing } from './spend.ts'
import { briefsOfWeek, composeReport, finishedWeek, isDue, type Attempt, type Week } from './week.ts'

/** Vercel stops the function at 300 s, so no search starts unless its full timeout still fits. */
const STOP_MS = 285_000
const AT_ONCE = 3

export interface Step { name: string; state: 'done' | 'skipped' | 'failed'; found?: number; problem?: string }

type Job = { refused: string } | { answer: ExaAnswer; usage: string }

/** Everything one run shares: the clock, the database and whether money ran out on the way. */
class Run {
  readonly db: SupabaseClient = pulsoDb()
  readonly mode = visibleMode()
  readonly started = Date.now()
  readonly today = new Date().toISOString().slice(0, 10)
  /** Set once the budget or the credits are gone: nothing else starts. */
  stopped: string | null = null
  private attempts = new Map<string, Attempt>()

  // Example runs keep their own record, or they would hide that a real update is due.
  private key = (name: string) => (this.mode === 'fixture' ? `fixture:${name}` : name)

  async load() {
    const { data, error } = await this.db.from('pulso_topics').select('topic, refreshed_at, problem')
    if (error) throw error
    this.attempts = new Map(data.map((row) => [row.topic, row]))
    if (await creditsOut(this.db)) this.stopped = 'credits'
  }

  last = (name: string) => this.attempts.get(this.key(name))

  blocked(type: ExaRequest['type']): string | null {
    return this.stopped ?? (Date.now() - this.started + TIMEOUT_MS[type] > STOP_MS ? 'time' : null)
  }

  /** Takes a job, so that two runs at once can't both pay for it. */
  async claim(name: string): Promise<boolean> {
    const before = this.last(name)
    const row = { topic: this.key(name), refreshed_at: new Date().toISOString(), problem: 'running' }
    if (!before) {
      const { error } = await this.db.from('pulso_topics').insert(row)
      if (error && error.code !== '23505') throw error
      return !error
    }
    const { data, error } = await this.db.from('pulso_topics').update(row)
      .eq('topic', row.topic).eq('refreshed_at', before.refreshed_at).select('topic')
    if (error) throw error
    return data.length === 1
  }

  async record(name: string, problem: string | null, found = 0) {
    const { error } = await this.db.from('pulso_topics').update({ problem, found }).eq('topic', this.key(name))
    if (error) throw error
  }

  /** Sets the money aside first. Null when the month can't cover it. */
  async reserve(name: string, type: ExaRequest['type']): Promise<string | null> {
    const estimate = priceOf(type === 'deep' ? 'deep' : 'standard')
    const usage = await call<string | null>(this.db, 'pulso_reserve', {
      p_kind: 'shared', p_topic: name, p_estimate: estimate, p_month: budgetMonth(), p_monthly: readLimits().monthly,
    })
    if (!usage) this.stopped = 'budget'
    return usage
  }

  async ask(name: string, body: ExaRequest, ask: Ask): Promise<Job> {
    const usage = await this.reserve(name, body.type)
    if (!usage) return { refused: 'budget' }
    let answer: ExaAnswer = { ok: false, charged: true, cost: null, latency: 0, problem: 'network' }
    try {
      answer = await askExa(body, ask)
    } catch (error) {
      logFailure('pulso-refresh', error)
    }
    if (!answer.ok && answer.problem === 'credits') this.stopped = 'credits'
    return { answer, usage }
  }

  settle = (usage: string, answer: ExaAnswer, ok: boolean, problem: string | null) =>
    settle(this.db, usage, answer, ok, problem).catch((error) => logFailure('pulso-settle', error))
}

async function storedBriefs(run: Run): Promise<Brief[]> {
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString()
  const { data, error } = await run.db.from('pulso_briefs').select('data')
    .eq('mode', run.mode).eq('hidden', false).gte('found_at', since).order('found_at', { ascending: false }).limit(1000)
  if (error) throw error
  return data.map((row) => row.data as Brief)
}

async function refreshTopic(run: Run, topic: Topic, known: Brief[]): Promise<Step> {
  const job = await run.ask(topic.id, buildTopicRequest(topic, run.today), { kind: 'topic', topic })
  if ('refused' in job) return { name: topic.id, state: 'skipped', problem: job.refused }
  const { answer, usage } = job
  let problem: string | null = answer.ok ? 'store' : answer.problem
  let found = 0
  try {
    if (answer.ok) {
      const read = normalizeBriefs(answer.data, topic, run.today, run.mode, new Date().toISOString())
      if (!read.ok) problem = read.problem
      else {
        // The same story often comes back a week later with other words.
        const fresh = dedupeBriefs(read.briefs, known.filter((brief) => brief.kind === topic.kind))
        if (fresh.length > 0) {
          const { error } = await run.db.from('pulso_briefs').upsert(
            fresh.map((brief) => ({
              id: brief.id, topic: topic.id, kind: brief.kind, category: brief.category, country: brief.country,
              company: brief.company, date: brief.date, mode: brief.mode, data: brief, found_at: brief.foundAt,
            })),
            { onConflict: 'id', ignoreDuplicates: true },
          )
          if (error) throw error
          known.push(...fresh)
        }
        found = fresh.length
        problem = null
      }
    }
  } catch (error) {
    logFailure('pulso-briefs', error)
  } finally {
    await run.settle(usage, answer, problem === null, problem)
  }
  return problem ? { name: topic.id, state: 'failed', problem } : { name: topic.id, state: 'done', found }
}

/** Claims, runs and records one job, and turns any surprise into a reported failure. */
async function attempt(run: Run, name: string, type: ExaRequest['type'], work: () => Promise<Step>): Promise<Step> {
  const blocked = run.blocked(type)
  if (blocked) return { name, state: 'skipped', problem: blocked }
  try {
    if (!(await run.claim(name))) return { name, state: 'skipped', problem: 'running' }
    const step = await work()
    await run.record(name, step.state === 'done' ? null : step.problem ?? 'failed', step.found)
    return step
  } catch (error) {
    logFailure('pulso-refresh', error)
    return { name, state: 'failed', problem: 'database' }
  }
}

async function pool<T>(items: T[], work: (item: T) => Promise<Step>): Promise<Step[]> {
  const queue = [...items]
  const steps: Step[] = []
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) steps.push(await work(item))
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  return steps
}

async function refreshTopics(run: Run, topics: Topic[]): Promise<Step[]> {
  if (topics.length === 0) return []
  const known = await storedBriefs(run)
  return pool(topics, (topic) => attempt(run, topic.id, 'auto', () => refreshTopic(run, topic, known)))
}

/**
 * Reports for the last two finished weeks, each made once and then left alone.
 * Looking two weeks back makes up for a run that was missed or ran out of time.
 */
async function buildReports(run: Run): Promise<Step[]> {
  const weeks = [finishedWeek(run.today), finishedWeek(run.today, 2)]
  const { data, error } = await run.db.from('pulso_reports').select('slug, mode').in('slug', weeks.map((week) => week.slug))
  if (error) throw error
  // An example never replaces a real report; a real one does replace an example.
  const made = new Set(data.filter((row) => row.mode === run.mode || row.mode === 'live').map((row) => row.slug))
  const missing = weeks.filter((week) => !made.has(week.slug) && isDue(run.last(`report:${week.slug}`), 0.9, new Date(), false))
  if (missing.length === 0) return [{ name: 'report', state: 'skipped', problem: 'not due' }]
  const steps: Step[] = []
  for (const week of missing) steps.push(await buildReport(run, week))
  return steps
}

/** Its sections are briefs already stored, so a report costs one deep search, for the overview. */
async function buildReport(run: Run, week: Week): Promise<Step> {
  const briefs = briefsOfWeek(await storedBriefs(run), week)
  const name = `report:${week.slug}`
  if (briefs.length === 0) return { name, state: 'skipped', problem: 'no briefs' }

  return attempt(run, name, 'deep', async () => {
    const job = await run.ask(name, buildReportRequest(briefs, week.from, week.to, run.today), { kind: 'report' })
    if ('refused' in job) return { name, state: 'skipped', problem: job.refused }
    const { answer, usage } = job
    let problem: string | null = answer.ok ? 'store' : answer.problem
    try {
      if (answer.ok) {
        const read = normalizeReport(answer.data, run.today)
        if (!read.ok) problem = read.problem
        else {
          const report = composeReport(week, briefs, read.text, run.mode, new Date().toISOString())
          const row = { slug: week.slug, mode: run.mode, data: report, created_at: report.createdAt }
          const saved = await run.db.from('pulso_reports').upsert(row, { onConflict: 'slug' })
          if (saved.error) throw saved.error
          problem = null
        }
      }
    } catch (failure) {
      logFailure('pulso-report', failure)
    } finally {
      await run.settle(usage, answer, problem === null, problem)
    }
    return problem ? { name, state: 'failed', problem } : { name, state: 'done', found: briefs.length }
  })
}

/** Example questions from the catalog, answered once by the same engine and shown to everyone. */
async function buildExamples(run: Run): Promise<Step[]> {
  const requests = EXAMPLES.flatMap(({ id, question, depth, country }) =>
    (['es', 'en'] as const).map((lang) => ({
      name: `example:${id}:${lang}`,
      request: { question: question[lang], lang, depth, country } satisfies ResearchRequest,
    })))
  const { data, error } = await run.db.from('pulso_research').select('question, lang, depth, country')
    .eq('featured', true).eq('state', 'ready').eq('mode', run.mode)
  if (error) throw error
  // Compared by question and not by cache key: a new PROMPT_VERSION must not pay for all of them again.
  const same = ({ question, lang, depth, country }: Pick<ResearchRequest, 'question' | 'lang' | 'depth' | 'country'>) => JSON.stringify([question, lang, depth, country])
  const made = new Set(data.map((row) => same(row as ResearchRequest)))
  const missing = requests.filter(({ request }) => !made.has(same(request)))

  return pool(missing, ({ name, request }) => {
    const type = request.depth === 'deep' ? 'deep' : 'auto'
    return attempt(run, name, type, async () => {
      const usage = await run.reserve(name, type)
      if (!usage) return { name, state: 'skipped', problem: 'budget' }
      const { answer, result, problem: failure } = await runResearch(request)
      if (failure === 'credits') run.stopped = 'credits'
      let problem = result ? 'store' : failure ?? 'failed'
      try {
        if (result) {
          const saved = await run.db.from('pulso_research').insert({
            cache_key: cacheKey(request), question: request.question, lang: request.lang, depth: request.depth,
            country: request.country, state: 'ready', mode: run.mode, result, featured: true, expires_at: expiry(request.depth),
          })
          if (saved.error) throw saved.error
          problem = ''
        }
      } catch (failure) {
        logFailure('pulso-example', failure)
      } finally {
        await run.settle(usage, answer, problem === '', problem || failure)
      }
      return problem ? { name, state: 'failed', problem } : { name, state: 'done' }
    })
  })
}

export interface RefreshOptions { topic?: string; report?: boolean; examples?: boolean }

/** Null for a topic that doesn't exist. */
export async function refresh(options: RefreshOptions): Promise<{ service: string; steps: Step[] } | null> {
  const one = options.topic === undefined ? null : TOPICS.find((topic) => topic.id === options.topic)
  if (one === undefined) return null
  const run = new Run()
  const { state } = await standing(run.db)
  if (state === 'off') return { service: state, steps: [] }
  await run.load()

  if (options.examples) return { service: state, steps: await buildExamples(run) }
  if (one) return { service: state, steps: await refreshTopics(run, [one]) }
  if (options.report) return { service: state, steps: await buildReports(run) }

  // When personal searches ran out, the part of the budget kept for shared
  // updates still pays for these, half as often.
  const due = TOPICS.filter((topic) => isDue(run.last(topic.id), topic.everyDays, new Date(), state !== 'ok'))
  const steps = await refreshTopics(run, due)
  return { service: state, steps: [...steps, ...(await buildReports(run))] }
}
