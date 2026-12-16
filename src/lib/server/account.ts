import 'server-only'

import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies, headers } from 'next/headers'
import { NextResponse } from 'next/server'

import type { AccountUser } from '@/lib/store'

/**
 * Sign-in and records go through this site's own routes. The browser never
 * holds a database key, and the session cookie can't be read by page scripts.
 * The database checks ownership again on every row.
 */

export const accountsAvailable = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY)

export async function database(): Promise<SupabaseClient> {
  const store = await cookies()
  const secure = (await headers()).get('x-forwarded-proto') === 'https'
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookieOptions: { name: 'pesoshield-session', httpOnly: true, sameSite: 'lax', secure, path: '/' },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => all.forEach(({ name, value, options }) => store.set(name, value, options)),
    },
  })
}

/** The signed-in person, confirmed with the accounts server. Throws when it can't be reached. */
export async function currentUser(db: SupabaseClient): Promise<AccountUser | null> {
  const { data, error } = await db.auth.getUser()
  if (data.user) {
    const name = data.user.user_metadata?.name
    return { id: data.user.id, email: data.user.email ?? '', name: typeof name === 'string' ? name : '' }
  }
  if (error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500)) throw error
  return null
}

export function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

/** Reads a JSON request sent by this site. Null for anything else, including other sites' forms. */
export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== request.headers.get('host')) return null
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null
  try {
    const body = await request.json()
    return typeof body === 'object' && body !== null && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

/** Error codes only: messages from the database could repeat what someone saved. */
export function logFailure(where: string, error: unknown) {
  const code = (error as { code?: string; name?: string } | null)?.code ?? (error as Error)?.name
  console.error(`[${where}] ${code ?? 'unknown error'}`)
}
