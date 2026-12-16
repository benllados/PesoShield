import type { Me } from '@/lib/pulso/contract'
import { pulsoAvailable, pulsoDb, toSummary, visibleMode } from '@/lib/pulso/server/db'
import { history } from '@/lib/pulso/server/research'
import { signedInId } from '@/lib/pulso/server/session'
import { allowance, standing } from '@/lib/pulso/server/spend'
import { logFailure, reply } from '@/lib/server/account'

/** Whether searches are running, and what this person has left and has asked. Works signed out. */
export async function GET() {
  const mode = visibleMode()
  try {
    const userId = await signedInId()
    if (!pulsoAvailable()) {
      return reply({ service: 'off', mode, signedIn: userId !== null, allowance: null, history: [] } satisfies Me)
    }
    const db = pulsoDb()
    const { state, tier } = await standing(db)
    const [left, asked] = userId ? await Promise.all([allowance(db, userId, tier), history(userId)]) : [null, []]
    return reply({ service: state, mode, signedIn: userId !== null, allowance: left, history: asked.map(toSummary) } satisfies Me)
  } catch (error) {
    logFailure('pulso-me', error)
    return reply({ error: 'unavailable' }, 503)
  }
}
