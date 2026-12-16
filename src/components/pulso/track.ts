import type { PulsoEvent } from '@/lib/pulso/contract'

/** Counts use. `detail` is a path, a domain or a kind of search, never what someone typed. */
export function track(name: PulsoEvent, detail?: string) {
  try {
    const body = new Blob([JSON.stringify(detail ? { name, detail } : { name })], { type: 'application/json' })
    navigator.sendBeacon('/api/pulso/event', body)
  } catch {
    // Counting must never get in the way of reading.
  }
}
