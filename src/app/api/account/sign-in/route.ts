import { accountsAvailable, database, logFailure, readBody, reply } from '@/lib/server/account'

export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') {
    return reply({ error: 'invalid' }, 400)
  }
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)

  const db = await database()
  const { error } = await db.auth.signInWithPassword({ email: body.email.trim(), password: body.password })
  if (!error) return reply({ ok: true })
  if (error.code === 'invalid_credentials') return reply({ error: 'credentials' }, 401)
  if (error.code === 'email_not_confirmed') return reply({ error: 'unconfirmed' }, 403)
  if (error.status === 429) return reply({ error: 'wait' }, 429)
  logFailure('sign-in', error)
  return reply({ error: 'unavailable' }, 503)
}
