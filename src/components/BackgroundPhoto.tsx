import { cn } from '@/components/ui'

/** Decorative photo that fills its parent and drifts slowly. Still for visitors who ask for less motion. */
export function BackgroundPhoto({
  name,
  tall = false,
  className,
}: {
  /** File name in /public/media, without the extension. Credited in `src/data/photos.ts`. */
  name: string
  /** Use the separate vertical cut on phones. */
  tall?: boolean
  className?: string
}) {
  return (
    <div aria-hidden="true" className={cn('absolute inset-0 overflow-hidden bg-night', className)}>
      <picture>
        {tall ? <source media="(max-width: 767px)" srcSet={`/media/${name}-tall.jpg`} /> : null}
        <img src={`/media/${name}.jpg`} alt="" className="drift absolute inset-0 size-full object-cover" />
      </picture>
    </div>
  )
}
