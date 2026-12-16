'use client'

import Link from 'next/link'

import { useLocale } from '@/lib/locale'
import type { ReportSummary } from '@/lib/pulso/contract'

import { ReportCounts } from './FrontPage'
import { Empty, ExampleTag, PageTop, PulsoPage, isExample } from './parts'
import { weekWords } from './words'

export function ReportsPage({ reports }: { reports: ReportSummary[] }) {
  const { t, lang } = useLocale()
  return (
    <PulsoPage title={['Informes semanales', 'Weekly reports']} example={isExample(...reports)}>
      <PageTop title={t('Informes semanales', 'Weekly reports')}>
        {t('Lo más importante de cada semana, con sus fuentes. Para leer, imprimir o compartir.', 'The main points of each week, with sources. To read, print or share.')}
      </PageTop>
      <div className="wrap pb-20">
        {reports.length ? (
          <ul className="border-t-2 border-ink">
            {reports.map((report) => (
              <li key={report.slug} className="grid gap-x-12 gap-y-2 border-b border-line py-6 lg:grid-cols-[4fr_8fr]">
                <div>
                  <h2 className="text-xl leading-snug">
                    <Link href={`/pulso/informes/${encodeURIComponent(report.slug)}`} className="link inline-block py-2 lg:py-1">
                      {weekWords(report.from, report.to, lang)}
                    </Link>
                  </h2>
                  <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted">
                    <ExampleTag mode={report.mode} />
                    <ReportCounts counts={report.counts} />
                  </p>
                </div>
                <p className="line-clamp-5 max-w-[44rem] leading-relaxed">{report.overview[lang]}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={t('El primer informe todavía no salió', 'The first report isn’t out yet')}>
            {t('Se publica uno por semana. Las novedades sueltas están en la portada.', 'One is published each week. Individual news items are on the front page.')}
          </Empty>
        )}
      </div>
    </PulsoPage>
  )
}
