'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { startTransition, useOptimistic, type ReactNode } from 'react'

import { blend } from '@/components/PageTransitions'
import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'

export interface FilterGroup {
  /** The name in the address: "pais". */
  key: string
  label: string
  /** What no choice means, in full: "Todos los países". */
  all: string
  value: string | null
  options: { value: string; label: string }[]
}

/** One line of choices kept in the address, so any view can be shared. Without JavaScript it is an ordinary form. */
export function Filters({ path, groups, count, note }: { path: string; groups: FilterGroup[]; count: string; note?: ReactNode }) {
  const { t } = useLocale()
  const router = useRouter()
  // The choice shows at once, while the new list is on its way.
  const [values, choose] = useOptimistic(
    Object.fromEntries(groups.map((group) => [group.key, group.value])),
    (now: Record<string, string | null>, next: Record<string, string | null>) => ({ ...now, ...next }),
  )
  const chosen = Object.values(values).some(Boolean)

  function change(key: string, value: string | null) {
    const query = new URLSearchParams()
    for (const group of groups) {
      const next = group.key === key ? value : values[group.key]
      if (next) query.set(group.key, next)
    }
    blend(() =>
      startTransition(() => {
        choose({ [key]: value })
        router.push(query.size ? `${path}?${query}` : path, { scroll: false })
      }),
    )
  }

  return (
    <form action={path} aria-label={t('Filtros', 'Filters')} className="wrap print:hidden">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-ink py-2.5 text-[0.9375rem]">
        <div className={cn('flex gap-2 sm:w-auto sm:gap-3', groups.length > 1 && 'w-full')}>
          {groups.map((group) => (
            <select
              key={group.key}
              name={group.key}
              aria-label={group.label}
              value={values[group.key] ?? ''}
              onChange={(event) => change(group.key, event.target.value || null)}
              className={cn(
                'select h-11 min-w-0 flex-auto text-ellipsis rounded-control border bg-[position:right_0.5rem_center] pl-2.5 pr-7 text-ink hover:border-ink sm:min-w-44',
                values[group.key] ? 'border-ink font-medium shadow-[inset_0_-3px_var(--color-taxi)]' : 'border-field',
              )}
            >
              <option value="">{group.all}</option>
              {group.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ))}
        </div>
        <noscript>
          <button className="min-h-11 underline">{t('Filtrar', 'Filter')}</button>
        </noscript>
        {chosen ? (
          <Link href={path} scroll={false} className="link appear order-last inline-flex min-h-11 items-center sm:order-none">
            {groups.length > 1 ? t('Quitar filtros', 'Clear filters') : t('Quitar filtro', 'Clear filter')}
          </Link>
        ) : null}
        <p className="mr-auto flex min-h-11 flex-wrap items-center gap-x-3 text-sm text-muted sm:ml-auto sm:mr-0">
          <span role="status" className="text-ink tabular-nums">{count}</span>
          {note}
        </p>
      </div>
    </form>
  )
}
