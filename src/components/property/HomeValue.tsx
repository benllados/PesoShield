'use client'

import type { ReactNode } from 'react'

import { ExternalLink } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Estimate, Property, RateOn, Valuation } from '@/lib/property/contract'
import { PROVISIONAL_FROM, benchmarksFor, estimate, findSeries, latestValuation } from '@/lib/property/property'

import { quarterName } from './words'

/** The estimate and how it was reached, or the last value entered and why there is no estimate. */
export function HomeValue({ property, rateOn, today }: { property: Property; rateOn: RateOn; today: string }) {
  const result = estimate(property, rateOn, today)
  // Valued in the last published quarter: no change to apply, so it is still the person's own number.
  if (result.ok && result.estimate.from.period !== result.estimate.to.period) {
    return <Estimated property={property} estimate={result.estimate} rateOn={rateOn} today={today} />
  }
  return (
    <LastEntered
      property={property}
      reason={result.ok ? 'same-quarter' : result.reason}
      rateOn={rateOn}
      today={today}
    />
  )
}

function useWords() {
  const { t, f } = useLocale()
  return {
    /** "Subió 11,8%" */
    change(value: number) {
      const size = f.percent(Math.abs(value), 1)
      if (Math.abs(value) < 0.0005) return t('Casi no cambió', 'Almost no change')
      return value > 0 ? t(`Subió ${size}`, `Up ${size}`) : t(`Bajó ${size}`, `Down ${size}`)
    },
    /** "$ 1.665,10 por dólar (15 dic 2026)" */
    rate: (rate: { date: string; value: number }) =>
      t(`${f.money(rate.value, 'ARS')} por dólar (${f.date(rate.date)})`, `${f.money(rate.value, 'ARS')} per dollar (${f.date(rate.date)})`),
  }
}

function Estimated({
  property,
  estimate: { series, start, startInSeriesCurrency, startRate, from, to, change, value },
  rateOn,
  today,
}: {
  property: Property
  estimate: Estimate
  rateOn: RateOn
  today: string
}) {
  const { t, f, lang } = useLocale()
  const words = useWords()
  const rate = rateOn(today)
  const inPesos = rate ? f.ars(value * rate.value) : null
  const inDollars = f.usd(value)
  const pesosFirst = start.currency === 'ARS' && inPesos !== null
  const caution = benchmarksFor(property).find((option) => option.series.id === series.id)?.caution
  const asking = series.priceType === 'asking'

  return (
    <>
      <div className="bg-taxi p-5 sm:p-8">
        <p>{t('Valor estimado', 'Estimated value')}</p>
        <Amount>{pesosFirst ? inPesos : inDollars}</Amount>
        <p className="mt-1 text-base">
          {t(`Con precios hasta ${f.month(to.end.slice(0, 7))}`, `Using prices up to ${f.month(to.end.slice(0, 7))}`)}
        </p>
      </div>

      <dl className="rows mt-6">
        <Row label={t('Punto de partida', 'Starting point')}>
          <Entered valuation={start} />
          {startRate ? (
            <p className="text-base text-muted">
              {t(
                `Eran ${f.usd(startInSeriesCurrency)}, a ${words.rate(startRate)}.`,
                `That was ${f.usd(startInSeriesCurrency)}, at ${words.rate(startRate)}.`,
              )}
            </p>
          ) : null}
        </Row>
        <Row label={t('Cambio de los precios, en dólares', 'Change in prices, in dollars')}>
          <p>{words.change(change)}</p>
          <p className="text-base text-muted">
            {t(
              `Del trimestre ${quarterName(from.period, f, t)} al trimestre ${quarterName(to.period, f, t)}.`,
              `From ${quarterName(from.period, f, t)} to ${quarterName(to.period, f, t)}.`,
            )}
          </p>
        </Row>
        {startRate && rate ? (
          <Row label={t('Cambio del dólar, en pesos', 'Change in the dollar, in pesos')}>
            <p>{words.change(rate.value / startRate.value - 1)}</p>
            <p className="text-base text-muted">
              {t(
                'Cambia el número en pesos. No quiere decir que la propiedad valga más o menos en dólares.',
                'This changes the number in pesos. It does not mean the home is worth more or less in dollars.',
              )}
            </p>
          </Row>
        ) : null}
        <Row label={pesosFirst ? t('En dólares', 'In dollars') : t('En pesos', 'In pesos')}>
          {rate ? (
            <>
              <p className="break-words">{pesosFirst ? inDollars : inPesos}</p>
              <p className="text-base text-muted">{t(`A ${words.rate(rate)}.`, `At ${words.rate(rate)}.`)}</p>
            </>
          ) : (
            <NoRateToday />
          )}
        </Row>
        <Row label={t('Precios que usamos', 'Prices we use')}>
          <p className="text-base">{series.coverage[lang]}</p>
          <p className="text-base">
            {asking
              ? t(
                  'Son precios de avisos en dólares, no de ventas cerradas. Es un promedio de avisos, no una tasación de tu propiedad.',
                  'These are asking prices in dollars, not completed sales. It is an average of listings, not an appraisal of your home.',
                )
              : t(
                  `Son precios de ventas cerradas, en ${series.currency === 'USD' ? 'dólares' : 'pesos'}. Es un promedio, no una tasación de tu propiedad.`,
                  `These are completed sale prices, in ${series.currency === 'USD' ? 'dollars' : 'pesos'}. It is an average, not an appraisal of your home.`,
                )}
          </p>
          {caution ? <p className="mt-2 text-base font-medium">{caution[lang]}</p> : null}
          <p className="mt-2 text-base text-muted">
            {to.period >= PROVISIONAL_FROM
              ? t('Los datos desde 2025 son provisorios y pueden corregirse. ', 'Figures from 2025 on are provisional and may be revised. ')
              : null}
            {t('Fuente', 'Source')}: <ExternalLink href={series.source.url}>{series.source.name}</ExternalLink>.{' '}
            {t(`Consultada el ${f.date(series.retrievedOn)}.`, `Checked on ${f.date(series.retrievedOn)}.`)}
          </p>
        </Row>
      </dl>
    </>
  )
}

type Reason = 'no-benchmark' | 'too-recent' | 'not-covered' | 'no-rate' | 'same-quarter'

function LastEntered({
  property,
  reason,
  rateOn,
  today,
}: {
  property: Property
  reason: Reason
  rateOn: RateOn
  today: string
}) {
  const { t, f } = useLocale()
  const words = useWords()
  const last = latestValuation(property)
  const inPesos = last.currency === 'ARS'
  // Pesos of an old day are worth that day's dollars; dollars can be read in today's pesos.
  const rate = rateOn(inPesos ? last.date : today)

  return (
    <>
      <p>{t('Último valor cargado', 'Last value entered')}</p>
      <Amount>{f.money(last.amount, last.currency)}</Amount>
      <p className="mt-2 break-words text-base text-muted">
        {f.date(last.date)}
        {last.source ? `. ${last.source}` : ''}
      </p>
      <p className="mt-6 max-w-[38rem]">
        <WhyNot property={property} reason={reason} valuation={last} />
      </p>
      {rate || !inPesos ? (
        <dl className="rows mt-6">
          <Row label={inPesos ? t('Esos pesos, en dólares de ese día', 'Those pesos, in dollars that day') : t('Esos dólares, en pesos de hoy', 'Those dollars, in today’s pesos')}>
            {rate ? (
              <>
                <p className="break-words">{inPesos ? f.usd(last.amount / rate.value) : f.ars(last.amount * rate.value)}</p>
                <p className="text-base text-muted">{t(`A ${words.rate(rate)}.`, `At ${words.rate(rate)}.`)}</p>
              </>
            ) : (
              <NoRateToday />
            )}
          </Row>
        </dl>
      ) : null}
    </>
  )
}

function WhyNot({ property, reason, valuation }: { property: Property; reason: Reason; valuation: Valuation }) {
  const { t, f } = useLocale()
  const points = findSeries(property.benchmark)?.points ?? []
  const first = points[0]
  const last = points.at(-1)

  if (reason === 'no-benchmark') {
    return benchmarksFor(property).length === 0
      ? t(
          'No estimamos cuánto vale hoy porque no hay datos confiables de precios para este lugar y tipo de propiedad.',
          'We don’t estimate what it is worth today because there is no reliable price data for this place and kind of property.',
        )
      : t(
          'Elegiste usar solo tus valores, así que no estimamos cuánto vale hoy. Podés cambiarlo en “Editar datos”.',
          'You chose to use only your values, so we don’t estimate what it is worth today. You can change this in “Edit details”.',
        )
  }
  if (reason === 'no-rate') {
    return t(
      `No podemos estimar cuánto vale hoy: los precios están en dólares y no tenemos el valor del dólar del ${f.date(valuation.date)}. Si sabés cuánto era en dólares, editá el valor.`,
      `We can’t estimate what it is worth today: the prices are in dollars and we don’t have the dollar rate for ${f.date(valuation.date)}. If you know the amount in dollars, edit the value.`,
    )
  }
  if (reason === 'not-covered' && first && valuation.date < first.end) {
    return t(
      `No podemos estimar cuánto vale hoy: los datos de precios empiezan en el trimestre ${quarterName(first.period, f, t)} y este valor es anterior. Si tenés uno más nuevo, agregalo.`,
      `We can’t estimate what it is worth today: the price data starts in ${quarterName(first.period, f, t)} and this value is older. If you have a newer one, add it.`,
    )
  }
  if (reason === 'not-covered' || !last) {
    return t(
      'No podemos estimar cuánto vale hoy: no hay datos de precios publicados para la fecha de este valor.',
      'We can’t estimate what it is worth today: no price data was published for the date of this value.',
    )
  }
  return t(
    `Todavía no hay datos de precios más nuevos que este valor. Los últimos son del trimestre ${quarterName(last.period, f, t)}.`,
    `There is no price data newer than this value yet. The latest is for ${quarterName(last.period, f, t)}.`,
  )
}

function Entered({ valuation }: { valuation: Valuation }) {
  const { t, f } = useLocale()
  return (
    <>
      <p className="break-words">{f.money(valuation.amount, valuation.currency)}</p>
      <p className="break-words text-base text-muted">
        {t(`El valor que cargaste del ${f.date(valuation.date)}. `, `The value you entered for ${f.date(valuation.date)}. `)}
        {valuation.source
          ? t(`De dónde salió: ${valuation.source}`, `Where it came from: ${valuation.source}`)
          : t('No anotaste de dónde salió.', 'You did not note where it came from.')}
      </p>
    </>
  )
}

function NoRateToday() {
  const { t } = useLocale()
  return <p className="text-base">{t('No tenemos el valor del dólar de hoy.', 'We don’t have today’s dollar rate.')}</p>
}

function Amount({ children }: { children: ReactNode }) {
  return (
    <p className="figure text-[clamp(1.875rem,6vw,4.5rem)] leading-tight [overflow-wrap:anywhere]">{children}</p>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-1 py-4 md:grid-cols-[16rem_1fr]">
      <dt className="text-base text-muted">{label}</dt>
      <dd className="min-w-0 max-w-[42rem]">{children}</dd>
    </div>
  )
}
