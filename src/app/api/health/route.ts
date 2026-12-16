import { accountsAvailable, database, logFailure, reply } from '@/lib/server/account'

/**
 * Asks the database one question, once a day (see vercel.json). The free plan
 * pauses a database nobody has used for a week, which would lock people out.
 */
export async function GET() {
  if (!accountsAvailable()) return reply({ ok: false }, 503)
  const { error } = await (await database()).from('movements').select('id').limit(1)
  // 42501: awake, and still refusing anyone who isn't signed in.
  if (!error || error.code === '42501') return reply({ ok: true })
  logFailure('health', error)
  return reply({ ok: false }, 503)
}
