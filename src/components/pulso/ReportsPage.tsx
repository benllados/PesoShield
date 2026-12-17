'use client'

import Link from 'next/link'

import { ButtonLink } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Brief, ReportSummary } from '@/lib/pulso/contract'

import { ReportCounts } from './FrontPage'
import { Empty, ExampleTag, PageTop, PulsoPage, SectionHead, isExample } from './parts'
import { weekWords } from './words'

/** `points` are the latest report's three main developments. */
export function ReportsPage({ reports: [latest, ...older], points }: { reports: ReportSummary[]; points: Brief[] }) {
  const { t, lang } = useLocale()
  const address = (report: ReportSummary) => `/pulso/informes/${encodeURIComponent(report.slug)}`
  return (
    <PulsoPage title={['Informes semanales', 'Weekly reports']} example={isExample(latest, ...older)}>
      <PageTop title={t('Informes semanales', 'Weekly reports')} footage="mes">
        {t('Lo más importante de cada semana, para leer, imprimir o compartir.', 'What mattered each week, to read, print or share.')}
      </PageTop>
      <div className="wrap pb-20 pt-7 lg:pt-10">
        {latest ? (
          <>
            <section aria-labelledby="ultimo" className="grid gap-x-16 gap-y-5 lg:grid-cols-[4fr_8fr]">
              <div>
                <h2 id="ultimo" className="text-[1.75rem] leading-tight">
                  {weekWords(latest.from, latest.to, lang)}
                </h2>
                <p className="mt-2 text-sm text-muted">
                  <ExampleTag mode={latest.mode} />
                  {t('Último informe', 'Latest report')}, <ReportCounts counts={latest.counts} />
                </p>
                <ButtonLink href={address(latest)} tone="yellow" className="mt-6 max-lg:hidden">
                  {t('Leer el informe', 'Read the report')}
                </ButtonLink>
              </div>
              {points.length ? (
                <ol className="border-t-2 border-ink [&>li]:border-b [&>li]:border-line">
                  {points.map((brief) => (
                    <li key={brief.id}>
                      <Link href={`${address(latest)}#${brief.id}`} className="block py-3.5 text-xl leading-snug tracking-[-0.01em] underline-offset-4 hover:underline hover:decoration-1 md:text-2xl">
                        {brief.headline[lang]}
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="line-clamp-5 max-w-[44rem] leading-relaxed">{latest.overview[lang]}</p>
              )}
              <ButtonLink href={address(latest)} tone="yellow" className="lg:hidden">
                {t('Leer el informe', 'Read the report')}
              </ButtonLink>
            </section>

            {older.length ? (
              <section aria-labelledby="anteriores" className="mt-14">
                <SectionHead id="anteriores" title={t('Semanas anteriores', 'Earlier weeks')} />
                <ul className="mt-1">
                  {older.map((report) => (
                    <li key={report.slug} className="grid items-baseline gap-x-16 border-b border-line py-2 lg:grid-cols-[4fr_8fr]">
                      <Link href={address(report)} className="link inline-flex min-h-11 items-center justify-self-start text-lg">
                        {weekWords(report.from, report.to, lang)}
                      </Link>
                      <p className="text-sm text-muted max-lg:pb-2">
                        <ExampleTag mode={report.mode} />
                        <ReportCounts counts={report.counts} />
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : (
          <Empty title={t('El primer informe todavía no salió', 'The first report isn’t out yet')}>
            {t('Se publica uno por semana. Las novedades sueltas están en la portada.', 'One is published each week. Individual news items are on the front page.')}
          </Empty>
        )}
      </div>
    </PulsoPage>
  )
}
