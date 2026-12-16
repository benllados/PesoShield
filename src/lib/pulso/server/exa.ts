import 'server-only'

import type { ExaRequest } from '../prompts.ts'
import { sendToExa, serviceMode, type ExaAnswer } from './exa-client.ts'
import { exampleAnswer, type Ask } from './examples.ts'

/** Asks Exa, or answers with example data when this process runs in fixture mode. */
export async function askExa(body: ExaRequest, ask: Ask): Promise<ExaAnswer> {
  const mode = serviceMode()
  if (mode === 'fixture') return exampleAnswer(body, ask)
  if (mode === 'off') return { ok: false, charged: false, cost: null, latency: 0, problem: 'key' }
  return sendToExa(body, process.env.EXA_API_KEY!)
}
