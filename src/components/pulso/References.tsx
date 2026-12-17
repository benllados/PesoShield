'use client'

import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Source } from '@/lib/pulso/contract'

import { Day, OutsideLink } from './parts'
import { TIER_NAMES } from './words'

export const anchor = (number: number) => `fuente-${number}`

/** "[1] [3]", each one a jump to the numbered list. */
export function Cites({ numbers }: { numbers: number[] }) {
  const { t } = useLocale()
  return [...new Set(numbers)].map((number) => (
    <a key={number} href={`#${anchor(number)}`} aria-label={t(`Fuente ${number}`, `Source ${number}`)} className="ml-1 text-[0.8125em] tabular-nums text-muted underline decoration-1 underline-offset-3 hover:text-ink">
      [{number}]
    </a>
  ))
}

/** Text with its citations, which stay beside the last word instead of wrapping on their own. */
export function CitedText({ text, numbers }: { text: string; numbers: number[] }) {
  const at = text.lastIndexOf(' ') + 1
  const last = text.slice(at)
  if (!numbers.length) return text
  return (
    <>
      {text.slice(0, at)}
      {/* A very long word, such as an address, must still be able to break. */}
      <span className={last.length < 24 ? 'whitespace-nowrap' : undefined}>
        {last}
        <Cites numbers={numbers} />
      </span>
    </>
  )
}

export interface Numbered {
  number: number
  source: Source
}

export function SourceList({ items, marked }: { items: Numbered[]; marked?: number | null }) {
  const { lang } = useLocale()
  return (
    <ol className="[&>li]:border-b [&>li]:border-line">
      {items.map(({ number, source }) => (
        <li key={number} id={anchor(number)} tabIndex={-1} className={cn('grid scroll-mt-28 grid-cols-[2rem_1fr] py-3 shadow-none outline-none transition-colors duration-200 target:bg-taxi/25 focus:bg-taxi/25', number === marked && 'bg-taxi/25')}>
          <span className="pl-1 text-sm leading-6 tabular-nums text-muted">{number}</span>
          <div className="min-w-0">
            <OutsideLink href={source.url} domain={source.domain} className="inline-block text-[0.9375rem] leading-snug wrap-anywhere max-lg:-my-2 max-lg:py-3">
              {source.title || source.domain}
            </OutsideLink>
            <p className="mt-1 text-sm text-muted wrap-anywhere">
              {source.domain}, <Day value={source.published} className={source.published ? undefined : 'lowercase'} />, <span className="font-medium text-ink">{TIER_NAMES[source.tier][lang]}</span>
            </p>
            {/* On paper a link is only useful if its address can be read. */}
            <p className="hidden text-[8pt] wrap-anywhere print:block">{source.url}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Gives each page one number across a whole document, in the order it is first cited. */
export function numberSources() {
  const numbered = new Map<string, Numbered>()
  const cite = (sources: Source[]) =>
    sources.map((source) => {
      const known = numbered.get(source.url)
      if (known) return known.number
      const number = numbered.size + 1
      numbered.set(source.url, { number, source })
      return number
    })
  return { cite, list: () => [...numbered.values()] }
}
