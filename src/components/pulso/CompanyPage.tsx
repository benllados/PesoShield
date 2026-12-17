'use client'

import Link from 'next/link'

import { ButtonLink } from '@/components/ui'
import { COMPANIES } from '@/data/pulso/catalog'
import type { Company } from '@/data/pulso/types'
import { useLocale, type Translate } from '@/lib/locale'
import type { Brief, ResearchSummary } from '@/lib/pulso/contract'

import { Day, Empty, ExampleTag, OutsideLink, PageTop, PulsoPage, SectionHead, Sources, Status, isExample } from './parts'
import { useLinkedItem } from './reading'
import { countryName, eventName } from './words'

export function CompanyPage({ company, briefs, answers }: { company: Company; briefs: Brief[]; answers: ResearchSummary[] }) {
  const { t, lang } = useLocale()
  const { name } = company
  const published = answers.filter((answer) => answer.lang === lang && mentions(answer.question, name))
  const markets = new Intl.ListFormat(lang).format(company.markets.map((market) => countryName(market, lang) ?? ''))
  const questions = [
    t(`¿Qué novedades tuvo ${name} este año en América Latina?`, `What has ${name} announced this year in Latin America?`),
    t(`¿Cuánto cobra ${name} por sus servicios y en qué países?`, `What does ${name} charge for its services, and in which countries?`),
    t(`¿Qué licencias tiene ${name} en América Latina?`, `Which licences does ${name} hold in Latin America?`),
  ]

  useLinkedItem((id) => (briefs.some((brief) => brief.id === id) ? id : null))

  return (
    <PulsoPage title={[name, name]} example={isExample(...briefs)}>
      <PageTop title={name} footage="cobrar">
        {company.what[lang]}
      </PageTop>
      <div className="wrap grid gap-x-16 gap-y-12 pb-20 pt-6 lg:grid-cols-[8fr_4fr] lg:pt-9">
        <div className="min-w-0">
          <p className="max-w-[44rem] text-lg leading-relaxed md:text-xl">
            {origin(company.founded[lang], t)} {t(`Seguimos sus novedades en ${markets}.`, `We follow its news in ${markets}.`)}
          </p>

          <section aria-labelledby="novedades" className="mt-8">
            <SectionHead id="novedades" title={t('Lo último', 'Latest')} />
            {briefs.length ? (
              <ul className="[&>li+li]:border-t [&>li+li]:border-line">
                {briefs.map((brief) => (
                  <li key={brief.id} id={brief.id} tabIndex={-1} className="grid scroll-mt-20 gap-x-8 py-5 shadow-none outline-none sm:grid-cols-[7.5rem_1fr]">
                    <p className="text-sm text-muted sm:pt-1.5">
                      <Day value={brief.date} />
                    </p>
                    <div className="min-w-0">
                      <h3 className="text-xl leading-snug tracking-[-0.01em]">{brief.headline[lang]}</h3>
                      <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
                        <ExampleTag mode={brief.mode} />
                        <span>{[eventName(brief.event, lang), countryName(brief.country, lang)].filter(Boolean).join(', ')}</span>
                        {brief.kind === 'regulation' ? <Status brief={brief} /> : null}
                      </p>
                      <p className="mt-2 max-w-[44rem]">{brief.summary[lang]}</p>
                      <Sources sources={brief.sources} className="mt-2" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title={t(`Todavía no hay novedades de ${name}`, `No news about ${name} yet`)}>
                {t('Solo publicamos lo que tiene una fuente y una fecha.', 'We only publish what has a source and a date.')}
              </Empty>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="preguntar">
            <SectionHead id="preguntar" title={t(`Preguntá sobre ${name}`, `Ask about ${name}`)} />
            <ul className="mt-1 [&>li]:border-b [&>li]:border-line">
              {questions.map((question) => (
                <li key={question}>
                  <Link href={ask(question)} className="flex min-h-12 items-center py-2.5 leading-snug underline-offset-4 hover:underline">
                    {question}
                  </Link>
                </li>
              ))}
            </ul>
            <ButtonLink href={ask(t(`Sobre ${name}: `, `About ${name}: `))} tone="yellow" className="mt-5 w-full">
              {t('Escribir otra pregunta', 'Write your own question')}
            </ButtonLink>
          </section>

          {published.length ? (
            <section aria-labelledby="respuestas">
              <SectionHead id="respuestas" title={t('Ya respondido', 'Already answered')} />
              <ul className="mt-1 [&>li]:border-b [&>li]:border-line">
                {published.map((answer) => (
                  <li key={answer.id}>
                    <Link href={`/pulso/consulta/${encodeURIComponent(answer.id)}`} className="flex min-h-12 items-center py-2.5 leading-snug underline-offset-4 hover:underline">
                      {answer.question}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="sitios">
            <SectionHead id="sitios" title={t('Sitios de la empresa', 'Company sites')} />
            <p className="mt-2 flex flex-wrap gap-x-5 text-[0.9375rem]">
              {company.domains.slice(0, 4).map((domain) => (
                <OutsideLink key={domain} href={`https://${domain}`} domain={domain} className="inline-flex min-h-11 items-center wrap-anywhere">
                  {domain}
                </OutsideLink>
              ))}
            </p>
            <p className="mt-2 text-sm text-muted">
              {t(
                `Alcanza no tiene relación con ${name}. Esta página junta información pública y no es una recomendación.`,
                `Alcanza is not affiliated with ${name}. This page gathers public information and is not a recommendation.`,
              )}
            </p>
          </section>
        </aside>

        <nav aria-labelledby="otras" className="lg:col-span-2">
          <SectionHead id="otras" title={t('Otras empresas', 'Other companies')} href="/pulso/radar" more={t('Ver el radar', 'See the radar')} />
          <ul className="mt-2 flex flex-wrap gap-x-8">
            {COMPANIES.filter((other) => other.slug !== company.slug).map((other) => (
              <li key={other.slug}>
                <Link href={`/pulso/radar/${other.slug}`} className="link inline-flex min-h-11 items-center">
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </PulsoPage>
  )
}

const ask = (question: string) => `/pulso?q=${encodeURIComponent(question)}`

/** The whole name, not part of another word: "Wise" isn't in "otherwise". */
const mentions = (text: string, name: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `.includes(` ${name.toLowerCase()} `)

/** The catalog says "2013, Brasil" or "2021; en México desde 2022". */
function origin(founded: string, t: Translate): string {
  const [year, rest] = founded.split(/[,;] /)
  if (!rest) return ''
  if (founded.includes(';')) return t(`Nació en ${year} y está ${rest}.`, `It started in ${year} and has been ${rest}.`)
  return t(`Nació en ${year} en ${rest}.`, `It started in ${year} in ${rest.replace(/^United/, 'the United')}.`)
}
