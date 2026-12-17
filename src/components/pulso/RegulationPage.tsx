'use client'

import Link from 'next/link'

import { COUNTRY_NAMES, REGULATORS } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { COUNTRIES, REGULATION_STATUS, type Brief, type Country, type RegulationStatus } from '@/lib/pulso/contract'

import { BriefRow, ShowRest, useBriefList } from './BriefList'
import { Filters } from './Filters'
import { Day, Empty, OutsideLink, PageTop, PulsoPage, SectionHead, StartDate, StatusName, isExample } from './parts'
import { STATUS_NAMES, countryName } from './words'

export function RegulationPage({ briefs, country, status }: { briefs: Brief[]; country: Country | null; status: RegulationStatus | null }) {
  const { t, lang } = useLocale()
  const regulators = REGULATORS.filter((regulator) => !country || regulator.country === country)

  return (
    <PulsoPage title={['Regulación', 'Regulation']} example={isExample(...briefs)}>
      <PageTop title={t('Regulación', 'Regulation')} footage="patrimonio">
        {t('Normas, proyectos y consultas que tocan a las fintech: en qué estado están y desde cuándo rigen.', 'Rules, bills and consultations that affect fintech: where they stand and when they apply.')}
      </PageTop>

      <Filters
        path="/pulso/regulacion"
        count={t(`${briefs.length} ${briefs.length === 1 ? 'medida' : 'medidas'}`, `${briefs.length} ${briefs.length === 1 ? 'measure' : 'measures'}`)}
        groups={[
          {
            key: 'pais',
            label: t('País', 'Country'),
            all: t('Todos los países', 'All countries'),
            value: country,
            options: COUNTRIES.map((value) => ({ value, label: COUNTRY_NAMES[value][lang] })),
          },
          {
            key: 'estado',
            label: t('Estado', 'Status'),
            all: t('Todos los estados', 'Any status'),
            value: status,
            options: REGULATION_STATUS.map((value) => ({ value, label: STATUS_NAMES[value][lang] })),
          },
        ]}
      />

      <div className="wrap pb-20 pt-2">
        {briefs.length ? (
          <RegulationList key={`${country} ${status}`} briefs={briefs} />
        ) : (
          <Empty title={country || status ? t('No hay medidas con estos filtros', 'No measures with these filters') : t('Todavía no hay medidas publicadas', 'No measures published yet')}>
            {country || status ? (
              <Link href="/pulso/regulacion" className="link inline-flex min-h-11 items-center text-ink">
                {t('Ver todas las medidas', 'See all measures')}
              </Link>
            ) : (
              t('Abajo están los sitios de los organismos, donde se publica cada norma.', 'The institutions’ own sites, where each rule is published, are listed below.')
            )}
          </Empty>
        )}

        {regulators.length ? (
          <section aria-labelledby="organismos" className="mt-16">
            <SectionHead id="organismos" title={t('Organismos oficiales', 'Official institutions')} />
            <table role="table" className="pulso-table">
              <caption className="sr-only">{t('Organismos oficiales por país', 'Official institutions by country')}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="w-36">{t('País', 'Country')}</th>
                  <th role="columnheader" scope="col">{t('Organismo', 'Institution')}</th>
                  <th role="columnheader" scope="col">{t('De qué se ocupa', 'What it covers')}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {regulators.map((regulator) => (
                  <tr role="row" key={regulator.url}>
                    <td role="cell" className="text-sm text-muted">{countryName(regulator.country, lang)}</td>
                    <th role="rowheader" scope="row">
                      <OutsideLink href={regulator.url} className="inline-block py-2.5 lg:py-0">{regulator.name}</OutsideLink>{' '}
                      <span className="text-muted">({regulator.short})</span>
                    </th>
                    <td role="cell" className="text-[0.9375rem] text-muted">{regulator.covers[lang]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}
      </div>
    </PulsoPage>
  )
}

function RegulationList({ briefs }: { briefs: Brief[] }) {
  const { t, lang } = useLocale()
  const { list, row, all, rest, showAll } = useBriefList(briefs)
  return (
    <section ref={list} aria-labelledby="medidas">
      <h2 id="medidas" className="sr-only">
        {t('Medidas, de la más nueva a la más vieja', 'Measures, newest first')}
      </h2>
      <ul className="[&>li+li]:border-t [&>li+li]:border-line">
        {briefs.map((brief) => (
          <BriefRow
            key={brief.id}
            brief={brief}
            {...row(brief.id)}
            before={
              <p className="flex flex-wrap gap-x-3 lg:flex-col">
                <StatusName status={brief.status} />
                <StartDate brief={brief} />
              </p>
            }
            facts={
              <>
                <span>
                  {[countryName(brief.country, lang), brief.institution].filter(Boolean).join(', ')}
                </span>
                <span>
                  {t('Publicada el', 'Published')} <Day value={brief.date} />
                </span>
              </>
            }
          >
            {brief.impact?.[lang] ? (
              <div className="mt-3 max-w-[44rem] border-l-2 border-field pl-4">
                <p className="text-sm text-muted">{t('Posible impacto. Es una interpretación, no parte de la norma.', 'Possible impact. This is an interpretation, not part of the rule.')}</p>
                <p className="mt-0.5">{brief.impact[lang]}</p>
              </div>
            ) : null}
          </BriefRow>
        ))}
      </ul>
      {all ? null : <ShowRest count={rest} onClick={showAll} />}
    </section>
  )
}
