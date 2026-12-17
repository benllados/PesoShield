'use client'

import type { Footage } from '@/components/PageHead'
import { useLocale } from '@/lib/locale'

import { PageTop } from './parts'

/** With a title, the banner is already in place when the page arrives. */
export function Loading({ title, footage }: { title?: [es: string, en: string]; footage?: Footage }) {
  const { t } = useLocale()
  return (
    <div className="pulso pulso-loading min-h-[80vh]">
      {/* The finished page is sent after this one, hidden, and a script swaps them. Without scripts, show it. */}
      <noscript>
        <style>{'.pulso-loading{display:none}@layer base{[hidden][id^="S:"]{display:block!important}}body>footer{order:1}'}</style>
      </noscript>
      {title ? <PageTop title={t(...title)} footage={footage} /> : null}
      <p role="status" className="wrap pt-8 text-muted">
        {t('Cargando…', 'Loading…')}
      </p>
    </div>
  )
}
