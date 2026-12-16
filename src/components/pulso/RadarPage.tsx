'use client'

import { COMPANIES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import type { Brief } from '@/lib/pulso/contract'

import { CompanyTable } from './CompanyTable'
import { PageTop, PulsoPage, isExample } from './parts'

export function RadarPage({ briefs }: { briefs: Brief[] }) {
  const { t } = useLocale()
  return (
    <PulsoPage title={['Radar de empresas', 'Company radar']} example={isExample(...briefs)}>
      <PageTop title={t('Radar de empresas', 'Company radar')}>
        {t(
          'Qué hicieron las fintech que seguimos. Alcanza no tiene relación con ellas y no cobra por incluirlas.',
          'What the fintech companies we follow have done. Alcanza is not affiliated with them and is not paid to include them.',
        )}
      </PageTop>
      <div className="wrap pb-20">
        <div className="border-t-2 border-ink">
          <CompanyTable companies={COMPANIES} briefs={briefs} />
        </div>
      </div>
    </PulsoPage>
  )
}
