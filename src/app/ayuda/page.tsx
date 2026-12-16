import type { Metadata } from 'next'

import { Help } from '@/components/Help'

export const metadata: Metadata = { title: 'Ayuda' }

export default function AyudaPage() {
  return <Help />
}
