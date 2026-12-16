'use client'

import Link from 'next/link'

import { useLocale } from '@/lib/locale'

export function PulsoFooter() {
  const { t } = useLocale()
  return (
    <footer className="bg-night text-base text-white print:hidden">
      <div className="wrap grid gap-8 py-12 md:grid-cols-2 md:py-16">
        <div className="flex flex-col gap-3">
          <p className="text-2xl tracking-tight">Pulso</p>
          <ul className="flex flex-wrap gap-x-7 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">
            <li>
              <Link href="/pulso/metodologia" className="link">
                {t('Cómo funciona', 'How it works')}
              </Link>
            </li>
            <li>
              <Link href="/" className="link">
                {t('Volver a Alcanza', 'Back to Alcanza')}
              </Link>
            </li>
            <li>
              <a href="https://exa.ai" target="_blank" rel="noreferrer nofollow" className="link">
                {t('Búsqueda con Exa', 'Search by Exa')}
              </a>
            </li>
          </ul>
        </div>
        <p className="max-w-[34rem] text-white/75">
          {t(
            'Pulso no tiene relación con las empresas ni con los organismos que aparecen acá, y nadie paga por figurar. Los textos se generan a partir de las fuentes citadas y pueden tener errores: abrí siempre la fuente original. Es información, no asesoramiento financiero.',
            'Pulso is not affiliated with the companies or institutions covered here, and nobody pays to appear. Texts are generated from the sources cited and can contain mistakes: always open the original source. This is information, not financial advice.',
          )}
        </p>
      </div>
    </footer>
  )
}
