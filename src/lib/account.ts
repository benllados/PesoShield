'use client'

import { useSyncExternalStore } from 'react'

import { flush, forgetAccount, getServerState, getState, load, subscribe } from './store'

/** Who is signed in and whether their changes are saved. Re-renders when records reload too. */
export const useAccount = () => useSyncExternalStore(subscribe, getState, getServerState)

export type AccountProblem =
  | 'credentials' | 'exists' | 'password' | 'email' | 'invalid' | 'wait' | 'unconfirmed' | 'signed-out' | 'expired' | 'unavailable'

async function call(method: 'POST' | 'DELETE', path: string, body: object) {
  try {
    const response = await fetch(path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json()
    return response.ok ? { data, problem: null } : { data: null, problem: (data.error ?? 'unavailable') as AccountProblem }
  } catch {
    return { data: null, problem: 'unavailable' as const }
  }
}

export async function signIn(email: string, password: string): Promise<AccountProblem | null> {
  const { problem } = await call('POST', '/api/account/sign-in', { email, password })
  if (problem) return problem
  await load()
  return getState().status === 'account' ? null : 'unavailable'
}

/** Resolves to "confirm" when the person has to open a link in their email first. */
export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<AccountProblem | 'confirm' | null> {
  const { data, problem } = await call('POST', '/api/account/sign-up', { name, email, password })
  if (problem) return problem
  if (data.confirm) return 'confirm'
  await load()
  return getState().status === 'account' ? null : 'unavailable'
}

/** Emails a link to choose a new password. Says nothing about whether the account exists. */
export async function forgotPassword(email: string): Promise<AccountProblem | null> {
  return (await call('POST', '/api/account/forgot', { email })).problem
}

/** Uses the emailed link's code once, and signs the person in. */
export async function resetPassword(token: string, password: string): Promise<AccountProblem | null> {
  const { problem } = await call('POST', '/api/account/reset', { token, password })
  if (problem) return problem
  await load()
  return getState().status === 'account' ? null : 'unavailable'
}

/** Sends anything unsaved first. Returns false, still signed in, if that fails. */
export async function signOut({ evenIfUnsaved = false } = {}): Promise<boolean> {
  if (!(await flush()) && !evenIfUnsaved) return false
  const { problem } = await call('POST', '/api/account/sign-out', {})
  if (problem) return false
  forgetAccount()
  return true
}

export async function deleteRecords(): Promise<AccountProblem | null> {
  await flush()
  const { problem } = await call('DELETE', '/api/records', { userId: getState().user?.id })
  if (!problem) await load()
  return problem
}

export async function deleteAccount(): Promise<AccountProblem | null> {
  const { problem } = await call('DELETE', '/api/account', { userId: getState().user?.id })
  if (!problem) forgetAccount()
  return problem
}

export interface MoveResult {
  added: number
  /** Entries the account already had with other values. The account's were kept. */
  different: number
  unreadable: number
}

export async function moveRecords(records: {
  movements: unknown[]
  plans: unknown[]
  bills: unknown[]
  properties: unknown[]
}): Promise<MoveResult | AccountProblem> {
  const { data, problem } = await call('POST', '/api/records/import', { userId: getState().user?.id, ...records })
  if (problem) return problem
  await load()
  return data as MoveResult
}
