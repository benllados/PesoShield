import { revalidateTag } from 'next/cache'

import { pulsoAvailable } from '@/lib/pulso/server/db'
import { CACHE_TAG } from '@/lib/pulso/server/read'
import { refresh } from '@/lib/pulso/server/refresh'
import { hasSecret } from '@/lib/pulso/server/visitor'
import { logFailure, reply } from '@/lib/server/account'

export const maxDuration = 300

/**
 * Updates what everyone reads (see vercel.json). By hand, ?topic=<id> runs one
 * update now, ?report=1 the weekly report and ?examples=1 the example questions.
 */
export async function GET(request: Request) {
  if (!hasSecret(request.headers.get('authorization'), process.env.CRON_SECRET)) return reply({ error: 'signed-out' }, 401)
  if (!pulsoAvailable()) return reply({ error: 'unavailable' }, 503)
  const params = new URL(request.url).searchParams
  try {
    const outcome = await refresh({
      topic: params.get('topic') ?? undefined,
      report: params.get('report') === '1',
      examples: params.get('examples') === '1',
    })
    if (!outcome) return reply({ error: 'not-found' }, 404)
    revalidateTag(CACHE_TAG)
    return reply(outcome)
  } catch (error) {
    logFailure('pulso-refresh', error)
    return reply({ error: 'unavailable' }, 503)
  }
}
