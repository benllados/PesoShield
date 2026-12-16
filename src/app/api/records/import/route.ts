import { parsePlan, sameMovement } from '@/lib/records'
import { accountsAvailable, currentUser, database, logFailure, readBody, reply } from '@/lib/server/account'
import { COLUMNS, fromRow, parseItems, toRow, type ListName } from '@/lib/server/tables'
import type { Transaction } from '@/lib/types'

const CHUNK = 100
const LISTS = ['movements', 'bills', 'properties'] as const satisfies ListName[]

const same = (name: ListName, a: { id: string }, b: { id: string }) =>
  name === 'movements' ? sameMovement(a as Transaction, b as Transaction) : JSON.stringify(a) === JSON.stringify(b)

/**
 * Copies a browser's records into the account. Only ever adds: anything the
 * account already has is left alone, so it can be retried safely. Reports what
 * was skipped, so the browser copy is not cleared while it holds something unique.
 */
export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body) return reply({ error: 'invalid' }, 400)
  const parsed = LISTS.map((name) => ({ name, items: parseItems(name, body[name]) }))
  const parsedPlans = (Array.isArray(body.plans) ? body.plans : []).map(parsePlan)
  const all = [...parsed.flatMap((list) => list.items as unknown[]), ...parsedPlans]
  if (all.length > 10_000) return reply({ error: 'invalid' }, 413)
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)
  const unreadable = all.filter((item) => item === null).length
  const plans = parsedPlans.filter((plan) => plan !== null)

  try {
    const db = await database()
    const user = await currentUser(db)
    if (!user || user.id !== body.userId) return reply({ error: 'signed-out' }, 401)

    let added = 0
    let different = 0
    for (const { name, items } of parsed) {
      const list = items.filter((item) => item !== null)
      for (let at = 0; at < list.length; at += CHUNK) {
        const chunk = list.slice(at, at + CHUNK)
        const inserted = await db
          .from(name)
          .upsert(chunk.map((item) => toRow(name, item)), { onConflict: 'user_id,id', ignoreDuplicates: true })
          .select('id')
        if (inserted.error) throw inserted.error
        added += inserted.data.length

        const saved = await db.from(name).select(COLUMNS[name]).in('id', chunk.map((item) => item.id))
        if (saved.error) throw saved.error
        const byId = new Map(saved.data.map((row) => fromRow(name, row)).map((item) => [item?.id, item]))
        for (const item of chunk) {
          const account = byId.get(item.id)
          if (!account || !same(name, account, item)) different += 1
        }
      }
    }

    if (plans.length > 0) {
      const inserted = await db
        .from('budget_plans')
        .upsert(plans, { onConflict: 'user_id,month,category', ignoreDuplicates: true })
        .select('month')
      if (inserted.error) throw inserted.error
      added += inserted.data.length

      const saved = await db.from('budget_plans').select('month,category,planned')
      if (saved.error) throw saved.error
      const planned = new Map(saved.data.map((row) => [`${row.month}|${row.category}`, row.planned]))
      different += plans.filter((plan) => planned.get(`${plan.month}|${plan.category}`) !== plan.planned).length
    }
    return reply({ ok: true, added, different, unreadable })
  } catch (error) {
    logFailure('import-records', error)
    return reply({ error: 'unavailable' }, 503)
  }
}
