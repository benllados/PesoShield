'use client'

import Link from 'next/link'
import { Fragment, useId, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

import { Button, cn } from '@/components/ui'
import { CATEGORY_NAMES, COMPANIES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import type { Brief } from '@/lib/pulso/contract'

import { ExampleTag, Sources } from './parts'
import { Sign, Teaser, useLinkedItem } from './reading'
import { countryName } from './words'

const FIRST = 12

/** Which items are unfolded, and whether the list goes past its first batch. `toldIn` sends a repeated story's link to the one shown. */
export function useBriefList(briefs: Brief[], toldIn: Record<string, string> = {}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [all, setAll] = useState(briefs.length <= FIRST + 2)
  const list = useRef<HTMLDivElement>(null)
  const late = new Set(briefs.length <= FIRST + 2 ? [] : briefs.slice(FIRST).map((brief) => brief.id))

  useLinkedItem((asked) => {
    const id = toldIn[asked] ?? asked
    if (!briefs.some((brief) => brief.id === id)) return null
    if (late.has(id)) setAll(true)
    setOpen((before) => new Set(before).add(id))
    return id
  })

  return {
    list,
    /** Beyond the first batch. Always in the page, so it can be found without JavaScript. */
    isLate: (id: string) => late.has(id),
    all,
    rest: briefs.length - FIRST,
    row: (id: string) => ({
      open: open.has(id),
      late: late.has(id),
      hidden: late.has(id) && !all,
      onToggle: () =>
        setOpen((before) => {
          const after = new Set(before)
          if (!after.delete(id)) after.add(id)
          return after
        }),
    }),
    showAll() {
      flushSync(() => setAll(true))
      // The button is gone, so the reader is taken to the first new item.
      list.current?.querySelector<HTMLElement>('li[data-late]')?.focus({ preventScroll: true })
    },
  }
}

export function ShowRest({ count, onClick }: { count: number; onClick: () => void }) {
  const { t } = useLocale()
  return (
    <Button tone="outline" onClick={onClick} className="mt-6 max-sm:w-full">
      {t(`Ver ${count} más`, `Show ${count} more`)}
    </Button>
  )
}

/** A headline and two lines of summary. Opening it shows the rest, with every source. */
export function BriefRow({
  brief,
  open,
  late,
  hidden,
  onToggle,
  before,
  facts,
  children,
}: {
  brief: Brief
  open: boolean
  late: boolean
  hidden: boolean
  onToggle: () => void
  /** What comes first, like the status of a rule. */
  before?: ReactNode
  facts?: ReactNode
  children?: ReactNode
}) {
  const { t, lang } = useLocale()
  const id = useId()
  const company = COMPANIES.find((item) => item.slug === brief.company)
  const others = brief.sources.length - 1

  return (
    <li
      id={brief.id}
      tabIndex={-1}
      data-late={late || undefined}
      className={cn('scroll-mt-20 shadow-none outline-none print:block', hidden && 'hidden', late && !hidden && 'appear')}
    >
      <article className={cn('group relative grid gap-x-8 py-4 lg:py-5', before ? 'lg:grid-cols-[11rem_1fr_13rem]' : 'lg:grid-cols-[1fr_13rem]')}>
        {before ? <div className="mb-1.5 text-[0.9375rem] lg:mb-0 lg:pt-0.5">{before}</div> : null}
        <div className="min-w-0">
          <h3 className="text-xl leading-snug tracking-[-0.01em]">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={id}
              onClick={onToggle}
              className={cn(
                'flex w-full items-start justify-between gap-5 text-left underline-offset-4 group-hover:underline group-hover:decoration-1',
                // While closed the whole row opens it. Once open, its text can be selected.
                !open && 'after:absolute after:inset-0',
              )}
            >
              {brief.headline[lang]}
              <span className="mt-2 shrink-0 text-muted group-hover:text-ink print:hidden">
                <Sign open={open} />
              </span>
            </button>
          </h3>
          <div className="mt-1.5">
            <Teaser open={open}>{brief.summary[lang]}</Teaser>
          </div>
          <div id={id} className="fold print:visible! print:grid-rows-[1fr]! print:opacity-100!" data-open={open}>
            <div className="-mx-1 px-1">
              {children}
              <Sources sources={brief.sources} className="mt-3" />
              {company ? (
                <Link href={`/pulso/radar/${company.slug}`} className="link inline-flex min-h-11 items-center text-sm">
                  {t(`Más sobre ${company.name}`, `More about ${company.name}`)}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
        <p className="mt-2 text-sm text-muted wrap-anywhere lg:mt-1 [&>span]:mr-3 lg:[&>span]:block">
          <ExampleTag mode={brief.mode} />
          {facts ?? (
            <span>{[countryName(brief.country, lang) ?? t('Regional', 'Regional'), CATEGORY_NAMES[brief.category]?.[lang]].filter(Boolean).join(', ')}</span>
          )}
          <span>
            {/* Long addresses break at a dot, not in the middle of a word. */}
            {brief.sources[0]?.domain.split('.').map((part, index) => (
              <Fragment key={index}>
                {index ? <>.<wbr /></> : null}
                {part}
              </Fragment>
            ))}
            {others > 0 ? t(` y ${others} más`, ` and ${others} more`) : null}
          </span>
        </p>
      </article>
    </li>
  )
}
