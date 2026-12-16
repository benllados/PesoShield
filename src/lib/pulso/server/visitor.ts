/** Who is asking, reduced to hashes that change every day. No address is stored. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

type Headers = { get(name: string): string | null }

/** The address the host saw. The left end of x-forwarded-for can be made up, so it is never used. */
export function clientIp(headers: Headers): string {
  return headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()
    || headers.get('x-real-ip')?.trim()
    || headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    || 'unknown'
}

const day = (now: Date) => now.toISOString().slice(0, 10)

// The database key stands in when the secret is missing, so the limits per network never switch off.
const secret = () => process.env.PULSO_HASH_SECRET || process.env.SUPABASE_SECRET_KEY || ''

function daily(parts: string[], now: Date): string {
  return createHmac('sha256', secret()).update(JSON.stringify([day(now), ...parts])).digest('hex')
}

export const networkHash = (headers: Headers, now = new Date()) => daily(['network', clientIp(headers)], now)
export const visitorHash = (headers: Headers, now = new Date()) =>
  daily(['visitor', clientIp(headers), headers.get('user-agent') ?? ''], now)

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|axios|^node|undici|facebookexternalhit/i
export const isBot = (headers: Headers) => {
  const agent = headers.get('user-agent')
  return !agent || BOT.test(agent)
}

/** Compares in constant time, and refuses everything while no secret is set. */
export function hasSecret(header: string | null, expected: string | undefined): boolean {
  if (!expected || !header) return false
  const hash = (text: string) => createHash('sha256').update(text).digest()
  return timingSafeEqual(hash(header), hash(`Bearer ${expected}`))
}
