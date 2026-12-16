import { pulsoAvailable } from '@/lib/pulso/server/db'
import { isId } from '@/lib/pulso/server/read'
import { forgetResearch, openResearch, shareResearch } from '@/lib/pulso/server/research'
import { fromThisSite, safeBody, signedInId } from '@/lib/pulso/server/session'
import { logFailure, reply } from '@/lib/server/account'

type Context = { params: Promise<{ id: string }> }

// The same answer whether it never existed or belongs to someone else.
const missing = () => reply({ error: 'not-found' }, 404)

async function guarded(context: Context, work: (id: string) => Promise<Response>) {
  const { id } = await context.params
  if (!isId(id)) return missing()
  if (!pulsoAvailable()) return reply({ error: 'unavailable' }, 503)
  try {
    return await work(id)
  } catch (error) {
    logFailure('pulso-research-item', error)
    return reply({ error: 'unavailable' }, 503)
  }
}

export async function GET(_request: Request, context: Context) {
  return guarded(context, async (id) => {
    const opened = await openResearch(id, await signedInId())
    return opened ? reply(opened) : missing()
  })
}

/** Opens or closes the link to a person's own research. */
export async function PATCH(request: Request, context: Context) {
  const body = await safeBody(request)
  if (typeof body?.shared !== 'boolean') return reply({ error: 'invalid' }, 400)
  const { shared } = body as { shared: boolean }
  return guarded(context, async (id) => {
    const userId = await signedInId()
    if (!userId) return reply({ error: 'signed-out' }, 401)
    return (await shareResearch(id, userId, shared)) ? reply({ ok: true, shared }) : missing()
  })
}

/** Takes research out of a person's own history. */
export async function DELETE(request: Request, context: Context) {
  if (!fromThisSite(request)) return reply({ error: 'invalid' }, 400)
  return guarded(context, async (id) => {
    const userId = await signedInId()
    if (!userId) return reply({ error: 'signed-out' }, 401)
    return (await forgetResearch(id, userId)) ? reply({ ok: true }) : missing()
  })
}
