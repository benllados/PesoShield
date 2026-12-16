'use client'

import Link from 'next/link'

import type { Company } from '@/data/pulso/types'
import { useLocale } from '@/lib/locale'
import { COMPANY_EVENTS, type Brief } from '@/lib/pulso/contract'

import { Day, Empty, ExampleTag, OutsideLink, PageTop, PulsoPage, SectionHead, Sources, isExample } from './parts'
import { EVENT_NAMES, countryName } from './words'

export function CompanyPage({ company, briefs }: { company: Company; briefs: Brief[] }) {
  const { t, lang } = useLocale()
  const groups = COMPANY_EVENTS.map((event) => ({ event, items: briefs.filter((brief) => (brief.event ?? 'other') === event) })).filter((group) => group.items.length)
  const question = t(`¿Qué novedades tuvo ${company.name} este año en América Latina?`, `What has ${company.name} announced this year in Latin America?`)

  return (
    <PulsoPage title={[company.name, company.name]} example={isExample(...briefs)}>
      <PageTop title={company.name}>{company.what[lang]}</PageTop>
      <div className="wrap grid gap-x-12 gap-y-12 pb-20 lg:grid-cols-[4fr_8fr]">
        <section aria-labelledby="datos">
          <SectionHead id="datos" title={t('Datos', 'Facts')} />
          <dl className="mt-1 [&>div]:border-b [&>div]:border-line [&>div]:py-3 [&_dt]:text-sm [&_dt]:text-muted">
            {company.founded[lang] ? (
              <div>
                <dt>{t('Origen', 'Origin')}</dt>
                <dd>{company.founded[lang]}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t('Mercados que seguimos', 'Markets we follow')}</dt>
              <dd>{company.markets.map((market) => countryName(market, lang)).join(', ')}</dd>
            </div>
            <div>
              <dt>{t('Sitios de la empresa', 'Company sites')}</dt>
              <dd>
                {company.domains.slice(0, 4).map((domain) => (
                  <span key={domain} className="block">
                    <OutsideLink href={`https://${domain}`} domain={domain} className="inline-block py-2.5 wrap-anywhere lg:py-0.5">
                      {domain}
                    </OutsideLink>
                  </span>
                ))}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-muted">
            {t(
              `Alcanza no tiene relación con ${company.name}. Esta página junta información pública y no es una recomendación.`,
              `Alcanza is not affiliated with ${company.name}. This page gathers public information and is not a recommendation.`,
            )}
          </p>
        </section>

        <section aria-labelledby="movimientos">
          <SectionHead id="movimientos" title={t('Novedades por tipo', 'News by type')} />
          {groups.length ? (
            groups.map(({ event, items }) => (
              <div key={event} className="grid gap-x-8 border-b border-line sm:grid-cols-[8rem_1fr]">
                <h3 className="pt-[1.2rem] font-medium leading-snug tracking-normal">{EVENT_NAMES[event][lang]}</h3>
                <ul className="[&>li+li]:border-t [&>li+li]:border-line">
                  {items.map((brief) => (
                    <li key={brief.id} id={brief.id} className="scroll-mt-20 py-4">
                      <h4 className="text-xl leading-snug tracking-[-0.01em]">{brief.headline[lang]}</h4>
                      <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted">
                        <ExampleTag mode={brief.mode} />
                        <span>
                          <Day value={brief.date} />
                          {brief.country ? `, ${countryName(brief.country, lang)}` : ''}
                        </span>
                      </p>
                      <p className="mt-2 max-w-[42rem] leading-relaxed">{brief.summary[lang]}</p>
                      <Sources sources={brief.sources} className="mt-2" />
                    </li>
                  ))}
                </ul>
              </div>
            ))
          ) : (
            <Empty title={t(`Todavía no hay novedades de ${company.name}`, `No news about ${company.name} yet`)}>
              {t('Solo publicamos lo que tiene una fuente y una fecha.', 'We only publish what has a source and a date.')}
            </Empty>
          )}
          <p className="mt-6">
            <Link href={`/pulso?q=${encodeURIComponent(question)}`} className="link inline-flex min-h-11 items-center">
              {t(`Preguntar sobre ${company.name}`, `Ask about ${company.name}`)}
            </Link>
          </p>
        </section>
      </div>
    </PulsoPage>
  )
}
