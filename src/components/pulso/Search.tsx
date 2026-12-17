'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { Dialog } from '@/components/Dialog'
import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'

import { AskForm } from './AskForm'

/** Every button on the page, in order. One listener serves them all, and the first that shows answers. */
const buttons = new Map<HTMLButtonElement, () => void>()

function listen(event: KeyboardEvent) {
  const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey
  const palette = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
  if (event.defaultPrevented || !(slash || palette)) return
  if (slash && (event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return
  if (document.querySelector('dialog[open]')) return palette ? event.preventDefault() : undefined

  // A field already on screen is used where it is. Otherwise the search comes to the reader, who keeps their place.
  const field = [...document.querySelectorAll<HTMLElement>('[data-pulso-field]')].find((element) => {
    const { top, bottom } = element.getBoundingClientRect()
    return top > 0 && bottom < innerHeight
  })
  const open = [...buttons].find(([button]) => button.offsetParent)?.[1] ?? [...buttons.values()][0]
  if (!field && !open) return
  event.preventDefault()
  if (field) {
    field.focus()
    field.click()
  } else open?.()
}

/** Opens the search from any Pulso page. So do "/" and Cmd or Ctrl+K. */
export function SearchButton({ className }: { className?: string }) {
  const { t } = useLocale()
  const pathname = usePathname()
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const button = ref.current
    if (!button) return
    if (!buttons.size) addEventListener('keydown', listen)
    buttons.set(button, () => setOpen(true))
    return () => {
      buttons.delete(button)
      if (!buttons.size) removeEventListener('keydown', listen)
    }
  }, [])

  // The back button, or a result that opened another page.
  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="/ Meta+K Control+K"
        onClick={() => setOpen(true)}
        className={cn('inline-flex min-h-11 items-center justify-between gap-8 rounded-control border border-current/40 px-3.5 hover:border-current', className)}
      >
        {t('Buscar', 'Search')}
        <kbd aria-hidden="true" className="hidden font-sans text-sm font-normal opacity-75 lg:inline">
          /
        </kbd>
      </button>
      {open ? <SearchDialog onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** On the body, so a header that hides its button on some screens doesn't hide this too. */
function SearchDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLocale()
  return createPortal(
    <Dialog titleId="pulso-search-title" focusId="pulso-search" onRequestClose={onClose} onClosed={onClose} className="sm:max-w-[46rem]">
      {/* One height whatever it holds, so the field stays put while results come and go. */}
      <div className="pulso flex min-h-full flex-col p-5 sm:h-[min(42rem,92dvh)] sm:min-h-0 sm:overflow-y-auto sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id="pulso-search-title" className="text-xl">
            {t('Buscar en Pulso', 'Search Pulso')}
          </h2>
          <button type="button" onClick={onClose} className="link -mr-2 min-h-11 px-2 text-[0.9375rem]">
            {t('Cerrar', 'Close')}
          </button>
        </div>
        <AskForm tone="light" id="pulso-search" inline onLeave={onClose} />
      </div>
    </Dialog>,
    document.body,
  )
}
