'use client'

import { useEffect, useRef } from 'react'

/** Fades an element in when `value` changes, without rebuilding what is inside it. */
export function useFade<T extends HTMLElement>(value: unknown) {
  const ref = useRef<T>(null)
  const shown = useRef(value)
  useEffect(() => {
    if (shown.current === value) return
    shown.current = value
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    ref.current?.animate({ opacity: [0.15, 1] }, { duration: 320, easing: 'ease-out' })
  }, [value])
  return ref
}
