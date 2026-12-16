'use client'

import { COMPANIES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import type { Brief, Report } from '@/lib/pulso/contract'
import { useEffect, type ReactNode } from 'react'

import { ReportCounts } from './FrontPage'
import { Cites, SourceList, numberSources } from './References'
import { CopyLink, Day, ExampleTag, PrintButton, PulsoPage, Status, isExample } from './parts'
import { track } from './track'
import { EVENT_NAMES, countryName, weekWords } from './words'

export function ReportPage({ report }: { report: Report }) {
  const { t, lang } = useLocale()
  const { cite, list } = numberSources()
  const path = `/pulso/informes/${encodeURIComponent(report.slug)}`

  useEffect(() => track('report', report.slug), [report.slug])

  // Read in this order, so the references come out numbered as they appear.
  const overview = cite(report.overviewSources)
  const sections = [
    { id: 'novedades', title: t('Lo principal', 'Main developments'), items: report.developments },
    { id: 'inversiones', title: t('Inversiones', 'Funding'), items: report.funding },
    { id: 'empresas', title: t('Empresas', 'Companies'), items: report.companies },
    { id: 'regulacion', title: t('Regulación', 'Regulation'), items: report.regulation },
  ]
    .filter((section) => section.items.length)
    .map((section) => ({ ...section, items: section.items.map((brief) => ({ brief, numbers: cite(brief.sources) })) }))
  const opportunities = report.opportunities.map((item) => ({ ...item, numbers: cite(item.sources) }))
  const references = list()

  const contents = [
    ...sections.map(({ id, title }) => ({ id, title })),
    ...(opportunities.length ? [{ id: 'oportunidades', title: t('Posibles oportunidades', 'Possible opportunities') }] : []),
    { id: 'fuentes', title: t('Fuentes', 'Sources') },
  ]

  return (
    <PulsoPage title={[`Semana del ${weekWords(report.from, report.to, 'es')}`, `Week of ${weekWords(report.from, report.to, 'en')}`]} example={isExample(report)}>
      <article className="wrap grid gap-x-12 gap-y-8 pb-20 pt-8 md:pt-14 lg:grid-cols-[3fr_9fr] print:block">
        <aside className="order-last lg:order-none print:hidden">
          <div className="flex flex-col gap-6 lg:sticky lg:top-24">
            <nav aria-label={t('En este informe', 'In this report')} className="hidden lg:block">
              <ul className="border-t border-line">
                {contents.map((item) => (
                  <li key={item.id} className="border-b border-line">
                    <a href={`#${item.id}`} className="block py-2.5 text-[0.9375rem] underline-offset-4 hover:underline">
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="flex flex-wrap gap-3">
              <CopyLink path={path} detail="report" />
              <PrintButton />
            </div>
          </div>
        </aside>

        <div className="max-w-[46rem]">
          <header>
            <h1 className="text-[clamp(2.125rem,4.6vw,3.75rem)] leading-[1.02] tracking-[-0.03em]">
              {t('La semana fintech', 'The week in fintech')}
            </h1>
            <p className="mt-3 text-xl">{weekWords(report.from, report.to, lang)}</p>
            <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted">
              <ExampleTag mode={report.mode} />
              <ReportCounts counts={report.counts} />
            </p>
          </header>
          <p className="mt-8 border-t-2 border-ink pt-5 text-lg leading-relaxed md:text-xl">
            {report.overview[lang]}
            <Cites numbers={overview} />
          </p>

          {sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.items.map(({ brief, numbers }) => (
                <Item key={brief.id} brief={brief} numbers={numbers} />
              ))}
            </Section>
          ))}

          {opportunities.length ? (
            <Section id="oportunidades" title={t('Posibles oportunidades', 'Possible opportunities')}>
              <p className="pb-1 pt-3 text-muted">
                {t('Esto es interpretación, no un hecho ni una recomendación de inversión.', 'This is interpretation, not fact or investment advice.')}
              </p>
              {opportunities.map((item) => (
                <div key={item.title.es} className="border-b border-line py-4 last:border-b-0">
                  <h3 className="text-xl leading-snug tracking-[-0.01em]">{item.title[lang]}</h3>
                  <p className="mt-2 leading-relaxed">
                    {item.detail[lang]}
                    <Cites numbers={item.numbers} />
                  </p>
                </div>
              ))}
            </Section>
          ) : null}

          <Section id="fuentes" title={t('Fuentes', 'Sources')}>
            <SourceList items={references} />
          </Section>
          <p className="mt-6 text-sm text-muted">
            {t(
              'Texto generado a partir de las fuentes citadas. Puede tener errores: revisá la fuente original antes de usarlo. No es asesoramiento financiero.',
              'Text generated from the sources cited. It can contain mistakes: check the original source before using it. This is not financial advice.',
            )}
          </p>
        </div>
      </article>
    </PulsoPage>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="scroll-mt-20 border-b border-ink pb-2 text-[1.75rem] leading-tight">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Item({ brief, numbers }: { brief: Brief; numbers: number[] }) {
  const { t, lang } = useLocale()
  const company = COMPANIES.find((item) => item.slug === brief.company)?.name
  const facts = [company, brief.event ? EVENT_NAMES[brief.event][lang] : null, countryName(brief.country, lang), brief.institution].filter(Boolean)
  return (
    <div className="border-b border-line py-4 last:border-b-0 print:break-inside-avoid">
      <h3 className="text-xl leading-snug tracking-[-0.01em]">{brief.headline[lang]}</h3>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm text-muted">
        <ExampleTag mode={brief.mode} />
        <span>
          <Day value={brief.date} />
          {facts.length ? `, ${facts.join(', ')}` : ''}
        </span>
        {brief.kind === 'regulation' ? (
          <span className="text-ink">
            <Status status={brief.status} />
          </span>
        ) : null}
      </p>
      <p className="mt-2 leading-relaxed">
        {brief.summary[lang]}
        <Cites numbers={numbers} />
      </p>
      {brief.kind === 'regulation' && brief.impact?.[lang] ? (
        <p className="mt-2 border-l-2 border-field pl-3 text-[0.9375rem] text-muted">
          {t('Posible impacto (interpretación): ', 'Possible impact (interpretation): ')}
          {brief.impact[lang]}
        </p>
      ) : null}
    </div>
  )
}
