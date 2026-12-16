'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { PulsoHeader } from '@/components/pulso/PulsoHeader'
import { ReturnToPulso } from '@/components/pulso/ReturnToPulso'
import { cn } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { useLocale, type Lang } from '@/lib/locale'

const LINKS = [
  { href: '/cobrar', es: 'Cobrar', en: 'Get paid' },
  { href: '/mi-mes', es: 'Mi mes', en: 'My month' },
  { href: '/patrimonio', es: 'Patrimonio', en: 'Property' },
  { href: '/convertir', es: 'Convertir', en: 'Convert' },
] as const

/** Pulso has its own sections, so it brings its own header. */
export function Header() {
  const inPulso = /^\/pulso(\/|$)/.test(usePathname())
  return (
    <>
      <ReturnToPulso />
      {inPulso ? <PulsoHeader /> : <SiteHeader />}
    </>
  )
}

/** Clear over the home photo, solid everywhere else and once the page scrolls. */
function SiteHeader() {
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
  }, [])

  return (
    <header
      className={cn(
        'site-header inset-x-0 top-0 z-40 text-white transition-colors duration-300 md:sticky',
        pathname === '/' ? 'absolute md:-mb-18' : 'relative',
        overPhoto ? 'bg-transparent' : 'bg-night',
      )}
    >
      <div className="wrap flex flex-wrap items-center gap-x-4 py-3 md:gap-x-8 md:h-18 md:py-0">
        <Link href="/" className="mr-auto py-2 text-[1.375rem] font-medium tracking-tight">
          Alcanza
        </Link>

        <nav
          aria-label={t('Principal', 'Main')}
          className="order-3 w-full text-base md:order-none md:w-auto"
        >
          <ul className="flex justify-between gap-x-1 whitespace-nowrap md:gap-x-7">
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

        <div role="group" aria-label={t('Idioma', 'Language')} className="flex text-base">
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
