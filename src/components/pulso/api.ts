import { useEffect, useState } from 'react'

import type { LibraryItem, Me, PulsoProblem, Research, ResearchReply, ResearchRequest } from '@/lib/pulso/contract'

import type { AskProblem } from './words'

/** Longer than the slowest deep search, so the server normally answers first. */
const GIVE_UP_MS = 125_000

export async function ask(request: ResearchRequest): Promise<{ research: Research } | { problem: AskProblem }> {
  try {
    const response = await fetch('/api/pulso/research', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(GIVE_UP_MS),
    })
    const reply = (await response.json()) as ResearchReply
    return 'error' in reply ? { problem: reply.error } : { research: reply.research }
  } catch {
    return { problem: 'lost' }
  }
}

export type Opened = { research: Research; mine: boolean } | { problem: PulsoProblem }

export async function openResearch(id: string): Promise<Opened> {
  try {
    const response = await fetch(address(id), { cache: 'no-store' })
    const reply = await response.json()
    return response.ok ? reply : { problem: reply.error ?? 'unavailable' }
  } catch {
    return { problem: 'unavailable' }
  }
}

export async function setShared(id: string, shared: boolean): Promise<boolean> {
  try {
    const response = await fetch(address(id), {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ shared }),
    })
    return response.ok
  } catch {
    return false
  }
}

export async function removeResearch(id: string): Promise<boolean> {
  try {
    return (await fetch(address(id), { method: 'DELETE' })).ok
  } catch {
    return false
  }
}

const address = (id: string) => `/api/pulso/research/${encodeURIComponent(id)}`

/** Who is asking and what they have left. `failed` still lets every page be read. */
export function useMe() {
  const [me, setMe] = useState<Me | 'loading' | 'failed'>('loading')
  useEffect(() => {
    let gone = false
    fetch('/api/pulso/me', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((value: Me) => gone || setMe(value))
      .catch(() => gone || setMe('failed'))
    return () => {
      gone = true
    }
  }, [])
  return [me, setMe] as const
}

let reading: Promise<LibraryItem[] | null> | null = null

/** What is already published, read once per visit. Null when it couldn't be, and the next call tries again. */
export function readLibrary(): Promise<LibraryItem[] | null> {
  reading ??= fetch('/api/pulso/library')
    .then((response) => (response.ok ? (response.json() as Promise<LibraryItem[]>) : null))
    .catch(() => null)
    .then((items) => {
      if (!items) reading = null
      return items
    })
  return reading
}
