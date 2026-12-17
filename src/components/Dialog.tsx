'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

import { cn } from '@/components/ui'

/** A picture of the dialog that fades out, since the real one is gone as soon as it closes. */
function fadeAway(dialog: HTMLDialogElement) {
  if (!dialog.open || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { left, top, width, height } = dialog.getBoundingClientRect()
  const ghost = document.createElement('div')
  ghost.append(...[...dialog.childNodes].map((node) => node.cloneNode(true)))
  ghost.querySelectorAll('[id], [name], [role]').forEach((node) => ['id', 'name', 'role'].forEach((key) => node.removeAttribute(key)))
  ghost.className = 'sheet-ghost overflow-hidden bg-white text-ink'
  ghost.inert = true
  Object.assign(ghost.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` })
  const scrolled = dialog.scrollTop
  queueMicrotask(() => {
    // Still there: React was only checking its effects, as it does in development.
    if (dialog.isConnected) return
    document.body.append(ghost)
    ghost.scrollTop = scrolled
    setTimeout(() => ghost.remove(), 180)
  })
}

/**
 * Mount it to open it: the browser's own modal dialog handles focus, the inert
 * background and Escape. Fills the screen on a phone.
 */
export function Dialog({
  titleId,
  focusId,
  onRequestClose,
  onClosed,
  className = 'sm:max-w-[36rem]',
  children,
}: {
  titleId: string
  /** Focused on opening. The first control if left out. */
  focusId?: string
  /** Escape or a click outside. May refuse, to protect unsaved changes. */
  onRequestClose: () => void
  /** The browser closed it on its own. */
  onClosed: () => void
  /** Its width from tablets up. */
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  // A layout effect, because its cleanup runs while the dialog is still on the page.
  useLayoutEffect(() => {
    const dialog = ref.current
    return () => {
      if (dialog) fadeAway(dialog)
    }
  }, [])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open) return
    const opener = document.activeElement as HTMLElement | null
    dialog.showModal()
    if (focusId) document.getElementById(focusId)?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      dialog.close()
      // It may have scrolled out of view since. The page stays where the reader left it.
      opener?.focus({ preventScroll: true })
    }
    // Only where the focus starts matters, so later changes are ignored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file picker's own "cancel" event bubbles up to here.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onRequestClose()
      }}
      // A browser may force the dialog shut on a repeated Escape. A late event
      // from an earlier close must not shut a dialog that is open again.
      onClose={() => {
        if (!ref.current?.open) onClosed()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onRequestClose()
      }}
      className={cn('m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-white text-ink backdrop:bg-night/60 sm:m-auto sm:h-fit sm:max-h-[92dvh]', className)}
    >
      {children}
    </dialog>
  )
}
