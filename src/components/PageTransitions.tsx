'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react'

/** The old page stays frozen while the next one gets ready, so never wait longer than this. */
const MAX_WAIT = 700
/** After this long, "Cargando…" says more than a page that doesn't move. */
const PLACEHOLDER_WAIT = 400

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** Ends the wait once the next page is in place. */
let arrived: (() => void) | null = null

const canBlend = () => 'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches

/** Crossfades to whatever `change` navigates to: `blend(() => router.push(path))`. Without support it simply goes. */
export function blend(change: () => void) {
  if (!canBlend()) return change()
  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        arrived = resolve
        setTimeout(resolve, MAX_WAIT)
        change()
      }),
  )
  // Following another link cuts the blend short, which is not a failure.
  transition.ready.catch(() => {})
  transition.finished.catch(() => {})
}

/**
 * Blends one page into the next when a link is followed, and one list into the
 * next when a filter changes only the query. Browsers without view transitions,
 * and people who ask for less motion, get an ordinary change.
 */
export function PageTransitions() {
  // Reading the query would otherwise keep every page from being prerendered.
  return (
    <Suspense fallback={null}>
      <Blend />
    </Suspense>
  )
}

function Blend() {
  const router = useRouter()
  const pathname = usePathname()
  const query = useSearchParams().toString()
  const shown = useRef(pathname)
  const toTop = useRef(false)

  useBeforePaint(() => {
    // The first page shows at once. Only the ones after it fade in.
    if (shown.current !== pathname) document.documentElement.dataset.moved = ''
    shown.current = pathname
    if (!arrived) return
    const arrive = () => {
      // Next leaves a page that is scrolled only a little where it was, half under the header.
      if (toTop.current) scrollTo({ top: 0, behavior: 'instant' })
      toTop.current = false
      // The blend already fades all of it in; a second fade on top would dip to white.
      for (const part of document.querySelectorAll('main > .arrive, main .appear, main .appear-each > *'))
        part.getAnimations().forEach((animation) => animation.finish())
      arrived?.()
      arrived = null
    }
    const main = document.getElementById('contenido')
    const loading = () => main?.querySelector('.pulso-loading')
    if (!main || !loading()) return arrive()

    // Most pages are a moment behind their placeholder. Waiting for them makes one change instead of two.
    const stop = () => {
      observer.disconnect()
      clearTimeout(timer)
    }
    const end = () => {
      stop()
      arrive()
    }
    const observer = new MutationObserver(() => {
      if (!loading()) end()
    })
    observer.observe(main, { childList: true, subtree: true })
    const timer = setTimeout(end, PLACEHOLDER_WAIT)
    return stop
  }, [pathname, query])

  useEffect(() => {
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element).closest?.('a')
      if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return
      const samePage = link.pathname === location.pathname
      if ((samePage && link.search === location.search) || !canBlend()) return

      // Taking the click here makes Next's own link handler leave it alone.
      event.preventDefault()
      const { pathname, search, hash } = link
      // A filter inside the page keeps the reader's place. A tab in the header starts from the top.
      const scroll = !(samePage && !hash && link.closest('main'))
      toTop.current = scroll && !hash
      blend(() => router.push(pathname + search + hash, { scroll }))
    }
    document.addEventListener('click', follow, true)
    return () => document.removeEventListener('click', follow, true)
  }, [router])

  return null
}
