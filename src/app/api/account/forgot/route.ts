import { accountsAvailable, database, logFailure, readBody, reply } from '@/lib/server/account'

/** Answers the same whether or not the account exists, so it can't be used to find out who has one. */
export async function POST(request: Request) {
  const body = await readBody(request)
  const email = typeof body?.email === 'string' ? body.email.trim() : ''
  if (!/^\S+@\S+\.\S+$/.test(email)) return reply({ error: 'email' }, 400)
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)

  // The accounts server only accepts addresses on its own list, so a forged one is ignored.
  const origin = request.headers.get('origin') ?? new URL(request.url).origin
  const db = await database()
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/cuenta/clave` })
  // Only a real account can be told it asked too soon. Its email is already on the way.
  if (!error || error.code === 'over_email_send_rate_limit') return reply({ ok: true })
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return reply({ error: 'email' }, 400)
  if (error.status === 429) return reply({ error: 'wait' }, 429)
  logFailure('forgot', error)
  return reply({ error: 'unavailable' }, 503)
}
