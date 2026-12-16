import { accountsAvailable, database, logFailure, readBody, reply } from '@/lib/server/account'

export async function POST(request: Request) {
  const body = await readBody(request)
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 60) : ''
  if (!body || !name || typeof body.email !== 'string' || typeof body.password !== 'string') {
    return reply({ error: 'invalid' }, 400)
  }
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)

  const db = await database()
  const { data, error } = await db.auth.signUp({
    email: body.email.trim(),
    password: body.password,
    options: { data: { name } },
  })
  // With email confirmation on, there is no session until the link is opened.
  if (!error) return reply({ ok: true, confirm: !data.session })
  if (error.code === 'user_already_exists' || error.code === 'email_exists') return reply({ error: 'exists' }, 409)
  if (error.code === 'weak_password') return reply({ error: 'password' }, 400)
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return reply({ error: 'email' }, 400)
  if (error.status === 429) return reply({ error: 'wait' }, 429)
  logFailure('sign-up', error)
  return reply({ error: 'unavailable' }, 503)
}
