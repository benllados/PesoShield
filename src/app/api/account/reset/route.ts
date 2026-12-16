import { accountsAvailable, database, logFailure, readBody, reply } from '@/lib/server/account'

const MIN_PASSWORD = 8

/** Swaps the emailed code for a session and sets the new password, in one step. */
export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body || typeof body.token !== 'string' || typeof body.password !== 'string') {
    return reply({ error: 'invalid' }, 400)
  }
  // Checked first: the code works once, and a short password shouldn't use it up.
  if (body.password.length < MIN_PASSWORD) return reply({ error: 'password' }, 400)
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)

  const db = await database()
  const { error: refused } = await db.auth.verifyOtp({ type: 'recovery', token_hash: body.token })
  if (refused) {
    if (refused.status === 429) return reply({ error: 'wait' }, 429)
    if ((refused.status ?? 500) < 500) return reply({ error: 'expired' }, 403)
    logFailure('reset', refused)
    return reply({ error: 'unavailable' }, 503)
  }

  const { error } = await db.auth.updateUser({ password: body.password })
  // Choosing the old password again is fine: they know it now.
  if (error && error.code !== 'same_password') {
    await db.auth.signOut({ scope: 'local' })
    if (error.code === 'weak_password') return reply({ error: 'password' }, 400)
    logFailure('reset', error)
    return reply({ error: 'unavailable' }, 503)
  }
  // Whoever else was signed in with the old password no longer is.
  await db.auth.signOut({ scope: 'others' })
  return reply({ ok: true })
}
