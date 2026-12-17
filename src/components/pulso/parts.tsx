'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import { BackgroundVideo } from '@/components/BackgroundVideo'
import type { Footage } from '@/components/PageHead'
import { Button, cn } from '@/components/ui'
import { CATEGORY_NAMES } from '@/data/pulso/catalog'
import { useLocale, usePageTitle } from '@/lib/locale'
import type { Brief, Mode, Source } from '@/lib/pulso/contract'

import { track } from './track'
import { STATUS_NAMES, TIER_NAMES, countryName, realDay } from './words'

/** Wraps every Pulso page: tab title, a visit count and the warning for example data. */
export function PulsoPage({ title, example = false, children }: { title?: [es: string, en: string]; example?: boolean; children: ReactNode }) {
  const { t } = useLocale()
  const pathname = usePathname()
  usePageTitle(title ? `${title[0]} | Pulso` : 'Pulso: noticias fintech', title ? `${title[1]} | Pulso` : 'Pulso: fintech news')

  useEffect(() => {
    // Research ids stay out of the count.
    track('view', pathname.replace(/^(\/pulso\/consulta)\/.+/, '$1'))
  }, [pathname])

  return (
    <div className="pulso">
      {/* Without JavaScript nothing can be unfolded, so everything starts open. */}
      <noscript>
        <style>{'.pulso .fold{grid-template-rows:1fr;visibility:visible;opacity:1}.pulso .line-clamp-2{-webkit-line-clamp:none}.pulso [data-late]{display:block}'}</style>
      </noscript>
      {example ? (
        <p role="note" className="bg-taxi py-2.5 text-ink">
          <span className="wrap block">
            <strong className="font-medium">{t('Datos de ejemplo.', 'Example data.')}</strong>{' '}
            {t('Sirven para probar la página. No los uses como información real.', 'It’s here to test the page. Don’t treat it as real information.')}
          </span>
        </p>
      ) : null}
      {children}
    </div>
  )
}

export const isExample = (...items: ({ mode: Mode } | null | undefined)[]) => items.some((item) => item?.mode === 'fixture')

export function ExampleTag({ mode }: { mode: Mode }) {
  const { t } = useLocale()
  return mode === 'fixture' ? (
    <span className="mr-2 bg-taxi px-1.5 text-sm font-medium text-ink">{t('Ejemplo', 'Example')}</span>
  ) : null
}

/** Title block of a section page, over footage like the rest of Alcanza. Shorter, so the content starts on the first screen. */
export function PageTop({ title, footage, children }: { title: ReactNode; footage?: Footage; children?: ReactNode }) {
  const words = (
    <>
      <h1 className="text-[clamp(2.25rem,5vw,4.5rem)] leading-none tracking-[-0.035em]">{title}</h1>
      {children ? <div className={cn('mt-3 max-w-[38rem] md:text-lg', footage ? 'text-white/90' : 'text-muted')}>{children}</div> : null}
    </>
  )
  if (!footage) return <div className="wrap pb-8 pt-8 md:pb-10 md:pt-14">{words}</div>
  return (
    <header className="page-banner relative isolate flex min-h-48 flex-col justify-end text-white md:min-h-72 print:min-h-0 print:text-ink">
      <BackgroundVideo name={footage} className="-z-20 print:hidden" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(11_14_20/.5),rgb(11_14_20/.5)_30%,rgb(11_14_20/.82))] print:hidden" />
      <div className="wrap pb-6 pt-10 md:pb-9">{words}</div>
    </header>
  )
}

/** A section heading that sits on the page's one heavy rule. */
export function SectionHead({ title, id, href, more }: { title: string; id?: string; href?: string; more?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-t-2 border-ink pt-3">
      <h2 id={id} className="text-2xl leading-tight">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="link inline-flex min-h-11 items-center text-[0.9375rem] lg:min-h-0">
          {more}
        </Link>
      ) : null}
    </div>
  )
}

/** Only ordinary web addresses become links. Anything else is shown as text. */
export function webAddress(url: string): string | null {
  try {
    const { protocol, href } = new URL(url)
    return protocol === 'https:' || protocol === 'http:' ? href : null
  } catch {
    return null
  }
}

export function OutsideLink({ href, domain, className, children }: { href: string; domain?: string; className?: string; children: ReactNode }) {
  const { t } = useLocale()
  const address = webAddress(href)
  if (!address) return <span className={className}>{children}</span>
  return (
    <a
      href={address}
      target="_blank"
      rel="noreferrer nofollow"
      className={cn('link', className)}
      onClick={() => track('source', domain ?? new URL(address).hostname)}
    >
      {children}
      <span className="sr-only"> {t('(abre otra página)', '(opens another page)')}</span>
    </a>
  )
}

/** The original pages behind an item, named by who publishes them. */
export function Sources({ sources, className }: { sources: Source[]; className?: string }) {
  const { t, lang } = useLocale()
  // Two pages from one site need telling apart: "gov.br 1", "gov.br 2".
  const name = ({ domain }: Source, index: number) => {
    const same = sources.filter((source) => source.domain === domain).length > 1
    return same ? `${domain} ${sources.slice(0, index + 1).filter((source) => source.domain === domain).length}` : domain
  }
  return (
    <p className={cn('text-sm text-muted', className)}>
      {sources.length === 1 ? t('Fuente:', 'Source:') : t('Fuentes:', 'Sources:')}{' '}
      {sources.map((source, index) => (
        <span key={source.url}>
          {index ? '; ' : null}
          <OutsideLink href={source.url} domain={source.domain} className="inline-block py-1 wrap-anywhere text-ink max-lg:py-3">
            {name(source, index)}
          </OutsideLink>{' '}
          ({source.tier === 'other' ? t('otro sitio', 'other site') : TIER_NAMES[source.tier][lang].toLowerCase()})
        </span>
      ))}
    </p>
  )
}

export function Day({ value, className }: { value: string | null; className?: string }) {
  const { t, f } = useLocale()
  const day = realDay(value)
  return day ? (
    <time dateTime={day} className={cn('whitespace-nowrap tabular-nums', className)}>
      {f.date(day)}
    </time>
  ) : (
    <span className={className}>{t('Sin fecha', 'No date')}</span>
  )
}

/** "14 dic 2026, Argentina, Pagos", one quiet line under a headline. */
export function Facts({ brief, date = true, domain = false }: { brief: Brief; date?: boolean; domain?: boolean }) {
  const { lang } = useLocale()
  const words = [countryName(brief.country, lang), CATEGORY_NAMES[brief.category]?.[lang], domain ? brief.sources[0]?.domain : null].filter(Boolean)
  return (
    <p className="text-sm text-muted wrap-anywhere">
      <ExampleTag mode={brief.mode} />
      {date ? (
        <>
          <Day value={brief.date} />
          {words.length ? ', ' : null}
        </>
      ) : null}
      {words.join(', ')}
    </p>
  )
}

/** Always a word. The mark only makes rules already in force quicker to spot. */
export function StatusName({ status }: { status: Brief['status'] }) {
  const { lang } = useLocale()
  return (
    <span className="inline-flex items-baseline gap-2 whitespace-nowrap font-medium">
      <span aria-hidden="true" className={cn('size-2 border border-ink', status === 'in_force' ? 'bg-ink' : status === 'approved' ? 'bg-field' : 'bg-white')} />
      {STATUS_NAMES[status ?? 'unclear'][lang]}
    </span>
  )
}

/** "Vigente, desde el…" or "Aprobada, rige desde el…", only for rules with a start date. Never broken across lines. */
export function StartDate({ brief: { status, effective } }: { brief: Pick<Brief, 'status' | 'effective'> }) {
  const { t } = useLocale()
  return effective && (status === 'approved' || status === 'in_force') ? (
    <span className="whitespace-nowrap text-muted">
      {status === 'approved' ? t('Rige desde el', 'Applies from') : t('Desde el', 'Since')} <Day value={effective} />
    </span>
  ) : null
}

/** The status and, when it has one, the day the rule starts. */
export function Status({ brief }: { brief: Pick<Brief, 'status' | 'effective'> }) {
  return (
    <span className="inline-flex flex-wrap gap-x-3">
      <StatusName status={brief.status} />
      <StartDate brief={brief} />
    </span>
  )
}

/** Unfolds what it is given and folds it away when there is nothing, so a message never makes the page jump. */
export function Reveal({ children }: { children: ReactNode }) {
  const [kept, setKept] = useState(children)
  // What it said stays until it has finished closing.
  if (children && children !== kept) setKept(children)
  return (
    <div className="fold" data-open={Boolean(children)}>
      <div>{children ?? kept}</div>
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-y border-line py-8">
      <p className="text-xl leading-snug">{title}</p>
      {children ? <div className="mt-2 max-w-[40rem] text-muted">{children}</div> : null}
    </div>
  )
}

/** Copies an address, and shows it when the browser won't allow copying. */
export function CopyLink({ path, detail, className }: { path: string; detail: string; className?: string }) {
  const { t } = useLocale()
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')

  async function copy() {
    track('share', detail)
    try {
      await navigator.clipboard.writeText(location.origin + path)
      setState('copied')
    } catch {
      setState('manual')
    }
  }

  return (
    <div className={cn('flex flex-col gap-2 print:hidden', className)}>
      <Button tone="outline" onClick={copy}>
        {t('Copiar enlace', 'Copy link')}
      </Button>
      <p role="status" className="text-sm wrap-anywhere empty:hidden">
        {state === 'copied' ? t('Enlace copiado.', 'Link copied.') : state === 'manual' ? t('Copialo desde acá: ', 'Copy it from here: ') + location.origin + path : null}
      </p>
    </div>
  )
}

export function PrintButton() {
  const { t } = useLocale()
  return (
    <Button tone="outline" onClick={() => window.print()} className="print:hidden">
      {t('Imprimir', 'Print')}
    </Button>
  )
}
