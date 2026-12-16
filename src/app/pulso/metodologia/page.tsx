import type { Metadata } from 'next'

import { MethodPage } from '@/components/pulso/MethodPage'

export const metadata: Metadata = {
  title: 'Cómo funciona | Pulso',
  description: 'De dónde sale la información de Pulso, qué escribe una máquina, los límites y qué pasa con tu pregunta.',
}

export default function MetodologiaPage() {
  return <MethodPage />
}
