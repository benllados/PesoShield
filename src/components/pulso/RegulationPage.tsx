'use client'

import Link from 'next/link'

import { COUNTRY_NAMES, REGULATORS } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { COUNTRIES, REGULATION_STATUS, type Brief, type Country, type RegulationStatus } from '@/lib/pulso/contract'

import { Filters } from './Filters'
import { Day, Empty, ExampleTag, OutsideLink, PageTop, PulsoPage, SectionHead, Sources, Status, isExample } from './parts'
import { STATUS_NAMES, countryName } from './words'

export function RegulationPage({ briefs, country, status }: { briefs: Brief[]; country: Country | null; status: RegulationStatus | null }) {
  const { t, lang } = useLocale()
  const regulators = REGULATORS.filter((regulator) => !country || regulator.country === country)

  return (
    <PulsoPage title={['Regulación', 'Regulation']} example={isExample(...briefs)}>
      <PageTop title={t('Regulación', 'Regulation')}>
        {t(
          'Normas, proyectos y consultas que tocan a las fintech. El posible impacto es una interpretación, no parte de la norma.',
          'Rules, bills and consultations that affect fintech. The possible impact is an interpretation, not part of the rule.',
        )}
      </PageTop>

      <Filters
        path="/pulso/regulacion"
        groups={[
          {
            key: 'pais',
            label: t('País', 'Country'),
            all: t('Todos', 'All'),
            value: country,
            options: COUNTRIES.map((value) => ({ value, label: COUNTRY_NAMES[value][lang] })),
          },
          {
            key: 'estado',
            label: t('Estado', 'Status'),
            all: t('Todos', 'All'),
            value: status,
            options: REGULATION_STATUS.map((value) => ({ value, label: STATUS_NAMES[value][lang] })),
          },
        ]}
      />

      <div className="wrap pb-20 pt-6">
        <p role="status" className="sr-only">
          {t(`${briefs.length} medidas`, `${briefs.length} measures`)}
        </p>
        {briefs.length ? (
          <RegulationTable briefs={briefs} />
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

function RegulationTable({ briefs }: { briefs: Brief[] }) {
  const { t, lang } = useLocale()
  return (
    <table role="table" className="pulso-table">
      <caption className="sr-only">{t('Medidas, de la más nueva a la más vieja', 'Measures, newest first')}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className="w-30">{t('Fecha', 'Date')}</th>
          <th role="columnheader" scope="col" className="w-36">{t('Estado', 'Status')}</th>
          <th role="columnheader" scope="col">{t('Medida', 'Measure')}</th>
          <th role="columnheader" scope="col" className="w-72">{t('Posible impacto (interpretación)', 'Possible impact (interpretation)')}</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {briefs.map((brief) => (
          <tr role="row" key={brief.id} id={brief.id} className="scroll-mt-20 target:bg-mist">
            <td role="cell" className="text-[0.9375rem] text-muted max-lg:mr-4 max-lg:inline-block lg:pt-4">
              <Day value={brief.date} />
            </td>
            <td role="cell" className="text-[0.9375rem] max-lg:inline-block">
              <Status status={brief.status} />
            </td>
            <td role="cell">
              <h2 className="text-xl leading-snug tracking-[-0.01em]">{brief.headline[lang]}</h2>
              <p className="mt-1 text-sm text-muted">
                {[countryName(brief.country, lang), brief.institution].filter(Boolean).join(', ')} <ExampleTag mode={brief.mode} />
              </p>
              <p className="mt-2 max-w-[40rem] leading-relaxed">{brief.summary[lang]}</p>
              <Sources sources={brief.sources} className="mt-2" />
            </td>
            <td role="cell" className="text-[0.9375rem] max-lg:border-l-2 max-lg:border-field max-lg:pl-3">
              {brief.impact?.[lang] ? (
                <>
                  <span className="block text-sm text-muted lg:hidden">{t('Posible impacto (interpretación)', 'Possible impact (interpretation)')}</span>
                  {brief.impact[lang]}
                </>
              ) : (
                <span className="text-muted">{t('Sin interpretación', 'No interpretation')}</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
