import type { Metadata } from 'next'

import { PropertyPage } from '@/components/property/PropertyPage'

export const metadata: Metadata = {
  title: 'Patrimonio',
  description: 'Registrá el valor de tus propiedades y seguí su historial.',
}

export default function Patrimonio() {
  return <PropertyPage />
}
