import 'server-only'

import { accountsAvailable, currentUser, database, readBody } from '@/lib/server/account'

/** The signed-in person's id, or null. Throws when the accounts server can't be reached. */
export async function signedInId(): Promise<string | null> {
  if (!accountsAvailable()) return null
  return (await currentUser(await database()))?.id ?? null
}

/** readBody throws on an unreadable Origin, such as "null"; here that is one more refused request. */
export const safeBody = (request: Request) => readBody(request).catch(() => null)

/** For requests without a body: browsers always send Origin with these, so it must be this site's. */
export function fromThisSite(request: Request): boolean {
  try {
    return new URL(request.headers.get('origin') ?? '').host === request.headers.get('host')
  } catch {
    return false
  }
}
