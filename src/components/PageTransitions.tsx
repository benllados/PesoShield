'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef } from 'react'

/** The old page stays frozen while the next one gets ready, so never wait longer than this. */
const MAX_WAIT = 700

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Blends one page into the next when a link is followed. Browsers without view
 * transitions, and people who ask for less motion, get an ordinary page change.
 */
export function PageTransitions() {
  const router = useRouter()
  const pathname = usePathname()
  const first = useRef<string | null>(pathname)
  const arrived = useRef<(() => void) | null>(null)

  useBeforePaint(() => {
    // The first page shows at once. Only the ones after it fade in.
    if (first.current === pathname) return
    first.current = null
    document.documentElement.dataset.moved = ''
    if (!arrived.current) return
    // The blend already fades the page in; its own fade on top would dip to white.
    document.querySelector('main > .arrive')?.getAnimations().forEach((animation) => animation.finish())
    arrived.current()
    arrived.current = null
  }, [pathname])

  useEffect(() => {
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element).closest?.('a')
      if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return
      if (link.pathname === location.pathname) return
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return

      // Taking the click here makes Next's own link handler leave it alone.
      event.preventDefault()
      const { pathname, search, hash } = link
      const transition = document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            arrived.current = resolve
            setTimeout(resolve, MAX_WAIT)
            router.push(pathname + search + hash)
          }),
      )
      // Following another link cuts the blend short, which is not a failure.
      transition.ready.catch(() => {})
      transition.finished.catch(() => {})
    }
    document.addEventListener('click', follow, true)
    return () => document.removeEventListener('click', follow, true)
  }, [router])

  return null
}
