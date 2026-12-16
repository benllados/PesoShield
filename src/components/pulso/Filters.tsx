'use client'

import Link from 'next/link'
import { useState } from 'react'

import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'

export interface FilterGroup {
  /** The name in the address: "pais". */
  key: string
  label: string
  /** What no choice means: "Todos". */
  all: string
  value: string | null
  options: { value: string; label: string }[]
}

/** Filters are links, so any view can be shared or bookmarked. Phones keep them folded. */
export function Filters({ path, groups }: { path: string; groups: FilterGroup[] }) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const chosen = groups.flatMap((group) => group.options.filter((option) => option.value === group.value).map((option) => option.label))

  function address(key: string, value: string | null) {
    const query = new URLSearchParams()
    for (const group of groups) {
      const next = group.key === key ? value : group.value
      if (next) query.set(group.key, next)
    }
    return query.size ? `${path}?${query}` : path
  }

  return (
    <div className="wrap">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="filtros"
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center justify-between gap-4 border-y border-ink text-left lg:hidden"
      >
        <span>
          {t('Filtrar', 'Filter')}
          {chosen.length ? `: ${chosen.join(', ')}` : ''}
        </span>
        <span aria-hidden="true" className="text-xl">{open ? '−' : '+'}</span>
      </button>
      <div id="filtros" className={cn('border-line lg:block lg:border-y lg:py-2', open ? 'border-b py-3' : 'hidden')}>
        {groups.map((group) => (
          <nav key={group.key} aria-label={`${t('Filtrar por', 'Filter by')} ${group.label.toLowerCase()}`} className="items-baseline py-1 lg:flex">
            <p aria-hidden="true" className="w-24 shrink-0 text-sm text-muted">
              {group.label}
            </p>
            <ul className="flex flex-wrap gap-x-5 text-[0.9375rem]">
              {[{ value: null, label: group.all }, ...group.options].map((option) => {
                const here = group.value === option.value
                return (
                  <li key={option.value ?? 'all'}>
                    <Link
                      href={address(group.key, option.value)}
                      scroll={false}
                      aria-current={here ? 'true' : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        'inline-flex min-h-11 items-center underline-offset-[0.35em] lg:min-h-8',
                        here ? 'font-medium underline decoration-taxi decoration-3' : 'hover:underline',
                      )}
                    >
                      {option.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        ))}
      </div>
    </div>
  )
}
