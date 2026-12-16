import type { Metadata } from 'next'

import { NewPassword } from '@/components/account/NewPassword'

export const metadata: Metadata = { title: 'Contraseña nueva', robots: { index: false } }

export default function Clave() {
  return <NewPassword />
}
