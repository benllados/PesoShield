'use client'

import { useLocale } from '@/lib/locale'

/** Opens the search from any Pulso page. */
export function SearchButton({ className }: { className?: string }) {
  const { t } = useLocale()
  return (
    <button type="button" className={className}>
      {t('Buscar', 'Search')}
    </button>
  )
}
