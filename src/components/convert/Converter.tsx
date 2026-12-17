'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { PageHead } from '@/components/PageHead'
import { AmountInput, Segmented } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { convert, type Have } from '@/lib/convert'
import type { RateDisplay, RateHistoryPoint, RateSeries } from '@/lib/fetch-rates'
import { isStale } from '@/lib/format'
import { useLocale, usePageTitle } from '@/lib/locale'
import { RATE_NAMES, movementTitle } from '@/lib/names'
import { valueOn, type Reading, type Series } from '@/lib/series'
import { getTransactions } from '@/lib/transactions'
import type { Transaction } from '@/lib/types'
import { useSeries } from '@/lib/use-series'

import { RateHistory } from './RateHistory'

const DAILY: Record<string, RateSeries> = { oficial: 'Oficial', bolsa: 'MEP', blue: 'Blue' }

const START: Record<Have, number> = { USD: 500, ARS: 500_000 }

export function Converter({
  rates,
  history,
}: {
  rates: RateDisplay[]
  history: RateHistoryPoint[]
}) {
  const { t, f, lang } = useLocale()
  usePageTitle('Convertir', 'Convert')
  const [have, setHave] = useState<Have>('USD')
  const [amount, setAmount] = useState(START.USD)
  /** Opened from Mi mes: a payment that came in on a known day. */
  const [income, setIncome] = useState<Transaction | null>(null)
  const [when, setWhen] = useState<'then' | 'today'>('then')
  const { status } = useAccount()
  const mep = useSeries('mep', income !== null)

  useEffect(() => {
    if (status === 'loading' || status === 'error') return
    const id = new URLSearchParams(window.location.search).get('ingreso')
    const found = id ? getTransactions().find((tx) => tx.id === id && tx.type === 'ingreso') : undefined
    if (!found) return setIncome(null)
    setIncome(found)
    setHave('ARS')
    setAmount(found.amount)
    setWhen('then')
  }, [status])

  /** Daily prices are published as one selling price, which is what buying dollars cost. */
  const past = income && when === 'then' && have === 'ARS' ? income.date : null
  function rateThen(type: string, day: string): Reading | null {
    const source = DAILY[type]
    const series: Series =
      source === 'MEP' && mep ? mep : history.filter((point) => point.source === source).map((point) => [point.date, point.sell])
    return valueOn(series, day)
  }

  // Legal rates first, in the same order as the home page.
  const results = ['oficial', 'bolsa', 'blue']
    .map((type) => rates.find((rate) => rate.type === type))
    .filter((rate): rate is RateDisplay => rate !== undefined && rate.buy > 0 && rate.sell > 0)
    .map((rate) => ({ rate, total: convert(amount, have, rate) }))
  const updatedAt = results[0]?.rate.updatedAt

  const notes: Record<string, string> = {
    oficial: t('Banco Nación', 'Banco Nación'),
    bolsa: t('Legal, por un banco o bróker', 'Legal, through a bank or broker'),
    blue: t('Informal, solo de referencia', 'Informal, for reference only'),
  }

  return (
    <>
      <PageHead footage="convertir" title={t('Convertir', 'Convert')} />

      <section className="bg-taxi">
        <div className="wrap grid gap-x-16 gap-y-7 py-9 md:grid-cols-2 md:items-end md:py-12">
          <Segmented
            label={t('Tengo', 'I have')}
            value={have}
            onChange={(next) => {
              setHave(next)
              setAmount(START[next])
            }}
            options={[
              { value: 'USD', label: t('Dólares', 'Dollars') },
              { value: 'ARS', label: 'Pesos' },
            ]}
          />
          <div>
            <label htmlFor="monto" className="mb-1 block text-base">
              {have === 'USD' ? t('Monto en dólares', 'Amount in dollars') : t('Monto en pesos', 'Amount in pesos')}
            </label>
            <AmountInput id="monto" currency={have} value={amount} onChange={setAmount} />
          </div>
        </div>
      </section>

      {income ? (
        <section className="bg-mist">
          <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-5 py-8">
            <div>
              <p className="text-xl">
                {t(
                  `${movementTitle(income, lang) || 'Ingreso'}: ${f.ars(income.amount, 2)}, del ${f.date(income.date)}.`,
                  `${movementTitle(income, lang) || 'Income'}: ${f.ars(income.amount, 2)}, on ${f.date(income.date)}.`,
                )}
              </p>
              <Link href="/mi-mes" className="link inline-flex min-h-11 items-center text-base">
                {t('Volver a Mi mes', 'Back to My month')}
              </Link>
            </div>
            {have === 'ARS' ? (
              <Segmented
                label={t('Cotización', 'Rate')}
                value={when}
                onChange={setWhen}
                options={[
                  { value: 'then', label: t('Del día que cobraste', 'On the day you were paid') },
                  { value: 'today', label: t('De hoy', 'Today') },
                ]}
              />
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="wrap py-14 md:py-20">
        <h2 className="mb-6 text-2xl">
          {past
            ? t(`En dólares, el ${f.date(past)}`, `In dollars, on ${f.date(past)}`)
            : have === 'USD' ? t('Recibís en pesos', 'You receive in pesos') : t('Recibís en dólares', 'You receive in dollars')}
        </h2>
        {past ? (
          <>
            <ul className="rows" aria-live="polite">
              {['oficial', 'bolsa', 'blue'].map((type) => {
                const rate = rateThen(type, past)
                const waiting = type === 'bolsa' && mep === undefined
                return (
                  <li key={type} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5">
                    <div>
                      <p className="text-xl">{RATE_NAMES[type][lang]}</p>
                      <p className="text-base text-muted">
                        {waiting
                          ? t('Buscando la cotización…', 'Getting the rate…')
                          : rate
                            ? t(`${f.ars(rate.value, 2)} por dólar, cotización del ${f.date(rate.date)}`, `${f.ars(rate.value, 2)} per dollar, rate from ${f.date(rate.date)}`)
                            : t('No tenemos la cotización de ese día.', 'We don’t have the rate for that day.')}
                      </p>
                    </div>
                    {rate ? (
                      <p className="figure text-[clamp(1.875rem,4vw,3.25rem)] leading-tight">
                        {f.usd(convert(amount, 'ARS', { buy: rate.value, sell: rate.value }), 2)}
                      </p>
                    ) : null}
                  </li>
                )
              })}
            </ul>
            <p className="mt-5 text-base text-muted">
              {t(
                'Precio de venta de ese día, o del último día hábil anterior. Fuentes: ArgentinaDatos (MEP) y Bluelytics. No incluye comisiones ni impuestos.',
                'Selling price that day, or the last business day before it. Sources: ArgentinaDatos (MEP) and Bluelytics. Excludes fees and taxes.',
              )}
            </p>
          </>
        ) : results.length > 0 ? (
          <ul className="rows" aria-live="polite">
            {results.map(({ rate, total }) => (
              <li key={rate.type} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5">
                <div>
                  <p className="text-xl">{RATE_NAMES[rate.type][lang]}</p>
                  <p className="text-base text-muted">
                    {notes[rate.type]}. {f.ars(have === 'USD' ? rate.buy : rate.sell, 2)}{' '}
                    {t('por dólar', 'per dollar')}
                  </p>
                </div>
                <p className="figure text-[clamp(1.875rem,4vw,3.25rem)] leading-tight">
                  {have === 'USD' ? f.ars(total) : f.usd(total, 2)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">
            {t('No pudimos traer las cotizaciones. Probá recargar en unos minutos.', 'Rates are unavailable. Try reloading in a few minutes.')}
          </p>
        )}
        {updatedAt && !past ? (
          <p className="mt-5 text-base text-muted">
            {isStale(updatedAt) ? t('Último valor disponible: ', 'Last available value: ') : t('Actualizado: ', 'Updated: ')}
            {f.dateTime(updatedAt)}. {t('Fuente: ', 'Source: ')}
            {results[0].rate.source === 'dolarapi' ? 'DolarAPI' : 'Bluelytics'}.{' '}
            {t('No incluye comisiones ni impuestos.', 'Excludes fees and taxes.')}
          </p>
        ) : null}
      </section>

      <RateHistory history={history} />
    </>
  )
}
