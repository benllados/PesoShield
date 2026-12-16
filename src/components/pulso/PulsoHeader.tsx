'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { useLocale, type Lang } from '@/lib/locale'

import { comeBackTo } from './draft'

const LINKS = [
  { href: '/pulso', es: 'Portada', en: 'Front page' },
  { href: '/pulso/novedades', es: 'Novedades', en: 'News' },
  { href: '/pulso/regulacion', es: 'Regulación', en: 'Regulation' },
  { href: '/pulso/radar', es: 'Radar', en: 'Radar' },
  { href: '/pulso/informes', es: 'Informes', en: 'Reports' },
] as const

const HISTORY = '/pulso/mis-consultas'

/** Phones get every section at once, in two rows, rather than a strip that hides some. */
export function PulsoHeader() {
  const pathname = usePathname()
  const { lang, setLang, t } = useLocale()
  const isHere = (href: string) => (href === '/pulso' ? pathname === href : pathname.startsWith(href))

  return (
    <header className="site-header relative inset-x-0 top-0 z-40 bg-night text-white lg:sticky print:hidden">
      <div className="wrap flex flex-wrap items-center gap-x-4 pb-2 pt-2 lg:h-16 lg:flex-nowrap lg:gap-x-8 lg:py-0">
        <Link href="/pulso" className="mr-auto inline-flex min-h-11 items-center text-[1.375rem] font-medium tracking-tight lg:mr-0">
          Pulso
        </Link>

        <nav aria-label="Pulso" className="order-last w-full text-[0.9375rem] lg:order-none lg:mr-auto lg:w-auto lg:text-base">
          <ul className="grid grid-cols-[auto_auto_auto] justify-between gap-x-3 whitespace-nowrap sm:flex lg:gap-x-6">
            {LINKS.map((link) => (
              <li key={link.href}>
                <NavLink href={link.href} here={isHere(link.href)}>
                  {t(link.es, link.en)}
                </NavLink>
              </li>
            ))}
            <li className="lg:hidden">
              <Mine pathname={pathname} />
            </li>
          </ul>
        </nav>

        <div className="hidden text-base lg:block">
          <Mine pathname={pathname} />
        </div>
        <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] lg:text-base">
          <span aria-hidden="true">←</span>
          <span className="sr-only">{t('Volver a', 'Back to')} </span>
          <span className="underline decoration-1 underline-offset-4 hover:decoration-2">Alcanza</span>
        </Link>
        <div role="group" aria-label={t('Idioma', 'Language')} className="-mr-2.5 flex text-[0.9375rem] lg:text-base">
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

/** Someone's own questions, or the way in. */
function Mine({ pathname }: { pathname: string }) {
  const { t } = useLocale()
  const account = useAccount()
  const loading = account.status === 'loading'
  if (!loading && !account.user && !account.available) return null
  return account.user || loading ? (
    // Holds its place until we know who this is, so the header doesn't jump.
    <NavLink href={HISTORY} here={pathname.startsWith(HISTORY)} className={loading && 'invisible'}>
      {t('Mis consultas', 'My questions')}
    </NavLink>
  ) : (
    <NavLink href="/cuenta" onClick={() => comeBackTo(pathname)}>
      {t('Entrar', 'Sign in')}
    </NavLink>
  )
}

function NavLink({
  href,
  here = false,
  onClick,
  className,
  children,
}: {
  href: string
  here?: boolean
  onClick?: () => void
  className?: string | false
  children: React.ReactNode
}) {
  return (
    <Link href={href} onClick={onClick} aria-current={here ? 'page' : undefined} className={cn('nav-link', className)}>
      {children}
      {here ? <span className="absolute inset-x-0 bottom-0 z-1 h-0.5 bg-taxi" /> : null}
    </Link>
  )
}
