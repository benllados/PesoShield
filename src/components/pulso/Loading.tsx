'use client'

import { useLocale } from '@/lib/locale'

export function Loading() {
  const { t } = useLocale()
  return (
    <p role="status" className="wrap min-h-[70vh] pt-14 text-base text-muted">
      {t('Cargando…', 'Loading…')}
    </p>
  )
}
