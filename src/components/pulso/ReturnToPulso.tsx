'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useAccount } from '@/lib/account'

import { forgetReturn, wayBack } from './draft'

/**
 * Signing in always ends on Mi mes. Someone who left Pulso to sign in is taken
 * back there. Going anywhere else first means they changed their mind.
 */
export function ReturnToPulso() {
  const router = useRouter()
  const pathname = usePathname()
  const { status, user } = useAccount()

  useEffect(() => {
    if (pathname.startsWith('/cuenta') || status === 'loading') return
    const path = pathname === '/mi-mes' && user ? wayBack() : null
    forgetReturn()
    if (path) router.replace(path)
  }, [pathname, router, status, user])

  return null
}
