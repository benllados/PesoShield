'use client'

import { useEffect, useRef, useState } from 'react'

import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Depth } from '@/lib/pulso/contract'

export type Tone = 'dark' | 'light'

/** Says how long it has been and how long it usually takes. Nobody knows the percentage. */
export function Waiting({ question, depth, tone, since }: { question: string; depth: Depth; tone: Tone; since?: string }) {
  const { t } = useLocale()
  const ref = useRef<HTMLHeadingElement>(null)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    const started = Math.min(Date.now(), since ? Date.parse(since) : Infinity)
    const count = () => setSeconds(Math.floor((Date.now() - started) / 1000))
    count()
    const timer = setInterval(count, 1000)
    return () => clearInterval(timer)
  }, [since])

  const late = seconds >= (depth === 'deep' ? 60 : 12)
  const quiet = tone === 'dark' ? 'text-white/80' : 'text-muted'
  return (
    <div className={cn('appear text-left', tone === 'dark' ? 'text-white' : 'text-ink')}>
      <h2 ref={ref} tabIndex={-1} className="text-sm tracking-normal shadow-none outline-none">
        <span className={quiet}>{t('Buscando y leyendo fuentes', 'Searching and reading sources')}</span>
      </h2>
      <p className="mt-2 max-w-[44rem] text-[clamp(1.25rem,2.2vw,1.625rem)] leading-snug tracking-[-0.01em] wrap-anywhere">{question}</p>
      {/* Only says that it is still going. It moves the same from start to end, so it can't pass for progress. */}
      <style href="pulso-waiting" precedence="default">
        {'@keyframes pulso-waiting{from{translate:-100% 0}to{translate:400% 0}}'}
      </style>
      <div aria-hidden="true" className={cn('mt-5 h-0.5 overflow-hidden', tone === 'dark' ? 'bg-white/25' : 'bg-line')}>
        <div className={cn('h-full w-1/4 animate-[pulso-waiting_2.4s_var(--ease-change)_infinite]', tone === 'dark' ? 'bg-white' : 'bg-ink')} />
      </div>
      <div className={cn('mt-3 flex justify-between gap-6 text-[0.9375rem]', quiet)}>
        <p role="status">
          {late
            ? t('Está tardando más de lo habitual. Seguimos esperando.', 'It’s taking longer than usual. Still waiting.')
            : depth === 'deep'
              ? t('Una búsqueda profunda puede tardar hasta un minuto.', 'A deep search can take up to a minute.')
              : t('Suele tardar entre 4 y 10 segundos.', 'It usually takes 4 to 10 seconds.')}
        </p>
        {/* Silent for screen readers: a number every second would drown out the rest. */}
        <p aria-hidden="true" className="shrink-0 tabular-nums">
          {seconds} s
        </p>
      </div>
    </div>
  )
}
