import type { PlanEntry } from './records.ts'
import { sameMovement } from './records.ts'
import type { Property } from './property/contract.ts'
import type { Bill, CategoryKey, Transaction } from './types.ts'

/**
 * Where records live.
 *
 * Without an account they stay in this browser. With one, the server holds them
 * and this module keeps a copy in memory, so screens can read it directly, and
 * sends each change as it happens. Nothing from an account is left in the
 * browser afterwards, except changes still waiting to be sent in this tab.
 */

export interface AccountUser {
  id: string
  name: string
  email: string
}

export interface StoreState {
  /** error: there is an account, but it could not be opened. */
  status: 'loading' | 'guest' | 'account' | 'error'
  user: AccountUser | null
  /** False when this copy of the site has no accounts database. */
  available: boolean
  /** The last visit ended without signing out. */
  expired: boolean
  saving: 'saved' | 'saving' | 'failed' | 'signed-out'
}

export type PlansByMonth = Record<string, Partial<Record<CategoryKey, number>>>

/** Unsent changes. Null marks a deleted movement; plan keys are "2026-12|salud". */
export interface Pending {
  movements: Record<string, Transaction | null>
  plans: Record<string, number>
  bills: Record<string, Bill | null>
  properties: Record<string, Property | null>
}

export interface Records {
  movements: Transaction[]
  plans: PlansByMonth
  bills: Bill[]
  properties: Property[]
}

const nothing = (): Pending => ({ movements: {}, plans: {}, bills: {}, properties: {} })

// Saved data keeps the site's first name, PesoShield. Renaming these would lose it.

/** Remembers only that someone signed in here, so a failed load isn't mistaken for having no account. */
const SIGNED_IN_KEY = 'pesoshield-account'
const PENDING_KEY = 'pesoshield-pending'
const REFRESH_AFTER_MS = 20_000
const RETRY_MS = [3_000, 10_000, 30_000]

const START: StoreState = { status: 'loading', user: null, available: false, expired: false, saving: 'saved' }

let state = START
let records: Records | null = null
let pending = nothing()
let inFlight: Pending | null = null
let sending: Promise<boolean> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let failures = 0
/** Grows with every change here, so a slow reload can't undo something newer. */
let edits = 0
let loadedAt = 0
const listeners = new Set<() => void>()

const isEmpty = (p: Pending) => Object.values(p).every((changes) => Object.keys(changes).length === 0)

const merge = (older: Pending, newer: Pending): Pending => ({
  movements: { ...older.movements, ...newer.movements },
  plans: { ...older.plans, ...newer.plans },
  bills: { ...older.bills, ...newer.bills },
  properties: { ...older.properties, ...newer.properties },
})

/** What has to be sent to turn one list into another. Null marks what was removed. */
export function diffById<T extends { id: string }>(
  before: readonly T[],
  after: readonly T[],
  same: (a: T, b: T) => boolean = (a, b) => JSON.stringify(a) === JSON.stringify(b),
): Record<string, T | null> {
  const changes: Record<string, T | null> = {}
  const old = new Map(before.map((item) => [item.id, item]))
  for (const item of after) {
    const earlier = old.get(item.id)
    if (!earlier || !same(earlier, item)) changes[item.id] = item
    old.delete(item.id)
  }
  for (const id of old.keys()) changes[id] = null
  return changes
}

function applyById<T extends { id: string }>(base: readonly T[], changes: Record<string, T | null>): T[] {
  const result = base.filter((item) => changes[item.id] !== null).map((item) => changes[item.id] ?? item)
  const known = new Set(base.map((item) => item.id))
  for (const [id, item] of Object.entries(changes)) if (item && !known.has(id)) result.push(item)
  return result
}

export function applyPending(base: Records, changes: Pending): Records {
  const plans = structuredClone(base.plans)
  for (const [key, planned] of Object.entries(changes.plans)) {
    const [month, category] = key.split('|')
    plans[month] = { ...plans[month], [category]: planned }
  }
  return {
    movements: applyById(base.movements, changes.movements),
    plans,
    bills: applyById(base.bills, changes.bills),
    properties: applyById(base.properties, changes.properties),
  }
}

function set(change: Partial<StoreState>) {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}

function storage(kind: 'localStorage' | 'sessionStorage', key: string, value: string | null) {
  try {
    if (value === null) globalThis[kind].removeItem(key)
    else globalThis[kind].setItem(key, value)
  } catch {
    // Private windows can refuse storage. Saving to the account still works.
  }
}

/** Survives a reload while offline. Session storage: gone when the tab closes. */
function rememberPending() {
  const all = inFlight ? merge(inFlight, pending) : pending
  storage(
    'sessionStorage',
    PENDING_KEY,
    isEmpty(all) || !state.user ? null : JSON.stringify({ userId: state.user.id, ...all }),
  )
}

function recallPending(userId: string): Pending {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null')
    if (saved?.userId === userId) {
      return { ...nothing(), movements: saved.movements ?? {}, plans: saved.plans ?? {}, bills: saved.bills ?? {}, properties: saved.properties ?? {} }
    }
  } catch {}
  return nothing()
}

function queue(part: Partial<Pending>, delay: number) {
  const change = { ...nothing(), ...part }
  if (isEmpty(change)) return
  edits += 1
  pending = merge(pending, change)
  rememberPending()
  set({ saving: 'saving' })
  clearTimeout(timer)
  timer = setTimeout(() => void flush(), delay)
}

const split = <T>(changes: Record<string, T | null>) => ({
  save: Object.values(changes).filter(Boolean),
  remove: Object.keys(changes).filter((id) => changes[id] === null),
})

async function send(batch: Pending): Promise<boolean> {
  const body = JSON.stringify({
    userId: state.user?.id,
    movements: split(batch.movements),
    bills: split(batch.bills),
    properties: split(batch.properties),
    plans: Object.entries(batch.plans).map(([key, planned]): PlanEntry => {
      const [month, category] = key.split('|')
      return { month, category: category as CategoryKey, planned }
    }),
  })
  try {
    const response = await fetch('/api/records', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      // Lets a save finish after the page closes. Browsers cap these at 64 KB.
      keepalive: body.length < 60_000,
    })
    if (response.status === 401) set({ saving: 'signed-out' })
    return response.ok
  } catch {
    return false
  }
}

/** Sends everything waiting. Resolves to whether the account is now up to date. */
export async function flush(): Promise<boolean> {
  clearTimeout(timer)
  if (sending) return (await sending) ? flush() : false
  if (isEmpty(pending)) return true

  const batch = pending
  inFlight = batch
  pending = nothing()
  set({ saving: 'saving' })
  sending = send(batch)
  const ok = await sending
  sending = null
  inFlight = null

  if (!ok) {
    pending = merge(batch, pending)
    rememberPending()
    if (state.saving !== 'signed-out') {
      set({ saving: 'failed' })
      timer = setTimeout(() => void flush(), RETRY_MS[Math.min(failures, RETRY_MS.length - 1)])
      failures += 1
    }
    return false
  }
  failures = 0
  rememberPending()
  if (!isEmpty(pending)) return flush()
  set({ saving: 'saved' })
  return true
}

function wasSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN_KEY) === '1'
  } catch {
    return false
  }
}

/** Opens the account if there is a session, or this browser's own records if not. */
export async function load(): Promise<void> {
  const editsBefore = edits
  let data: ({ available: boolean; user: AccountUser | null } & Partial<Records>) | null = null
  try {
    const response = await fetch('/api/records', { cache: 'no-store' })
    if (response.ok) data = await response.json()
  } catch {}

  if (!data) {
    // Keep showing an account that is already open; it may just be a dropped connection.
    if (state.status === 'account') return
    const signedIn = wasSignedIn()
    set({ status: signedIn ? 'error' : 'guest', available: signedIn })
    return
  }

  if (!data.user) {
    if (state.status === 'account' && !isEmpty(pending)) return set({ saving: 'signed-out' })
    records = null
    set({ ...START, status: 'guest', available: data.available, expired: data.available && wasSignedIn() })
    return
  }

  if (state.user?.id === data.user.id && state.status === 'account' && edits !== editsBefore) return
  if (state.user?.id !== data.user.id) {
    pending = recallPending(data.user.id)
    rememberPendingFor(data.user.id)
  }
  const waiting = inFlight ? merge(inFlight, pending) : pending
  records = applyPending(
    {
      movements: data.movements ?? [],
      plans: data.plans ?? {},
      bills: data.bills ?? [],
      properties: data.properties ?? [],
    },
    waiting,
  )
  loadedAt = Date.now()
  storage('localStorage', SIGNED_IN_KEY, '1')
  set({
    status: 'account',
    user: data.user,
    available: true,
    expired: false,
    saving: isEmpty(waiting) ? 'saved' : 'saving',
  })
  if (!isEmpty(pending)) void flush()
}

/** Drops unsent changes that belong to someone else who used this tab. */
function rememberPendingFor(userId: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null')
    if (saved && saved.userId !== userId) sessionStorage.removeItem(PENDING_KEY)
  } catch {}
}

/** Forgets the open account in this browser. Called after the server has closed the session. */
export function forgetAccount() {
  clearTimeout(timer)
  records = null
  pending = nothing()
  failures = 0
  storage('sessionStorage', PENDING_KEY, null)
  storage('localStorage', SIGNED_IN_KEY, null)
  set({ ...START, status: 'guest', available: true })
}

/** Starts the store and keeps it current. Returns the clean-up. */
export function start(): () => void {
  void load()
  const onVisible = () => {
    if (document.visibilityState === 'hidden') void flush()
    else if (state.status === 'account' && Date.now() - loadedAt > REFRESH_AFTER_MS) void load()
  }
  const onOnline = () => void (state.status === 'error' ? load() : flush())
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  return () => {
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('online', onOnline)
  }
}

export const getState = () => state
export const getServerState = () => START
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The open account's records, or null when this browser's own are in use. */
export const accountRecords = (): Readonly<Records> | null => records

export function replaceMovements(next: Transaction[]) {
  if (!records) return
  const changes = diffById(records.movements, next, sameMovement)
  records = { ...records, movements: next }
  queue({ movements: changes }, 0)
}

export function replacePlan(month: string, plan: Partial<Record<CategoryKey, number>>) {
  if (!records) return
  const before = records.plans[month] ?? {}
  const changes: Pending['plans'] = {}
  for (const [category, planned] of Object.entries(plan)) {
    if ((before[category as CategoryKey] ?? 0) !== planned) changes[`${month}|${category}`] = planned
  }
  records = { ...records, plans: { ...records.plans, [month]: plan } }
  // Plans save as they are typed, so wait for a pause.
  queue({ plans: changes }, 600)
}

/** Lists that are kept whole: in the account when there is one, in this browser when not. */
interface Lists {
  bills: Bill
  properties: Property
}

const BROWSER_KEYS = { bills: 'pesoshield-bills', properties: 'pesoshield-properties' } as const

export function getBrowserList<K extends keyof Lists>(kind: K): Lists[K][] {
  if (typeof window === 'undefined') return []
  try {
    const saved = JSON.parse(localStorage.getItem(BROWSER_KEYS[kind]) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export const clearBrowserList = (kind: keyof Lists) => storage('localStorage', BROWSER_KEYS[kind], null)

export function getList<K extends keyof Lists>(kind: K): Lists[K][] {
  return records ? ([...records[kind]] as Lists[K][]) : getBrowserList(kind)
}

export function saveList<K extends keyof Lists>(kind: K, next: Lists[K][]) {
  if (!records) {
    localStorage.setItem(BROWSER_KEYS[kind], JSON.stringify(next))
    // Browser records have no other way to tell the screen they changed.
    return set({})
  }
  const changes = diffById(records[kind] as Lists[K][], next)
  records = { ...records, [kind]: next }
  queue({ [kind]: changes }, 0)
}

/** Adds it, or replaces the one with the same id. */
export function saveItem<K extends keyof Lists>(kind: K, item: Lists[K]) {
  const list = getList(kind)
  const known = list.some((saved) => saved.id === item.id)
  saveList(kind, known ? list.map((saved) => (saved.id === item.id ? item : saved)) : [...list, item])
}

export function removeItem(kind: keyof Lists, id: string) {
  saveList(kind, getList(kind).filter((saved) => saved.id !== id) as Lists[typeof kind][])
}
