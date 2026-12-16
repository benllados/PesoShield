/**
 * Saves what the public pages show into the repository, so they survive
 * without a database: npm run pulso:snapshot
 * Real rows only, and only research the site itself features. What people
 * shared stays in the database.
 */
import { writeFileSync } from 'node:fs'

import { all, db } from './env.mjs'

const [briefs, reports, research] = await Promise.all([
  db.from('pulso_briefs').select('data, found_at').eq('mode', 'live').eq('hidden', false).order('date', { ascending: false, nullsFirst: false }).order('id').limit(200),
  db.from('pulso_reports').select('data').eq('mode', 'live').order('slug', { ascending: false }).limit(12),
  db.from('pulso_research').select('*').eq('mode', 'live').eq('featured', true).eq('state', 'ready').order('created_at', { ascending: false }).limit(40),
])
for (const { error } of [briefs, reports, research]) if (error) throw error
const topics = await all(() => db.from('pulso_topics').select('topic, refreshed_at').is('problem', null).order('topic'))
const updated = topics.filter(({ topic }) => !topic.includes(':')).map((row) => row.refreshed_at).sort().at(-1) ?? null

const snapshot = {
  briefs: briefs.data.map((row) => row.data),
  reports: reports.data.map((row) => row.data),
  research: research.data.map((row) => ({
    id: row.id, question: row.question, lang: row.lang, depth: row.depth, country: row.country, state: row.state,
    mode: row.mode, createdAt: row.created_at, shared: false, result: row.result,
  })),
  updatedAt: updated,
}
if (snapshot.briefs.length === 0) {
  console.log('No real briefs stored yet: the saved copy was left as it is.')
} else {
  writeFileSync(new URL('../../src/data/pulso/snapshot.json', import.meta.url), `${JSON.stringify(snapshot)}\n`)
  console.log(`Saved ${snapshot.briefs.length} briefs, ${snapshot.reports.length} reports and ${snapshot.research.length} example answers.`)
}
