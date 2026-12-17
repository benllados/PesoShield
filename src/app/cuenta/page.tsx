import type { Metadata } from 'next'

import { AccountPage } from '@/components/account/AccountPage'

export const metadata: Metadata = {
  title: 'Tu cuenta',
  description: 'Guardá tus datos en una cuenta y abrilos desde cualquier equipo.',
}

export default function Cuenta() {
  return <AccountPage />
}
