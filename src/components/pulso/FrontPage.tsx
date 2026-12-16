'use client'

import Link from 'next/link'
import { useState } from 'react'

import { COMPANIES, COUNTRY_NAMES, CATEGORY_NAMES, EXAMPLES } from '@/data/pulso/catalog'
import type { Example } from '@/data/pulso/types'
import { useLocale } from '@/lib/locale'
import { CATEGORIES, COUNTRIES, type Brief, type ReportSummary, type ResearchSummary } from '@/lib/pulso/contract'

import { AskForm, type Preset } from './AskForm'
import { CompanyTable } from './CompanyTable'
import { Day, Empty, ExampleTag, Facts, PulsoPage, SectionHead, Sources, Status, isExample } from './parts'
import { countryName, weekWords } from './words'

/** Examples beside the question box. The rest go further down. */
const BESIDE = 3
/** Stories with a summary under the lead. The others are one-line entries in the next column. */
const UNDER_LEAD = 2
/** Companies with something new to show on the front page. */
const ON_RADAR = 6

export function FrontPage({
  news,
  regulation,
  companies,
  report,
  featured,
  updatedAt,
}: {
  news: Brief[]
  regulation: Brief[]
  companies: Brief[]
  report: ReportSummary | null
  featured: ResearchSummary[]
  updatedAt: string | null
}) {
  const { t, lang, f } = useLocale()
  const [preset, setPreset] = useState<Preset | null>(null)
  const [lead, ...others] = news
  const under = others.slice(0, UNDER_LEAD)
  const rest = others.slice(UNDER_LEAD)
  const active = COMPANIES.filter(({ slug }) => companies.some((brief) => brief.company === slug))
  const pick = (example: Example) => setPreset({ question: example.question[lang], depth: example.depth, country: example.country })
  const answered = (example: Example) =>
    featured.find((item) => item.question === example.question[lang]) ?? featured.find((item) => Object.values(example.question).includes(item.question))
  const answeredElsewhere = featured.filter((item) => !EXAMPLES.some((example) => Object.values(example.question).includes(item.question)))

  const exampleItem = (example: Example) => {
    const answer = answered(example)
    return answer ? (
      <Link href={`/pulso/consulta/${encodeURIComponent(answer.id)}`} className="flex min-h-11 flex-col justify-center py-3 underline-offset-4 hover:underline">
        {example.question[lang]}
        <span className="text-sm opacity-75">{t('Leer la respuesta', 'Read the answer')}</span>
      </Link>
    ) : (
      <button type="button" onClick={() => pick(example)} className="flex min-h-11 w-full flex-col justify-center py-3 text-left underline-offset-4 hover:underline">
        {example.question[lang]}
      </button>
    )
  }

  return (
    <PulsoPage example={isExample(...news, ...regulation, ...companies, report)}>
      <section aria-labelledby="preguntar" className="bg-night text-white">
        <div className="wrap grid gap-x-16 gap-y-8 pb-12 pt-6 lg:grid-cols-[5fr_7fr] lg:pb-16 lg:pt-12">
          <div className="flex flex-col">
            <h1 id="preguntar" className="text-[clamp(2rem,3.9vw,3.5rem)] leading-[1.02] tracking-[-0.03em]">
              {t('Qué pasa con las fintech en América Latina', 'What’s new in Latin American fintech')}
            </h1>
            <p className="mt-4 max-w-[30rem] text-white/75 md:text-lg">
              {t('Preguntá y leé la respuesta con sus fuentes. Es gratis.', 'Ask a question and read the answer with its sources. It’s free.')}
            </p>
            {EXAMPLES.length ? (
              <div className="mt-auto hidden pt-10 lg:block">
                <h2 className="text-sm text-white/75">{t('Por ejemplo', 'For example')}</h2>
                <ul className="mt-2 divide-y divide-white/20 border-y border-white/20 text-[0.9375rem] leading-snug">
                  {EXAMPLES.slice(0, BESIDE).map((example) => (
                    <li key={example.id}>{exampleItem(example)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <AskForm preset={preset} />
        </div>
      </section>

      <div className="wrap pb-20 pt-8 lg:pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] leading-tight">{t('Últimas novedades', 'Latest news')}</h2>
          {updatedAt ? (
            <p className="text-sm text-muted">
              {t('Actualizado el', 'Updated')} <time dateTime={updatedAt}>{f.dateTime(updatedAt)}</time>
            </p>
          ) : null}
        </div>
        <nav aria-label={t('Novedades por país', 'News by country')} className="mt-1">
          <ul className="grid grid-cols-3 text-[0.9375rem] sm:flex sm:gap-x-5">
            {COUNTRIES.map((code) => (
              <li key={code}>
                <Link href={`/pulso/novedades?pais=${code}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                  {COUNTRY_NAMES[code][lang]}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/pulso/novedades" className="link inline-flex min-h-11 items-center">
                {t('Todas', 'All')}
              </Link>
            </li>
          </ul>
        </nav>

        {/* The front page proper: a lead, a dense column and the regulation rail. */}
        <div className="mt-2 grid gap-y-12 lg:grid-cols-[5fr_4fr_3fr] lg:gap-y-0">
          {lead ? (
            <div className="border-t-2 border-ink lg:pr-8">
              <article className="pt-4">
                <h3 className="text-[clamp(1.75rem,2.9vw,2.625rem)] leading-[1.08] text-balance">
                  <Link href={`/pulso/novedades#${lead.id}`} className="underline-offset-[0.15em] hover:underline hover:decoration-1">
                    {lead.headline[lang]}
                  </Link>
                </h3>
                <p className="mt-4 text-lg leading-relaxed">{lead.summary[lang]}</p>
                <div className="mt-4 flex flex-col gap-1">
                  <Facts brief={lead} />
                  <Sources sources={lead.sources} />
                </div>
              </article>
              {under.map((brief) => (
                <article key={brief.id} className="mt-5 border-t border-line pt-4">
                  <h3 className="text-[1.375rem] leading-snug tracking-[-0.01em]">
                    <Link href={`/pulso/novedades#${brief.id}`} className="block underline-offset-4 hover:underline hover:decoration-1">
                      {brief.headline[lang]}
                    </Link>
                  </h3>
                  <p className="mb-2 mt-2 line-clamp-4 leading-relaxed">{brief.summary[lang]}</p>
                  <Facts brief={brief} domain />
                </article>
              ))}
            </div>
          ) : (
            <div className="lg:col-span-2 lg:pr-8">
              <Empty title={t('Todavía no hay novedades publicadas', 'No news published yet')}>
                {t('Se publican una vez por semana. Mientras tanto podés hacer una pregunta arriba.', 'It’s published once a week. Meanwhile, you can ask a question above.')}
              </Empty>
            </div>
          )}
          {lead ? (
            <ul className="border-t border-line lg:border-t-2 lg:border-t-ink lg:border-l lg:border-l-line lg:px-8 [&>li+li]:border-t [&>li+li]:border-line">
              {rest.map((brief) => (
                <li key={brief.id} className="flex flex-col gap-1.5 py-3.5">
                  <h3 className="text-[1.0625rem] font-medium leading-snug tracking-normal">
                    <Link href={`/pulso/novedades#${brief.id}`} className="block underline-offset-4 hover:underline">
                      {brief.headline[lang]}
                    </Link>
                  </h3>
                  <Facts brief={brief} domain />
                </li>
              ))}
            </ul>
          ) : null}
          <section aria-labelledby="regulacion" className="border-t-2 border-ink lg:border-l lg:border-l-line lg:pl-8">
            <h2 id="regulacion" className="pt-3 text-2xl leading-tight">
              {t('Regulación', 'Regulation')}
            </h2>
            {regulation.length ? (
              <ul className="mt-1 [&>li+li]:border-t [&>li+li]:border-line">
                {regulation.map((brief) => (
                  <li key={brief.id} className="flex flex-col gap-1.5 py-3.5 text-[0.9375rem]">
                    <h3 className="text-[0.9375rem] leading-snug tracking-normal">
                      <Link href={`/pulso/regulacion#${brief.id}`} className="block max-lg:py-1 underline-offset-4 hover:underline">
                        {brief.headline[lang]}
                      </Link>
                    </h3>
                    <p className="text-sm text-muted">
                      <ExampleTag mode={brief.mode} />
                      <span className="mr-3 text-ink">
                        <Status status={brief.status} />
                      </span>
                      {countryName(brief.country, lang) ? `${countryName(brief.country, lang)}, ` : ''}
                      <Day value={brief.date} />
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-4 text-muted">{t('Sin medidas publicadas por ahora.', 'No measures published yet.')}</p>
            )}
            <Link href="/pulso/regulacion" className="link inline-flex min-h-11 items-center text-[0.9375rem]">
              {t('Ver todas las medidas', 'See all measures')}
            </Link>
          </section>
        </div>

        <nav aria-labelledby="temas" className="mt-14">
          <SectionHead id="temas" title={t('Por tema', 'By topic')} />
          <ul className="mt-2 grid grid-cols-2 gap-x-8 sm:grid-cols-4">
            {CATEGORIES.map((category) => (
              <li key={category} className="border-b border-line">
                <Link href={`/pulso/novedades?tema=${category}`} className="flex min-h-12 items-center py-2 leading-tight underline-offset-4 hover:underline">
                  {CATEGORY_NAMES[category][lang]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-14 grid gap-x-12 gap-y-14 lg:grid-cols-[8fr_4fr]">
          <section aria-labelledby="radar">
            <SectionHead id="radar" title={t('Radar de empresas', 'Company radar')} href="/pulso/radar" more={t('Ver el radar', 'See the radar')} />
            <CompanyTable companies={active.length ? active.slice(0, ON_RADAR) : COMPANIES} briefs={companies} compact />
          </section>
          <section aria-labelledby="informe">
            <SectionHead id="informe" title={t('Informe semanal', 'Weekly report')} href={report ? '/pulso/informes' : undefined} more={t('Anteriores', 'Past reports')} />
            {report ? (
              <div className="pt-4">
                <h3 className="text-xl leading-snug">
                  <Link href={`/pulso/informes/${encodeURIComponent(report.slug)}`} className="link">
                    {t('Semana del', 'Week of')} {weekWords(report.from, report.to, lang)}
                  </Link>
                </h3>
                <p className="mt-3 line-clamp-8 leading-relaxed">{report.overview[lang]}</p>
                <p className="mt-3 flex flex-wrap gap-x-2 text-sm text-muted">
                  <ExampleTag mode={report.mode} />
                  <ReportCounts counts={report.counts} />
                </p>
              </div>
            ) : (
              <p className="py-4 text-muted">{t('El primer informe todavía no salió.', 'The first report isn’t out yet.')}</p>
            )}
          </section>
        </div>

        {EXAMPLES.length || answeredElsewhere.length ? (
          <section aria-labelledby="ejemplos" className="mt-14">
            <SectionHead id="ejemplos" title={t('Preguntas para empezar', 'Questions to start with')} />
            <ul className="mt-2 grid gap-x-12 leading-snug md:grid-cols-2">
              {EXAMPLES.map((example, index) => (
                <li key={example.id} className={index < BESIDE ? 'border-b border-line lg:hidden' : 'border-b border-line'}>
                  {exampleItem(example)}
                </li>
              ))}
              {answeredElsewhere.map((item) => (
                <li key={item.id} className="border-b border-line">
                  <Link href={`/pulso/consulta/${encodeURIComponent(item.id)}`} lang={item.lang} className="flex min-h-11 flex-col justify-center py-3 underline-offset-4 hover:underline">
                    {item.question}
                    <span className="text-sm opacity-75">{t('Leer la respuesta', 'Read the answer')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </PulsoPage>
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
