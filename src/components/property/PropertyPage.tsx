'use client'

import { MoveRecords } from '@/components/account/MoveRecords'
import { SaveStatus } from '@/components/account/SaveStatus'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { todayISO } from '@/lib/format'
import { useLocale, usePageTitle } from '@/lib/locale'
import { valueOn } from '@/lib/series'
import { getList, load, removeItem, saveItem } from '@/lib/store'
import { useSeries } from '@/lib/use-series'

import { PropertyView } from './PropertyView'

/** Connects the homes someone saved to their account, or to this browser without one. */
export function PropertyPage() {
  const { t } = useLocale()
  const { status } = useAccount()
  const ready = status === 'guest' || status === 'account'
  const properties = ready ? getList('properties') : []
  const mep = useSeries('mep', properties.length > 0)
  usePageTitle('Patrimonio', 'Property')

  if (status === 'loading') {
    return (
      <>
        <PageHead footage="patrimonio" title={t('Patrimonio', 'Property')} />
        <div className="min-h-[50vh]" aria-busy="true" />
      </>
    )
  }

  if (status === 'error') {
    return (
      <>
        <PageHead footage="patrimonio" title={t('Patrimonio', 'Property')}>
          {t(
            'No pudimos abrir tu cuenta. Tus datos siguen guardados: revisá la conexión y probá de nuevo.',
            'We couldn’t open your account. Your data is still saved: check your connection and try again.',
          )}
        </PageHead>
        <div className="wrap pb-24 pt-10">
          <Button onClick={() => void load()}>{t('Probar de nuevo', 'Try again')}</Button>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHead footage="patrimonio" title={t('Patrimonio', 'Property')}>
        {/* With nothing saved yet, the explanation below does this job. */}
        {properties.length > 0
          ? t('Cuánto vale lo que tenés y cómo cambia con el tiempo.', 'What your property is worth and how that changes over time.')
          : null}
      </PageHead>
      <div className="wrap flex flex-col gap-12 pb-24 pt-10 md:pt-14">
        <MoveRecords />
        {properties.length > 0 && mep === undefined ? (
          <p aria-busy="true" className="text-muted">
            {t('Buscando la cotización del dólar…', 'Getting the dollar rate…')}
          </p>
        ) : (
          <PropertyView
            properties={properties}
            rateOn={(day) => (mep ? valueOn(mep, day) : null)}
            today={todayISO()}
            onSave={(property) => saveItem('properties', property)}
            onDelete={(property) => removeItem('properties', property.id)}
          />
        )}
        <div className="text-base text-muted">
          <SaveStatus />
        </div>
      </div>
    </>
  )
}
