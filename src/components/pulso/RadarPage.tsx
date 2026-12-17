'use client'

import { COMPANIES, COUNTRY_NAMES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { COUNTRIES, type Brief, type Country } from '@/lib/pulso/contract'

import { Filters } from './Filters'
import { RadarTable } from './RadarTable'
import { PageTop, PulsoPage, isExample } from './parts'

export function RadarPage({ briefs, country }: { briefs: Brief[]; country: Country | null }) {
  const { t, lang } = useLocale()
  const companies = COMPANIES.filter((company) => !country || company.markets.includes(country))
  return (
    <PulsoPage title={['Radar de empresas', 'Company radar']} example={isExample(...briefs)}>
      <PageTop title={t('Radar de empresas', 'Company radar')} footage="cobrar">
        {t(`Lo último de las ${COMPANIES.length} fintech que seguimos en América Latina.`, `The latest from the ${COMPANIES.length} fintech companies we follow in Latin America.`)}
      </PageTop>
      <Filters
        path="/pulso/radar"
        count={t(`${companies.length} empresas`, `${companies.length} companies`)}
        groups={[
          {
            key: 'pais',
            label: t('País', 'Country'),
            all: t('Todos los países', 'All countries'),
            value: country,
            options: COUNTRIES.map((value) => ({ value, label: COUNTRY_NAMES[value][lang] })),
          },
        ]}
      />
      <div className="wrap pb-20">
        <RadarTable companies={companies} briefs={briefs} />
        <p className="mt-5 text-sm text-muted">
          {t('Alcanza no tiene relación con estas empresas y no cobra por incluirlas.', 'Alcanza is not affiliated with these companies and is not paid to include them.')}
        </p>
      </div>
    </PulsoPage>
  )
}
