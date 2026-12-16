import { accountsAvailable, database, readBody, reply } from '@/lib/server/account'

export async function POST(request: Request) {
  if (!(await readBody(request))) return reply({ error: 'invalid' }, 400)
  // This device only. The cookie is removed even if the accounts server is away.
  if (accountsAvailable()) await (await database()).auth.signOut({ scope: 'local' })
  return reply({ ok: true })
}
