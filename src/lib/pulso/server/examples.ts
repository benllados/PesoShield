/**
 * Answers for fixture mode: the recorded live responses, and written examples
 * where nothing was recorded. Loaded only when asked for, and always free.
 */
import type { Topic } from '../../../data/pulso/types.ts'
import type { PulsoLang } from '../contract.ts'
import type { ExaRequest } from '../prompts.ts'
import type { ExaAnswer } from './exa-client.ts'

export type Ask = { kind: 'research'; lang: PulsoLang } | { kind: 'topic'; topic: Topic } | { kind: 'report' }

/** A question with these words fails, to try out what people see when a search does. */
const FAIL = /simular falla|simulate failure/i

const LOAD = {
  es: () => import('../../../../tests/fixtures/pulso/research-deep.json'),
  en: () => import('../../../../tests/fixtures/pulso/examples/research-en.json'),
  ar: () => import('../../../../tests/fixtures/pulso/regulation-ar.json'),
  br: () => import('../../../../tests/fixtures/pulso/regulation-br-with-urls.json'),
  regulation: () => import('../../../../tests/fixtures/pulso/examples/regulation.json'),
  news: () => import('../../../../tests/fixtures/pulso/examples/news.json'),
  company: () => import('../../../../tests/fixtures/pulso/examples/company.json'),
  report: () => import('../../../../tests/fixtures/pulso/examples/report.json'),
}

function pick(ask: Ask): keyof typeof LOAD {
  if (ask.kind === 'research') return ask.lang
  if (ask.kind === 'report') return 'report'
  const { kind, country } = ask.topic
  return kind === 'regulation' && (country === 'ar' || country === 'br') ? country : kind
}

/** Written examples say {{day-3}} and {{topic}}, so they stay recent and differ between topics. */
export function fillExample(json: string, topic: string, now: Date): unknown {
  const filled = json
    .replace(/\{\{day-(\d+)\}\}/g, (_, days) => new Date(now.getTime() - Number(days) * 86_400_000).toISOString().slice(0, 10))
    .replaceAll('{{topic}}', topic.replace(/[^\w-]/g, ''))
  return JSON.parse(filled)
}

export async function exampleAnswer(body: ExaRequest, ask: Ask): Promise<ExaAnswer> {
  const latency = body.type === 'deep' ? 1500 : 700
  await new Promise((done) => setTimeout(done, latency))
  if (FAIL.test(body.query)) return { ok: false, charged: true, cost: null, latency, problem: 'timeout' }
  const { response } = await LOAD[pick(ask)]()
  const data = fillExample(JSON.stringify(response), ask.kind === 'topic' ? ask.topic.id : ask.kind, new Date())
  return { ok: true, charged: true, cost: 0, latency, data }
}
