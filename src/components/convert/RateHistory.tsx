'use client'

import { useMemo, useState } from 'react'

import { Segmented } from '@/components/ui'
import type { RateHistoryPoint, RateSeries } from '@/lib/fetch-rates'
import { useLocale } from '@/lib/locale'

const W = 1000
const H = 320

export function RateHistory({ history }: { history: RateHistoryPoint[] }) {
  const { t, f } = useLocale()
  const [series, setSeries] = useState<RateSeries>('MEP')
  const [days, setDays] = useState(90)

  const points = useMemo(() => {
    const own = history.filter((point) => point.source === series)
    const last = own.at(-1)
    if (!last) return []
    const from = new Date(new Date(`${last.date}T12:00:00Z`).getTime() - days * 86_400_000)
      .toISOString()
      .slice(0, 10)
    return own.filter((point) => point.date >= from)
  }, [history, series, days])

  const first = points[0]
  const last = points.at(-1)
  const values = points.map((point) => point.sell)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const path = points
    .map((point, index) => {
      const x = (index / Math.max(1, points.length - 1)) * W
      const y = H - 10 - ((point.sell - min) / (max - min || 1)) * (H - 20)
      return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join('')

  const change = first && last ? last.sell / first.sell - 1 : 0

  return (
    <section className="bg-mist">
      <div className="wrap band">
        <h2 className="title">{t('Cómo se movió el dólar', 'How the dollar moved')}</h2>
        <div className="my-8 flex flex-wrap gap-x-10 gap-y-5">
          <Segmented
            label={t('Cotización', 'Rate')}
            value={series}
            onChange={setSeries}
            options={[
              { value: 'MEP', label: 'MEP' },
              { value: 'Blue', label: 'Blue' },
              { value: 'Oficial', label: t('Oficial', 'Official') },
            ]}
          />
          <Segmented
            label={t('Período', 'Period')}
            value={days}
            onChange={setDays}
            options={[
              { value: 30, label: t('30 días', '30 days') },
              { value: 90, label: t('90 días', '90 days') },
              { value: 365, label: t('1 año', '1 year') },
            ]}
          />
        </div>

        {first && last && points.length > 1 ? (
          <>
            <p aria-live="polite" className="max-w-[44rem] text-xl">
              {change >= 0 ? t('Subió', 'Up') : t('Bajó', 'Down')} {f.percent(Math.abs(change), 1)}:{' '}
              {t('de', 'from')} {f.ars(first.sell)} ({f.day(first.date)}) {t('a', 'to')} {f.ars(last.sell)} (
              {f.day(last.date)}).
            </p>
            <div className="mt-8 grid grid-cols-[auto_1fr] gap-x-4 text-base text-muted">
              <div aria-hidden="true" className="flex flex-col justify-between text-right">
                <span>{f.number(max)}</span>
                <span>{f.number(min)}</span>
              </div>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                className="h-60 w-full border-y border-line md:h-80"
              >
                <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
              </svg>
              <span />
              <div aria-hidden="true" className="mt-2 flex justify-between">
                <span>{f.day(first.date)}</span>
                <span>{f.day(last.date)}</span>
              </div>
            </div>
            <details className="mt-6">
              <summary className="link py-2 text-base">{t('Ver los datos', 'See the data')}</summary>
              <div className="mt-3 max-h-80 overflow-y-auto bg-white px-5" tabIndex={0} role="region" aria-label={t('Datos', 'Data')}>
                <table className="w-full text-base">
                  <thead>
                    <tr className="text-muted">
                      <th className="py-3 text-left font-normal">{t('Fecha', 'Date')}</th>
                      <th className="py-3 text-right font-normal">{t('Precio de venta', 'Selling price')}</th>
                    </tr>
                  </thead>
                  <tbody className="rows">
                    {[...points].reverse().map((point) => (
                      <tr key={point.date}>
                        <td className="py-2">{f.date(point.date)}</td>
                        <td className="figure py-2 text-right">{f.ars(point.sell, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        ) : (
          <p role="status">{t(
              'No pudimos traer esta cotización. Probá con otra o recargá en unos minutos.',
              'This rate is unavailable. Try another one, or reload in a few minutes.',
            )}</p>
        )}
        <p className="mt-6 text-base text-muted">
          {t('Precio de venta. Fuente: ', 'Selling price. Source: ')}
          {series === 'MEP' ? 'ArgentinaDatos' : 'Bluelytics'}.{' '}
          {t(
            'Es un valor por día y puede diferir del precio actual de arriba.',
            'One value per day, which can differ from the current price above.',
          )}
        </p>
      </div>
    </section>
  )
}
