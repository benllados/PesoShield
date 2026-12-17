'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { PulsoFooter } from '@/components/pulso/PulsoFooter'
import { ExternalLink } from '@/components/ui'
import { RESEARCH } from '@/data/research'
import { useLocale } from '@/lib/locale'

export function Footer() {
  const { t } = useLocale()
  if (/^\/pulso(\/|$)/.test(usePathname())) return <PulsoFooter />
  return (
    <footer className="bg-night text-white">
      <div className="wrap grid gap-10 py-14 md:grid-cols-2 md:py-20">
        <div className="flex flex-col gap-4">
          <p className="text-3xl tracking-tight">Alcanza</p>
          <ul className="flex flex-wrap gap-x-7 text-base [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">
            <li>
              <Link href="/ayuda" className="link">
                {t('Ayuda', 'Help')}
              </Link>
            </li>
            <li>
              <Link href="/ayuda#videos" className="link">
                {t('Créditos de los videos', 'Video credits')}
              </Link>
            </li>
            <li>
              <ExternalLink href={RESEARCH.pageUrl}>{t('La investigación', 'The research')}</ExternalLink>
            </li>
            <li>
              <Link href="/pulso" className="link">
                {t('Pulso: noticias fintech', 'Pulso: fintech news')}
              </Link>
            </li>
          </ul>
        </div>
        <p className="max-w-[34rem] text-base text-white/75">
          {t(
            'Alcanza no tiene relación con ARQ, Payoneer, Bitso ni Prex, y no cobra por mostrarlos. Los montos son estimados. No es asesoramiento financiero.',
            'Alcanza is not affiliated with ARQ, Payoneer, Bitso or Prex, and is not paid to show them. Amounts are estimates. This is not financial advice.',
          )}
        </p>
      </div>
    </footer>
  )
}
