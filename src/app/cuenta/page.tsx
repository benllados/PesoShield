import type { Metadata } from 'next'

import { AccountPage } from '@/components/account/AccountPage'

export const metadata: Metadata = {
  title: 'Tu cuenta',
  description: 'Guardá tu mes en una cuenta y miralo desde cualquier equipo.',
}

export default function Cuenta() {
  return <AccountPage />
}
