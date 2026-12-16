'use client'

import { useEffect } from 'react'

import { start } from '@/lib/store'

/** Opens the account, if there is one, once per visit. */
export function AccountStart() {
  useEffect(start, [])
  return null
}
