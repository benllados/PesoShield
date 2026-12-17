'use client'

import Link from 'next/link'

import { CONTACT } from '@/data/pulso/contact'
import { useLocale } from '@/lib/locale'

const TOOLS = [
  { href: '/cobrar', es: 'Cobrar', en: 'Get paid' },
  { href: '/mi-mes', es: 'Mi mes', en: 'My month' },
  { href: '/patrimonio', es: 'Patrimonio', en: 'Property' },
  { href: '/convertir', es: 'Convertir', en: 'Convert' },
]

export function PulsoFooter() {
  const { t } = useLocale()
  return (
    <footer className="bg-night text-base text-white print:hidden">
      <div className="wrap grid gap-x-16 gap-y-8 py-10 md:grid-cols-2 md:py-12">
        <div className="flex flex-col gap-3">
          <p className="text-2xl tracking-tight">
            <Link href="/" className="inline-flex min-h-11 items-center">
              Alcanza
            </Link>
          </p>
          <nav aria-label={t('Herramientas de Alcanza', 'Alcanza’s tools')}>
            <ul className="flex flex-wrap gap-x-7 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">
              {TOOLS.map((tool) => (
                <li key={tool.href}>
                  <Link href={tool.href} className="link">
                    {t(tool.es, tool.en)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="max-w-[34rem] text-white/75">
          <p>
            {t(
              'Pulso no tiene relación con las empresas ni con los organismos que aparecen acá, y nadie paga por figurar. Los textos se generan a partir de las fuentes citadas y pueden tener errores: abrí siempre la fuente original. Es información, no asesoramiento financiero.',
              'Pulso is not affiliated with the companies or institutions covered here, and nobody pays to appear. Texts are generated from the sources cited and can contain mistakes: always open the original source. This is information, not financial advice.',
            )}
          </p>
          <p className="mt-3">
            {t('¿Viste un error? Escribinos a ', 'Spotted a mistake? Write to ')}
            <a href={`mailto:${CONTACT}?subject=Pulso`} className="link inline-block py-2 text-white">
              {CONTACT}
            </a>
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-7 text-white [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">
            <li>
              <Link href="/pulso/metodologia" className="link">
                {t('Cómo funciona Pulso', 'How Pulso works')}
              </Link>
            </li>
            <li>
              <a href="https://exa.ai" target="_blank" rel="noreferrer nofollow" className="link">
                {t('Búsqueda con Exa', 'Search by Exa')}
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
