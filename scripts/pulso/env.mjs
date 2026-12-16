/** Settings for the Pulso scripts: the local ones, unless HOSTED=1 names another site on purpose. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { createClient } from '@supabase/supabase-js'

export const env = process.env.HOSTED
  ? process.env
  : Object.fromEntries(
      readFileSync(new URL('../../.env.development.local', import.meta.url), 'utf8')
        .split('\n')
        .filter((line) => /^\w+=/.test(line))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]),
    )
if (!process.env.HOSTED) assert.match(env.SUPABASE_URL, /^http:\/\/(127\.0\.0\.1|localhost):/, 'a hosted database needs HOSTED=1')
assert.ok(env.SUPABASE_SECRET_KEY, 'SUPABASE_SECRET_KEY is missing')

export const SITE = process.env.SITE ?? 'http://localhost:3030'
export const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })

/** Every row of a query: the database returns at most 1000 at a time. */
export async function all(query) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}
