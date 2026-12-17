'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { COMPANIES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import type { Brief, Report } from '@/lib/pulso/contract'
import { rankBriefs } from '@/lib/pulso/rank'

import { ReportCounts } from './FrontPage'
import { CitedText, SourceList, numberSources } from './References'
import { CopyLink, Day, ExampleTag, PrintButton, PulsoPage, Status, isExample } from './parts'
import { Contents, More, paragraphs, useLinkedItem } from './reading'
import { track } from './track'
import { countryName, eventName, weekWords } from './words'

export function ReportPage({ report, points }: { report: Report; points: Brief[] }) {
  const { t, lang } = useLocale()
  const { cite, list } = numberSources()
  const path = `/pulso/informes/${encodeURIComponent(report.slug)}`

  useEffect(() => track('report', report.slug), [report.slug])

  const ranked = rankBriefs([...report.developments, ...report.funding, ...report.companies, ...report.regulation], report.to)
  const place = new Map(ranked.map((brief, index) => [brief.id, index]))
  const byImportance = (a: Brief, b: Brief) => place.get(a.id)! - place.get(b.id)!

  // Read in this order, so the references come out numbered as they appear.
  const overview = cite(report.overviewSources)
  const sections = [
    { id: 'novedades', title: t('Lo principal', 'Main developments'), items: report.developments },
    { id: 'inversiones', title: t('Inversiones', 'Funding'), items: report.funding },
    { id: 'empresas', title: t('Empresas', 'Companies'), items: report.companies },
    { id: 'regulacion', title: t('Regulación', 'Regulation'), items: report.regulation },
  ]
    .filter((section) => section.items.length)
    .map((section) => ({ ...section, items: [...section.items].sort(byImportance) }))
    .sort((a, b) => byImportance(a.items[0], b.items[0]))
    .map((section) => ({ ...section, items: section.items.map((brief) => ({ brief, numbers: cite(brief.sources) })) }))
  const opportunities = report.opportunities.map((item) => ({ ...item, numbers: cite(item.sources) }))
  const references = list()

  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((before) => {
      const after = new Set(before)
      if (!after.delete(id)) after.add(id)
      return after
    })
  useLinkedItem((id) => {
    const section = sections.find(({ items }) => items.some(({ brief }) => brief.id === id))
    if (section) setOpen((before) => new Set(before).add(section.id))
    return section ? id : null
  })

  const contents = [
    { id: 'resumen', title: t('Resumen', 'Overview') },
    ...sections.map(({ id, title }) => ({ id, title })),
    ...(opportunities.length ? [{ id: 'oportunidades', title: t('Posibles oportunidades', 'Possible opportunities') }] : []),
    { id: 'fuentes', title: t('Fuentes', 'Sources') },
  ]
  const text = paragraphs(report.overview[lang])

  return (
    <PulsoPage title={[`Semana del ${weekWords(report.from, report.to, 'es')}`, `Week of ${weekWords(report.from, report.to, 'en')}`]} example={isExample(report)}>
      <article className="wrap grid gap-x-16 gap-y-10 pb-20 pt-8 md:pt-14 lg:grid-cols-[15rem_1fr] print:block print:pt-0">
        <aside className="order-last lg:order-none print:hidden">
          <div className="flex flex-col gap-8 lg:sticky lg:top-24">
            <Contents label={t('En este informe', 'In this report')} items={contents} />
            <div className="flex flex-wrap gap-3">
              <CopyLink path={path} detail="report" />
              <PrintButton />
            </div>
          </div>
        </aside>

        <div className="min-w-0 max-w-[46rem]">
          <header>
            <h1 className="text-[clamp(2.125rem,4.6vw,3.75rem)] leading-[1.02] tracking-[-0.03em]">
              {t('La semana fintech', 'The week in fintech')}
            </h1>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-4 text-lg">
              {weekWords(report.from, report.to, lang)}
              <span className="text-sm text-muted">
                <ExampleTag mode={report.mode} />
                <ReportCounts counts={report.counts} />
              </span>
            </p>
          </header>

          {points.length ? (
            <section aria-label={t('Lo más importante', 'What matters most')} className="mt-7 border-t-2 border-ink">
              <ol className="[&>li]:border-b [&>li]:border-line">
                {points.map((brief) => (
                  <li key={brief.id}>
                    <a href={`#${brief.id}`} className="block py-3.5 text-xl leading-snug tracking-[-0.01em] underline-offset-4 hover:underline hover:decoration-1 md:text-2xl">
                      {brief.headline[lang]}
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section aria-labelledby="resumen" className="mt-10">
            <h2 id="resumen" className="scroll-mt-20 text-[1.75rem] leading-tight">
              {t('Resumen', 'Overview')}
            </h2>
            <div className="mt-3 flex flex-col gap-4 leading-relaxed [&>p:first-child]:text-lg [&>p:first-child]:md:text-xl">
              {text.map((paragraph, index) => (
                <p key={paragraph}>{index === text.length - 1 ? <CitedText text={paragraph} numbers={overview} /> : paragraph}</p>
              ))}
            </div>
          </section>

          {sections.map(({ id, title, items }) => {
            // Never hides a single item behind a button.
            const first = items.length > FIRST + 1 ? FIRST : items.length
            const rows = (some: typeof items) => some.map(({ brief, numbers }) => <Item key={brief.id} brief={brief} numbers={numbers} />)
            return (
              <Section key={id} id={id} title={title}>
                {rows(items.slice(0, first))}
                {first < items.length ? (
                  <More count={items.length - first} open={open.has(id)} onToggle={() => toggle(id)}>
                    {rows(items.slice(first))}
                  </More>
                ) : null}
              </Section>
            )
          })}

          {opportunities.length ? (
            <Section id="oportunidades" title={t('Posibles oportunidades', 'Possible opportunities')}>
              <p className="pb-1 pt-3 text-muted">
                {t('Esto es interpretación, no un hecho ni una recomendación de inversión.', 'This is interpretation, not fact or investment advice.')}
              </p>
              {opportunities.map((item) => (
                <div key={item.title.es} className="border-t border-line py-4 first-of-type:border-t-0 print:break-inside-avoid">
                  <h3 className="text-xl leading-snug tracking-[-0.01em]">{item.title[lang]}</h3>
                  <p className="mt-2 leading-relaxed">
                    <CitedText text={item.detail[lang]} numbers={item.numbers} />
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

/** What a long section shows before "Ver más". */
const FIRST = 4

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="scroll-mt-20 pb-3 text-[1.75rem] leading-tight">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Item({ brief, numbers }: { brief: Brief; numbers: number[] }) {
  const { t, lang } = useLocale()
  const company = COMPANIES.find((item) => item.slug === brief.company)?.name
  const facts = [company, eventName(brief.event, lang), countryName(brief.country, lang), brief.institution].filter(Boolean)
  return (
    <div id={brief.id} tabIndex={-1} className="scroll-mt-20 border-t border-line py-4 shadow-none outline-none print:break-inside-avoid">
      <h3 className="text-xl leading-snug tracking-[-0.01em]">{brief.headline[lang]}</h3>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm text-muted">
        <ExampleTag mode={brief.mode} />
        <span>
          <Day value={brief.date} />
          {facts.length ? `, ${facts.join(', ')}` : ''}
        </span>
        {brief.kind === 'regulation' ? (
          <span className="text-ink">
            <Status brief={brief} />
          </span>
        ) : null}
      </p>
      <p className="mt-2 leading-relaxed">
        <CitedText text={brief.summary[lang]} numbers={numbers} />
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
