'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'

import { Cites } from './References'
import { splitSentences } from './sentences'

/** Pieces for pages that are scanned first and read later. */

/**
 * Takes a reader to the item named in the address (#id) and marks it briefly.
 * `reveal` unfolds the item and gives the id to go to, or null when it isn't on this page.
 */
export function useLinkedItem(reveal: (id: string) => string | null) {
  const latest = useRef(reveal)
  useLayoutEffect(() => {
    latest.current = reveal
  })

  const [target, setTarget] = useState<{ id: string; behavior: ScrollBehavior } | null>(null)

  useEffect(() => {
    let seen = ''
    const follow = (behavior: ScrollBehavior) => {
      const asked = location.hash.slice(1)
      if (asked === seen) return
      seen = asked
      const id = asked && latest.current(asked)
      if (id) setTarget({ id, behavior })
    }
    const moved = () => follow('auto')
    follow('instant')
    // Next changes the address without a hashchange event, so browsers that report every change are asked for that too.
    const { navigation } = window as Window & { navigation?: EventTarget }
    window.addEventListener('hashchange', moved)
    navigation?.addEventListener('currententrychange', moved)
    return () => {
      window.removeEventListener('hashchange', moved)
      navigation?.removeEventListener('currententrychange', moved)
    }
  }, [])

  // Runs once the item is unfolded and in place.
  useEffect(() => {
    const item = target && document.getElementById(target.id)
    if (!item) return
    const go = () => {
      item.scrollIntoView({ behavior: target.behavior, block: 'start' })
      item.focus({ preventScroll: true })
      item.animate([{ backgroundColor: 'rgb(255 199 44 / .35)' }, { backgroundColor: 'rgb(255 199 44 / 0)' }], { duration: 1600, easing: 'ease-in' })
    }
    if (!item.closest('.fold')) return go()
    // Inside a fold it can't be reached or focused until the fold has opened.
    const opened = setTimeout(go, 300)
    return () => clearTimeout(opened)
  }, [target])
}

/** A plus that folds into a minus. */
export function Sign({ open }: { open: boolean }) {
  return (
    <span aria-hidden="true" className="relative block size-3.5 shrink-0">
      <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-current" />
      <span className={cn('absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-current transition-transform duration-[280ms]', open && 'scale-y-0')} />
    </span>
  )
}

/** Text whose first two lines always show. The rest unfolds without a jump. */
export function Teaser({ open, children }: { open: boolean; children: ReactNode }) {
  const [cut, setCut] = useState(!open)
  useEffect(() => {
    if (open) return setCut(false)
    // The dots come back once it has finished closing.
    const closed = setTimeout(() => setCut(true), 280)
    return () => clearTimeout(closed)
  }, [open])
  return (
    <div className="fold visible! opacity-100!" data-open={open}>
      <p className={cn('min-h-12 max-w-[44rem] leading-6', cut && !open && 'line-clamp-2')}>{children}</p>
    </div>
  )
}

/** Text with its source numbers, which stay beside the last word instead of starting a line alone. */
export function Cited({ text, numbers }: { text: string; numbers: number[] }) {
  if (!numbers.length) return text
  const end = text.trimEnd().lastIndexOf(' ') + 1
  return (
    <>
      {text.slice(0, end)}
      <span className="whitespace-nowrap">
        {text.slice(end).trimEnd()}
        <Cites numbers={numbers} />
      </span>
    </>
  )
}

/** One or two sentences at a time, so a dense summary can be read in steps. */
export function paragraphs(text: string): string[] {
  const result: string[] = []
  let room = false
  for (const sentence of splitSentences(text)) {
    const last = result.length - 1
    // The first stays alone: it says what the whole text is about.
    if (room && last > 0 && result[last].length + sentence.length < 260) {
      result[last] += ` ${sentence}`
      room = false
    } else {
      result.push(sentence)
      room = true
    }
  }
  return result
}

/** The page's parts, with the one being read marked. Desktop only: phones just scroll. */
export function Contents({ label, items }: { label: string; items: { id: string; title: string }[] }) {
  const [here, setHere] = useState(items[0]?.id ?? '')
  const ids = items.map((item) => item.id).join(' ')

  useEffect(() => {
    const heads = ids.split(' ').map((id) => document.getElementById(id)).filter((head) => head !== null)
    let frame = 0
    const look = () => {
      frame = 0
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4
      const passed = heads.filter((head) => head.getBoundingClientRect().top < innerHeight * 0.3)
      setHere((atEnd ? heads.at(-1) : (passed.at(-1) ?? heads[0]))?.id ?? '')
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(look)
    }
    look()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [ids])

  return (
    <nav aria-label={label} className="hidden lg:block print:hidden">
      <ul className="border-l border-line">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={here === item.id ? 'location' : undefined}
              className={cn(
                '-ml-px block border-l-3 py-2 pl-4 text-[0.9375rem] leading-snug hover:text-ink',
                here === item.id ? 'border-taxi text-ink' : 'border-transparent text-muted',
              )}
            >
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Shows and hides the rest of a long section in place. Paper gets all of it. */
export function More({ count, open, onToggle, children }: { count: number; open: boolean; onToggle: () => void; children: ReactNode }) {
  const { t } = useLocale()
  return (
    <>
      <div className="fold print:visible! print:grid-rows-[1fr]! print:opacity-100!" data-open={open}>
        <div>{children}</div>
      </div>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-12 w-full items-center gap-3 border-t border-line text-left hover:bg-mist print:hidden">
        <Sign open={open} />
        {open ? t('Ver menos', 'Show less') : t(`Ver ${count} más`, `Show ${count} more`)}
      </button>
    </>
  )
}
