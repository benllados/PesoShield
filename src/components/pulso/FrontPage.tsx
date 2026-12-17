'use client'

import Link from 'next/link'

import { BackgroundVideo } from '@/components/BackgroundVideo'
import { ButtonLink, cn } from '@/components/ui'
import { COMPANIES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import type { Brief, ReportSummary } from '@/lib/pulso/contract'

import { AskForm } from './AskForm'
import { Day, Empty, ExampleTag, PulsoPage, StartDate, StatusName, isExample } from './parts'
import { splitSentences } from './sentences'
import { countryName, weekWords } from './words'

export function FrontPage({
  stories,
  measures,
  report,
  points,
  companies,
  updatedAt,
}: {
  /** The lead first. */
  stories: Brief[]
  measures: Brief[]
  report: ReportSummary | null
  /** The report's own three main developments. */
  points: Brief[]
  /** The latest move of each company. */
  companies: Brief[]
  updatedAt: string | null
}) {
  const { t, lang, f } = useLocale()
  const [lead, ...others] = stories
  const address = report ? `/pulso/informes/${encodeURIComponent(report.slug)}` : ''

  return (
    <PulsoPage example={isExample(...stories, ...measures, ...companies, report)}>
      {/* Above what follows, because the search can open a list over it. */}
      <section aria-labelledby="preguntar" className="page-banner relative isolate z-10 flex flex-col justify-end text-white print:text-ink">
        <BackgroundVideo name="convertir" className="-z-20 print:hidden" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(11_14_20/.5),rgb(11_14_20/.5)_30%,rgb(11_14_20/.82))] print:hidden" />
        <div className="wrap pb-8 pt-14 md:pb-10 md:pt-28 print:p-0">
          <h1 id="preguntar" className="max-w-[60rem] text-pretty text-[clamp(2.375rem,6vw,5.25rem)] leading-[0.98] tracking-[-0.035em]">
            {t('Qué pasa con las fintech en América Latina', 'What’s new in Latin American fintech')}
          </h1>
          {/* As tall as what replaces it while it searches, so the page below stays put. */}
          <div className="mt-7 max-w-[56rem] md:mt-9 md:min-h-36 print:hidden">
            <AskForm tone="dark" />
          </div>
        </div>
      </section>

      <section aria-labelledby="novedades" className="wrap pb-10 pt-8 md:pt-10">
        <Top id="novedades" title={t('Lo más importante', 'Top stories')} href="/pulso/novedades" rest={t('las novedades', 'news')} />
        {lead ? (
          <div className="grid gap-x-14 border-t border-line lg:grid-cols-[7fr_5fr]">
            <article className="flex flex-col items-start py-5 lg:pb-4 lg:pt-6">
              <h3 className="text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.06]">
                <Link href={`/pulso/novedades#${lead.id}`} className="underline-offset-[0.12em] hover:underline hover:decoration-1">
                  {lead.headline[lang]}
                </Link>
              </h3>
              <p className="mt-4 line-clamp-4 max-w-[40rem] text-lg leading-relaxed">{lead.summary[lang]}</p>
              <Where brief={lead} className="mt-3" />
              {updatedAt ? (
                <p className="mt-auto pt-6 text-sm text-muted max-lg:hidden">
                  {t('Pulso se actualizó el', 'Pulso was updated')} <time dateTime={updatedAt}>{f.dateTime(updatedAt)}</time>
                </p>
              ) : null}
            </article>
            <ul className="max-lg:border-t max-lg:border-line [&>li+li]:border-t [&>li+li]:border-line">
              {others.map((brief) => (
                <li key={brief.id}>
                  <Link href={`/pulso/novedades#${brief.id}`} className="group block py-3.5 lg:py-4">
                    <h3 className="text-lg leading-snug tracking-normal underline-offset-4 group-hover:underline group-hover:decoration-1">{brief.headline[lang]}</h3>
                    <Where brief={brief} className="mt-1" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <Empty title={t('Todavía no hay novedades publicadas', 'No news published yet')}>
            {t('Se publican una vez por semana. Mientras tanto podés hacer una pregunta arriba.', 'It’s published once a week. Meanwhile, you can ask a question above.')}
          </Empty>
        )}
      </section>

      {measures.length ? (
        <section aria-labelledby="regulacion" className="settle wrap pb-12 md:pb-14">
          <Top id="regulacion" title={t('Regulación', 'Regulation')} href="/pulso/regulacion" rest={t('las medidas', 'measures')} />
          <ul className="rows">
            {measures.map((brief) => (
              <li key={brief.id}>
                <Link href={`/pulso/regulacion#${brief.id}`} className="group grid gap-x-8 gap-y-1 py-3 md:grid-cols-[11.5rem_1fr_8rem] md:items-baseline">
                  <span className="flex flex-wrap gap-x-3 text-sm md:flex-col">
                    <StatusName status={brief.status} />
                    <StartDate brief={brief} />
                  </span>
                  <h3 className="line-clamp-2 leading-snug tracking-normal underline-offset-4 group-hover:underline group-hover:decoration-1">{brief.headline[lang]}</h3>
                  <p className="text-sm text-muted md:text-right">
                    <ExampleTag mode={brief.mode} />
                    {countryName(brief.country, lang)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report ? (
        <section aria-labelledby="informe" className="relative isolate text-white print:text-ink">
          <BackgroundVideo name="mes" className="-z-20 print:hidden" />
          <div className="absolute inset-0 -z-10 bg-night/70 print:hidden" />
          <div className="wrap grid gap-x-14 gap-y-6 py-12 md:py-14 lg:grid-cols-[5fr_7fr]">
            <div>
              <h2 id="informe" className="title">
                {t('La semana en un informe', 'The week in one report')}
              </h2>
              <p className="mt-3">
                <ExampleTag mode={report.mode} />
                {weekWords(report.from, report.to, lang)}
              </p>
            </div>
            <div className="flex flex-col items-start gap-7">
              {points.length ? (
                <ul className="w-full border-y border-white/30 [&>li+li]:border-t [&>li+li]:border-white/30">
                  {points.map((brief) => (
                    <li key={brief.id}>
                      <Link href={`${address}#${brief.id}`} className="block py-3.5 text-lg leading-snug underline-offset-4 hover:underline hover:decoration-1">
                        {brief.headline[lang]}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="max-w-[44rem] text-xl leading-relaxed">{splitSentences(report.overview[lang])[0]}</p>
              )}
              <ButtonLink href={address} tone="yellow" className="print:hidden">
                {t('Leer el informe', 'Read the report')}
              </ButtonLink>
            </div>
          </div>
        </section>
      ) : null}

      {companies.length ? (
        <section aria-labelledby="empresas" className="settle wrap pb-12 pt-10 md:pb-14 md:pt-12">
          <Top id="empresas" title={t('Empresas con novedades', 'Companies with news')} href="/pulso/radar" rest={t('las empresas', 'companies')} />
          <ul className="rows">
            {companies.map((brief) => (
              <li key={brief.id}>
                <Link href={`/pulso/radar/${brief.company}`} className="group grid gap-x-8 gap-y-0.5 py-3 md:grid-cols-[10rem_1fr_13rem] md:items-baseline">
                  <h3 className="font-medium tracking-normal underline-offset-4 group-hover:underline group-hover:decoration-1">
                    {COMPANIES.find(({ slug }) => slug === brief.company)?.name}
                  </h3>
                  <p className="line-clamp-2 leading-snug">{brief.headline[lang]}</p>
                  <p className="text-sm text-muted md:text-right">
                    <ExampleTag mode={brief.mode} />
                    <Day value={brief.date} />
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PulsoPage>
  )
}

/** A section's name, and the way to all of it. */
function Top({ id, title, href, rest }: { id: string; title: string; href: string; rest: string }) {
  const { t } = useLocale()
  return (
    <div className="mb-2 flex items-baseline justify-between gap-x-6 md:mb-4">
      <h2 id={id} className="text-[clamp(1.75rem,3vw,2.5rem)] leading-tight">
        {title}
      </h2>
      <Link href={href} className="link inline-flex min-h-11 shrink-0 items-center">
        {t('Ver todas', 'See all')}
        <span className="sr-only">&nbsp;{rest}</span>
      </Link>
    </div>
  )
}

function Where({ brief, className }: { brief: Brief; className?: string }) {
  const { lang } = useLocale()
  const country = countryName(brief.country, lang)
  return (
    <p className={cn('text-sm text-muted', className)}>
      <ExampleTag mode={brief.mode} />
      {country ? `${country}, ` : null}
      <Day value={brief.date} />
    </p>
  )
}

export function ReportCounts({ counts }: { counts: ReportSummary['counts'] }) {
  const { t, f } = useLocale()
  return (
    <span className="tabular-nums">
      {t(
        `${f.number(counts.developments)} ${counts.developments === 1 ? 'novedad' : 'novedades'}, ${f.number(counts.sources)} ${counts.sources === 1 ? 'fuente' : 'fuentes'}`,
        `${f.number(counts.developments)} ${counts.developments === 1 ? 'development' : 'developments'}, ${f.number(counts.sources)} ${counts.sources === 1 ? 'source' : 'sources'}`,
      )}
    </span>
  )
}
