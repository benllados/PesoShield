import { EVENTS } from '@/lib/pulso/contract'
import { pulsoAvailable, pulsoDb } from '@/lib/pulso/server/db'
import { safeBody } from '@/lib/pulso/server/session'
import { isBot, visitorHash } from '@/lib/pulso/server/visitor'
import { logFailure } from '@/lib/server/account'

const PER_DAY = 300

/** Counts one use of the site. Always 204: a page never waits for this or hears about it. */
export async function POST(request: Request) {
  try {
    await count(request)
  } catch (error) {
    logFailure('pulso-event', error)
  }
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
}

async function count(request: Request) {
  const body = await safeBody(request)
  const name = EVENTS.find((event) => event === body?.name)
  if (!name || isBot(request.headers) || !pulsoAvailable()) return
  // Anything but a plain path or slug is left out, so no question text can end up here.
  const detail = typeof body?.detail === 'string' && /^[a-z0-9\-/.]{1,80}$/.test(body.detail) ? body.detail : null
  const db = pulsoDb()
  const visitor = visitorHash(request.headers)
  const seen = await db.from('pulso_events').select('id', { count: 'exact', head: true })
    .eq('visitor', visitor).eq('day', new Date().toISOString().slice(0, 10))
  if (seen.error) throw seen.error
  if ((seen.count ?? 0) >= PER_DAY) return
  const signedIn = /(?:^|;\s*)pesoshield-session/.test(request.headers.get('cookie') ?? '')
  const { error } = await db.from('pulso_events').insert({ visitor, name, detail, signed_in: signedIn })
  if (error) throw error
}
