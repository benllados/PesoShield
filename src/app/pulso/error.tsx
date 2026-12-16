'use client'

import { Unavailable } from '@/components/pulso/Unavailable'

export default function PulsoError({ reset }: { reset: () => void }) {
  return <Unavailable retry={reset} />
}
