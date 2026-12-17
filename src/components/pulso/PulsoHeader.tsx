'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { cn } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { useLocale } from '@/lib/locale'

import { SearchButton } from './Search'

const SECTIONS = [
  { href: '/pulso', es: 'Portada', en: 'Front page' },
  { href: '/pulso/novedades', es: 'Novedades', en: 'News' },
  { href: '/pulso/regulacion', es: 'Regulación', en: 'Regulation' },
  { href: '/pulso/radar', es: 'Radar', en: 'Radar' },
  { href: '/pulso/informes', es: 'Informes', en: 'Reports' },
]
const MINE = { href: '/pulso/mis-consultas', es: 'Mis consultas', en: 'My questions' }

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** Pulso's sections, under Alcanza's header. The only part that stays while the page scrolls. */
export function PulsoBar() {
  const pathname = usePathname()
  const { lang, t } = useLocale()
  const { user } = useAccount()
  const strip = useRef<HTMLUListElement>(null)
  const [more, setMore] = useState({ before: false, after: false })
  const sections = user ? [...SECTIONS, MINE] : SECTIONS
  const isHere = (href: string) => (href === '/pulso' ? pathname === href : pathname.startsWith(href))

  // Before paint, so the yellow mark slides to where the section ends up. Moves only the strip, never the page.
  useBeforePaint(() => {
    const list = strip.current
    const here = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && here) list.scrollLeft = here.offsetLeft - (list.clientWidth - here.offsetWidth) / 2
  }, [pathname, lang, user])

  useEffect(() => {
    const list = strip.current
    if (!list) return
    const look = () => {
      const before = list.scrollLeft > 4
      const after = list.scrollLeft + list.clientWidth < list.scrollWidth - 4
      setMore((was) => (was.before === before && was.after === after ? was : { before, after }))
    }
    look()
    list.addEventListener('scroll', look, { passive: true })
    const observer = new ResizeObserver(look)
    observer.observe(list)
    return () => {
      list.removeEventListener('scroll', look)
      observer.disconnect()
    }
  }, [lang, user])

  const slide = (way: 1 | -1) =>
    strip.current?.scrollBy({
      left: way * strip.current.clientWidth * 0.6,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })

  return (
    <div className="pulso-bar sticky top-0 z-40 bg-night text-white print:hidden">
      <div className="wrap">
        <div className="flex items-center border-t border-white/20">
          <nav aria-label={t('Secciones de Pulso', 'Pulso sections')} className="relative min-w-0 grow text-[0.9375rem]">
            <ul
              ref={strip}
              className="relative flex gap-x-5 overflow-x-auto overscroll-x-contain whitespace-nowrap [scrollbar-width:none] md:gap-x-7 [&::-webkit-scrollbar]:hidden"
            >
              {sections.map((section) => (
                <li key={section.href}>
                  <Link href={section.href} aria-current={isHere(section.href) ? 'page' : undefined} className="nav-link focus-visible:outline-offset-[-3px]">
                    {t(section.es, section.en)}
                    {isHere(section.href) ? <span className="section-mark" /> : null}
                  </Link>
                </li>
              ))}
            </ul>
            <More side="left" show={more.before} onClick={() => slide(-1)} />
            <More side="right" show={more.after} onClick={() => slide(1)} />
          </nav>
          <SearchButton className="ml-4 shrink-0 text-[0.9375rem] max-md:border-0 max-md:px-0 md:my-1.5" />
        </div>
      </div>
    </div>
  )
}

/** Says there are more sections that way. A shortcut for a finger or a mouse; keys already reach every link. */
function More({ side, show, onClick }: { side: 'left' | 'right'; show: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-hidden="true"
      tabIndex={-1}
      onClick={onClick}
      className={cn(
        'absolute inset-y-0 grid w-6 place-items-center bg-night transition-opacity duration-200 md:hidden',
        side === 'left' ? 'left-0 justify-items-start' : 'right-0 justify-items-end',
        show ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <svg width="9" height="14" viewBox="0 0 9 14" fill="none" stroke="currentColor" strokeWidth="2" className={side === 'left' ? 'rotate-180' : undefined}>
        <path d="m1.5 1 6 6-6 6" />
      </svg>
    </button>
  )
}
