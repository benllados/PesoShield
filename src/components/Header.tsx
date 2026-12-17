'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { comeBackTo } from '@/components/pulso/draft'
import { PulsoBar } from '@/components/pulso/PulsoHeader'
import { ReturnToPulso } from '@/components/pulso/ReturnToPulso'
import { cn } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { useLocale, type Lang } from '@/lib/locale'

const LINKS = [
  { href: '/cobrar', es: 'Cobrar', en: 'Get paid' },
  { href: '/mi-mes', es: 'Mi mes', en: 'My month' },
  { href: '/patrimonio', es: 'Patrimonio', en: 'Property' },
  { href: '/convertir', es: 'Convertir', en: 'Convert' },
  { href: '/pulso', es: 'Pulso', en: 'Pulso' },
] as const

/** Pulso is one more tab, and brings a second bar with its own sections. */
export function Header() {
  const inPulso = /^\/pulso(\/|$)/.test(usePathname())
  return (
    <>
      <ReturnToPulso />
      <SiteHeader inPulso={inPulso} />
      {inPulso ? <PulsoBar /> : null}
    </>
  )
}

/**
 * Clear over the home photo, solid everywhere else and once the page scrolls.
 * In Pulso it scrolls away and leaves its sections in place. Phones swap the
 * tabs for those sections there, and the name becomes the way back.
 */
function SiteHeader({ inPulso }: { inPulso: boolean }) {
  const pathname = usePathname()
  const { lang, setLang, t } = useLocale()
  const account = useAccount()
  const [scrolled, setScrolled] = useState(false)
  const overPhoto = pathname === '/' && !scrolled

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
    // Another page can open already scrolled, without a scroll event.
  }, [pathname])

  return (
    <header
      className={cn(
        'site-header inset-x-0 top-0 z-40 text-white transition-colors',
        inPulso ? 'print:hidden' : 'md:sticky',
        pathname === '/' ? 'absolute md:-mb-18' : 'relative',
        // Turns solid quickly: until it does, its white words sit on whatever comes up the page.
        overPhoto ? 'bg-transparent duration-300' : 'bg-night duration-100',
      )}
    >
      <div className={cn('wrap flex flex-wrap items-center gap-x-3 md:h-18 md:gap-x-5 md:py-0 lg:gap-x-8', inPulso ? 'py-1.5' : 'py-3')}>
        <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2 text-[1.375rem] font-medium tracking-tight">
          {inPulso ? (
            <>
              <svg aria-hidden="true" width="9" height="14" viewBox="0 0 9 14" fill="none" stroke="currentColor" strokeWidth="2" className="md:hidden">
                <path d="m7.5 1-6 6 6 6" />
              </svg>
              <span className="sr-only md:hidden">{t('Volver a', 'Back to')} </span>
            </>
          ) : null}
          Alcanza
        </Link>

        <nav
          aria-label={t('Principal', 'Main')}
          className={cn('order-3 w-full text-[clamp(0.875rem,4.1vw,1rem)] md:order-none md:block md:w-auto', inPulso && 'hidden')}
        >
          <ul className="flex justify-between gap-x-1 whitespace-nowrap max-[350px]:-mx-2.5 md:gap-x-5 lg:gap-x-7">
            {LINKS.map((link) => {
              const active = pathname.startsWith(link.href)
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className="nav-link"
                  >
                    {t(link.es, link.en)}
                    {active ? <span className="nav-mark" /> : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {account.status === 'loading' || account.available ? (
          <Link
            href="/cuenta"
            onClick={() => {
              if (inPulso && !account.user) comeBackTo(pathname)
            }}
            aria-current={pathname === '/cuenta' ? 'page' : undefined}
            className={cn(
              'nav-link text-base',
              // Holds its place, so the header doesn't jump once we know.
              account.status === 'loading' && 'invisible',
            )}
          >
            {account.user ? t('Mi cuenta', 'Account') : t('Entrar', 'Sign in')}
            {pathname.startsWith('/cuenta') ? <span className="nav-mark" /> : null}
          </Link>
        ) : null}

        <div role="group" aria-label={t('Idioma', 'Language')} className="-mr-2.5 flex text-base">
          {(['es', 'en'] as Lang[]).map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-label={code === 'es' ? 'Español' : 'English'}
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
              className={cn('min-h-11 min-w-11', lang === code ? 'font-medium underline underline-offset-8' : 'text-white/75')}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
