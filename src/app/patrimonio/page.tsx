import type { Metadata } from 'next'

import { PropertyPage } from '@/components/property/PropertyPage'

export const metadata: Metadata = {
  title: 'Patrimonio',
  description: 'Anotá cuánto vale tu casa y seguí cómo cambia con el tiempo.',
}

export default function Patrimonio() {
  return <PropertyPage />
}
