import { COUNTRIES, QUESTION_MAX, type Country, type Depth } from '@/lib/pulso/contract'

/**
 * What has to survive a visit to the sign-in page: the typed question and the
 * way back. Kept in this tab only, and forgotten after half an hour.
 */
const DRAFT_KEY = 'pulso-draft'
const RETURN_KEY = 'pulso-return'
const KEEP_MS = 30 * 60_000

export interface Draft {
  question: string
  depth: Depth
  country: Country | null
}

function save(key: string, value: object) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...value, at: Date.now() }))
  } catch {}
}

function read(key: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    return value && typeof value.at === 'number' && Date.now() - value.at < KEEP_MS ? value : null
  } catch {
    return null
  }
}

function forget(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {}
}

export const saveDraft = (draft: Draft) => save(DRAFT_KEY, draft)

export const forgetDraft = () => forget(DRAFT_KEY)

/** Reading keeps it: a reload right after signing in must not lose the question. */
export function readDraft(): Draft | null {
  const value = read(DRAFT_KEY)
  if (typeof value?.question !== 'string') return null
  return {
    question: value.question.slice(0, QUESTION_MAX),
    depth: value.depth === 'deep' ? 'deep' : 'standard',
    country: COUNTRIES.find((code) => code === value.country) ?? null,
  }
}

export const comeBackTo = (path: string) => save(RETURN_KEY, { path })
export const forgetReturn = () => forget(RETURN_KEY)

export function wayBack(): string | null {
  const path = read(RETURN_KEY)?.path
  return typeof path === 'string' && /^\/pulso(\/|$)/.test(path) ? path : null
}

let asked = false
/** Lets the answer take the focus when it opens because of a question just asked. */
export const markAsked = () => {
  asked = true
}
export const wasAsked = () => asked
export const forgetAsked = () => {
  asked = false
}
