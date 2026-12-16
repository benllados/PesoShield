/**
 * Answers the catalog's example questions once, in both languages, through the
 * running site: npm run pulso:feature. Those already answered are skipped.
 * Unless the site runs in fixture mode, every missing one is a paid search.
 */
import { env, SITE } from './env.mjs'

const response = await fetch(`${SITE}/api/pulso/refresh?examples=1`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } })
const body = await response.json()
if (!response.ok) throw new Error(`${response.status} ${body.error}`)
console.log(`Service: ${body.service}`)
for (const step of body.steps) console.log(`${step.state.padEnd(8)}${step.name}${step.problem ? `  (${step.problem})` : ''}`)
if (body.steps.length === 0) console.log('Nothing to do.')
