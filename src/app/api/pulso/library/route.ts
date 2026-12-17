import { NextResponse } from 'next/server'

import { listLibrary } from '@/lib/pulso/server/library'

export const dynamic = 'force-dynamic'

/** What is already published, the same for everyone. Pages look through it in the browser. */
export async function GET() {
  const items = await listLibrary()
  return items
    ? NextResponse.json(items, { headers: { 'cache-control': 'public, s-maxage=900, stale-while-revalidate=86400' } })
    : NextResponse.json([], { status: 503, headers: { 'cache-control': 'no-store' } })
}
