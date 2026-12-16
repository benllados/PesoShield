import { accountsAvailable, currentUser, database, logFailure, readBody, reply } from '@/lib/server/account'

/** Closes the account. Its records are deleted with it. */
export async function DELETE(request: Request) {
  const body = await readBody(request)
  if (!body) return reply({ error: 'invalid' }, 400)
  if (!accountsAvailable()) return reply({ error: 'unavailable' }, 503)
  try {
    const db = await database()
    const user = await currentUser(db)
    if (!user || user.id !== body.userId) return reply({ error: 'signed-out' }, 401)
    const { error } = await db.rpc('delete_own_account')
    if (error) throw error
    await db.auth.signOut({ scope: 'local' })
    return reply({ ok: true })
  } catch (error) {
    logFailure('delete-account', error)
    return reply({ error: 'unavailable' }, 503)
  }
}
