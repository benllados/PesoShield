import { parseRequest, refuse, startResearch } from '@/lib/pulso/server/research'
import { safeBody, signedInId } from '@/lib/pulso/server/session'
import { networkHash } from '@/lib/pulso/server/visitor'
import { logFailure, reply } from '@/lib/server/account'

/** Room for a deep search at its full timeout, and for storing the answer. */
export const maxDuration = 130

/** Answers one question from saved research, or searches for it. */
export async function POST(request: Request) {
  const body = await safeBody(request)
  const asked = body && parseRequest(body)
  if (!asked) return reply({ error: 'invalid' }, 400)
  try {
    const userId = await signedInId()
    const { status, body: answer } = userId
      ? await startResearch(userId, networkHash(request.headers), asked)
      : refuse('signed-out')
    return reply(answer, status)
  } catch (error) {
    logFailure('pulso-research', error)
    return reply({ error: 'unavailable' }, 503)
  }
}
