/**
 * Runs today's text and source checks over what was stored before they existed, and the
 * cuts people made to the example answers (cuts.mjs):
 *   node scripts/pulso/repair.mjs [--write]
 * Without --write it only lists what would change. Free: it never searches. Touches
 * news items, reports and the site's own example answers, never what a person asked.
 */
import { isDeepStrictEqual } from 'node:util'

import { checkResearch, tidyPair } from '../../src/lib/pulso/normalize.ts'
import { applyCuts } from './cuts.mjs'
import { all, db } from './env.mjs'

/** Slips no general rule can fix, by the exact words. */
const WORDING = [['remesas agentic liquidadas', 'remesas hechas por agentes de IA y liquidadas']]
const pair = (value) => {
  const tidied = tidyPair(value)
  return { ...tidied, es: WORDING.reduce((text, [wrong, right]) => text.replace(wrong, right), tidied.es) }
}
const brief = (one) => ({ ...one, headline: pair(one.headline), summary: pair(one.summary), impact: one.impact && pair(one.impact) })
const report = (one) => ({
  ...one,
  overview: pair(one.overview),
  ...Object.fromEntries(['developments', 'funding', 'companies', 'regulation'].map((name) => [name, one[name].map(brief)])),
  opportunities: one.opportunities.map((each) => ({ ...each, title: pair(each.title), detail: pair(each.detail) })),
})

async function repair(table, key, column, query, fix) {
  let changed = 0
  for (const row of await all(query)) {
    const before = row[column]
    const after = fix(before, row)
    if (isDeepStrictEqual(before, after)) continue
    changed += 1
    console.log(`${table}  ${row[key]}`)
    if (!process.argv.includes('--write')) continue
    const { error } = await db.from(table).update({ [column]: after }).eq(key, row[key])
    if (error) throw error
  }
  console.log(`${table}: ${changed} ${process.argv.includes('--write') ? 'repaired' : 'to repair'}`)
}

await repair('pulso_briefs', 'id', 'data', () => db.from('pulso_briefs').select('id, data').eq('mode', 'live').order('id'), brief)
await repair('pulso_reports', 'slug', 'data', () => db.from('pulso_reports').select('slug, data').eq('mode', 'live').order('slug'), report)
await repair('pulso_research', 'id', 'result',
  () => db.from('pulso_research').select('id, lang, result').eq('mode', 'live').eq('featured', true).eq('state', 'ready').order('id'),
  (result, { id, lang }) => applyCuts(id, checkResearch(result, lang)))
