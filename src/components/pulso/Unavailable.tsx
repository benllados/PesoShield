'use client'

import { Button, ButtonLink } from '@/components/ui'
import { useLocale } from '@/lib/locale'

import { PulsoPage } from './parts'

/** For pages that failed or don't exist. Always says where else to go. */
export function Unavailable({ retry }: { retry?: () => void }) {
  const { t } = useLocale()
  return (
    <PulsoPage title={retry ? ['No se pudo abrir', 'Couldn’t open'] : ['Página no encontrada', 'Page not found']}>
      <div className="wrap min-h-[60vh] pb-20 pt-8 md:pt-14">
        <h1 className="text-[clamp(2rem,4vw,3.25rem)]">{retry ? t('No pudimos abrir esta página', 'We couldn’t open this page') : t('Esta página no existe', 'This page doesn’t exist')}</h1>
        <p className="mt-4 max-w-[38rem] text-lg text-muted">
          {retry ? t('Puede ser un problema de un momento. Probá de nuevo.', 'It may be a passing problem. Try again.') : t('Puede que el enlace esté mal escrito o que ya no esté publicada.', 'The link may be mistyped, or the page may no longer be published.')}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {retry ? <Button onClick={retry}>{t('Probar de nuevo', 'Try again')}</Button> : null}
          <ButtonLink href="/pulso" tone={retry ? 'outline' : 'dark'}>
            {t('Ir a la portada de Pulso', 'Go to Pulso’s front page')}
          </ButtonLink>
        </div>
      </div>
    </PulsoPage>
  )
}
