'use client'

import { useEffect, useRef } from 'react'

import { cn } from '@/components/ui'

/**
 * Silent, decorative footage of Buenos Aires that fills its parent and loops. It
 * plays only while it is on screen. Visitors who ask for less motion or less data
 * get its first frame as a still.
 */
export function BackgroundVideo({
  name,
  tall = false,
  className,
}: {
  /** File name in /public/media, without the extension: an .mp4 and its first frame as a .jpg. */
  name: string
  /** Use the separate vertical cut on phones. */
  tall?: boolean
  className?: string
}) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
    const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const update = () => {
      if (visible && !lessMotion.matches && !connection?.saveData) video.play().catch(() => {})
      else video.pause()
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    observer.observe(video)
    lessMotion.addEventListener('change', update)
    return () => {
      observer.disconnect()
      lessMotion.removeEventListener('change', update)
    }
  }, [])

  return (
    <div aria-hidden="true" className={cn('absolute inset-0 overflow-hidden bg-night', className)}>
      <picture>
        {tall ? <source media="(max-width: 767px)" srcSet={`/media/${name}-tall.jpg`} /> : null}
        <img src={`/media/${name}.jpg`} alt="" className="absolute inset-0 size-full object-cover" />
      </picture>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        tabIndex={-1}
        className="absolute inset-0 size-full object-cover motion-reduce:hidden"
      >
        {tall ? <source src={`/media/${name}-tall.mp4`} type="video/mp4" media="(max-width: 767px)" /> : null}
        <source src={`/media/${name}.mp4`} type="video/mp4" />
      </video>
    </div>
  )
}
