import { parseChanges, readRecords, RECORD_TABLES, toRow, type ListName } from '@/lib/server/tables'
import { parsePlan } from '@/lib/records'
import { accountsAvailable, currentUser, database, logFailure, readBody, reply } from '@/lib/server/account'

const MAX_CHANGES = 2000
const LISTS = ['movements', 'bills', 'properties'] as const satisfies ListName[]

export async function GET() {
  if (!accountsAvailable()) return reply({ available: false, user: null })
  try {
    const db = await database()
    const user = await currentUser(db)
    if (!user) return reply({ available: true, user: null })
    return reply({ available: true, user, ...(await readRecords(db)) })
  } catch (error) {
    logFailure('read-records', error)
    return reply({ error: 'unavailable' }, 503)
  }
}

/** Saves a batch of changes. Safe to repeat: every write replaces by id. */
export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body) return reply({ error: 'invalid' }, 400)
  const changes = LISTS.map((name) => ({ name, ...parseChanges(name, body[name]) }))
  const plans = (Array.isArray(body.plans) ? body.plans : []).map(parsePlan)
  if (changes.some((change) => change.invalid) || !plans.every((plan) => plan !== null)) {
    return reply({ error: 'invalid' }, 400)
  }
  const total = changes.reduce((sum, change) => sum + change.save.length + change.remove.length, plans.length)
  if (total > MAX_CHANGES) return reply({ error: 'invalid' }, 413)
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)

  try {
    const db = await database()
    const user = await currentUser(db)
    // The page says whose changes these are. Another tab may have signed in as someone else.
    if (!user || user.id !== body.userId) return reply({ error: 'signed-out' }, 401)

    for (const { name, save, remove } of changes) {
      if (save.length > 0) {
        const { error } = await db.from(name).upsert(save.map((item) => toRow(name, item)), { onConflict: 'user_id,id' })
        if (error) throw error
      }
      for (let at = 0; at < remove.length; at += 100) {
        const { error } = await db.from(name).delete().in('id', remove.slice(at, at + 100))
        if (error) throw error
      }
    }
    if (plans.length > 0) {
      const { error } = await db.from('budget_plans').upsert(plans, { onConflict: 'user_id,month,category' })
      if (error) throw error
    }
    return reply({ ok: true })
  } catch (error) {
    logFailure('save-records', error)
    return reply({ error: 'unavailable' }, 503)
  }
}

/** Deletes every record and keeps the account. */
export async function DELETE(request: Request) {
  const body = await readBody(request)
  if (!body) return reply({ error: 'invalid' }, 400)
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)
  try {
    const db = await database()
    const user = await currentUser(db)
    if (!user || user.id !== body.userId) return reply({ error: 'signed-out' }, 401)
    for (const table of RECORD_TABLES) {
      const { error } = await db.from(table).delete().eq('user_id', user.id)
      if (error) throw error
    }
    return reply({ ok: true })
  } catch (error) {
    logFailure('delete-records', error)
    return reply({ error: 'unavailable' }, 503)
  }
}
