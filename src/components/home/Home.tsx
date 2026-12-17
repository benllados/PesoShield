'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

import { BackgroundVideo } from '@/components/BackgroundVideo'
import { AmountInput, Bar, ButtonLink, ExternalLink, cn } from '@/components/ui'
import { COUNTRY_NAMES } from '@/data/pulso/catalog'
import { RESEARCH } from '@/data/research'
import history from '@/data/savings-history.json'
import { useAccount } from '@/lib/account'
import { getMonthTotals, getPlannedBudget } from '@/lib/budget'
import type { RateReadings } from '@/lib/fetch-payout-rates'
import type { RateDisplay } from '@/lib/fetch-rates'
import { currentMonthKey } from '@/lib/format'
import { useLocale, usePageTitle } from '@/lib/locale'
import { comparePayouts } from '@/lib/payout'
import { PROVIDER_NAMES, RATE_NAMES, SAVINGS_NAMES, UNRANKED_REASONS, payoutAmount, toRouteRates } from '@/lib/names'
import type { Brief } from '@/lib/pulso/contract'
import { compareSavings, type MonthPoint } from '@/lib/savings'

const MONTHS: MonthPoint[] = history.months
const END = MONTHS[MONTHS.length - 1].month
const START = MONTHS[MONTHS.length - 13].month
const YEAR = compareSavings(MONTHS, 1, START, END)

type Headline = Pick<Brief, 'id' | 'headline' | 'country' | 'date'>

export function Home({
  payoutRates,
  dollarRates,
  headlines,
}: {
  payoutRates: RateReadings
  dollarRates: RateDisplay[]
  headlines: Headline[]
}) {
  const { t, f, lang } = useLocale()
  usePageTitle()
  const [amount, setAmount] = useState(1500)
  const comparison = useMemo(
    () => comparePayouts(amount, 'ach', toRouteRates(payoutRates)),
    [amount, payoutRates],
  )
  const rates = (['oficial', 'bolsa', 'blue'] as const)
    .map((type) => dollarRates.find((rate) => rate.type === type))
    .filter((rate): rate is RateDisplay => Boolean(rate))

  return (
    <>
      {/* The footage fills only the first row, so the yellow panel never hides the street. */}
      <section className="page-banner relative isolate grid min-h-[44rem] grid-rows-[1fr_auto] text-white md:min-h-[100svh]">
        <BackgroundVideo name="inicio" phone className="-z-20 row-start-1 row-end-2" />
        <div className="absolute inset-0 -z-10 row-start-1 row-end-2 bg-[linear-gradient(to_bottom,rgb(11_14_20/.6),rgb(11_14_20/.54)_35%,rgb(11_14_20/.68))]" />
        <div className="wrap flex flex-col justify-end gap-4 pb-28 pt-36 md:pb-24">
          <h1 className="display">
            <span className="block">{t('Cuánto te llega.', 'What arrives.')}</span>
            <span className="block">{t('Cuánto te dura.', 'How long it lasts.')}</span>
          </h1>
          <p className="max-w-[34rem] text-xl">
            {t(
              'Compará tres formas de cobrar del exterior en Argentina y planeá el mes con esos pesos.',
              'Compare three ways to get paid from abroad in Argentina, then plan your month with those pesos.',
            )}
          </p>
          <p className="text-base">Buenos Aires</p>
        </div>

        <div className="wrap relative z-10 max-md:px-0 md:-mt-16">
          <div className="grid gap-x-14 gap-y-6 bg-taxi px-[clamp(20px,4.5vw,64px)] py-6 text-ink lg:grid-cols-[minmax(13rem,.8fr)_1.7fr_auto] lg:items-end md:px-9 md:py-9">
            <div>
              <label htmlFor="cobro" className="mb-1 block text-base">
                {t('Te pagan desde EE. UU.', 'You are paid from the US')}
              </label>
              <AmountInput id="cobro" currency="USD" value={amount} onChange={setAmount} />
            </div>

            <div aria-live="polite">
              <p className="mb-1 text-base">
                {amount === 0
                  ? t('Escribí un monto para comparar', 'Enter an amount to compare')
                  : comparison.ranked.length === 0
                    ? t('No podemos estimar este monto', 'We can’t estimate this amount')
                    : comparison.tooClose
                      ? t('Estimado: muy parejo para elegir', 'Estimate: too close to call')
                      : t('Estimado en pesos que recibís', 'Estimated pesos you receive')}
              </p>
              <ul className="max-md:mt-2">
                {comparison.ranked.map((route) => (
                  <li
                    key={route.provider}
                    className={cn(
                      'justify-between gap-x-5 max-md:border-t max-md:border-ink/30 max-md:py-2 md:flex md:items-baseline',
                      route.provider === comparison.winner ? 'text-2xl md:text-[1.75rem]' : 'text-lg',
                    )}
                  >
                    <span className="block">{PROVIDER_NAMES[route.provider]}</span>
                    <span className="figure block">
                      {payoutAmount(route, f).join(' ')}
                    </span>
                  </li>
                ))}
              </ul>
              {amount > 0 ? (
                <div className="mt-2 text-base">
                  {comparison.unranked.map((item) => (
                    <p key={item.provider}>
                      {PROVIDER_NAMES[item.provider]}: {UNRANKED_REASONS[item.reason][lang]}
                    </p>
                  ))}
                  <p>
                    {t(
                      'Transferencia ACH. Supone que Payoneer te cobra 1% por recibir; con 0% el orden puede cambiar.',
                      'ACH transfer. Assumes Payoneer charges you 1% to receive; at 0% the order can change.',
                    )}
                  </p>
                </div>
              ) : null}
            </div>

            <ButtonLink href={amount > 0 ? `/cobrar?usd=${amount}` : '/cobrar'}>{t('Ver comisiones', 'See the fees')}</ButtonLink>
          </div>
        </div>
      </section>

      {YEAR ? (
        <section className="wrap py-[clamp(64px,9vw,128px)]">
          <div className="grid gap-x-16 gap-y-10 md:grid-cols-[1fr_1.25fr]">
            <div>
              <h2 className="title">{t('Después viene la inflación.', 'Then comes inflation.')}</h2>
              <p className="mt-5 max-w-[28rem] text-muted">
                {t(
                  `Fue del ${f.percent(YEAR.inflation)} en los 12 meses hasta ${f.month(END)}. Esto conservó cada opción. Con otras fechas, el resultado cambia.`,
                  `It was ${f.percent(YEAR.inflation)} in the 12 months to ${f.month(END)}. This is what each option kept. Other dates give other results.`,
                )}
              </p>
            </div>
            <ul className="flex flex-col gap-8">
              {YEAR.results.map((result) => (
                <li key={result.option}>
                  <div className="mb-2 flex items-baseline justify-between gap-4">
                    <span>{SAVINGS_NAMES[result.option][lang]}</span>
                    <span className="figure text-4xl">{f.percent(result.kept, 1)}</span>
                  </div>
                  <Bar
                    percent={result.kept * 100}
                    label={`${SAVINGS_NAMES[result.option][lang]}: ${f.percent(result.kept, 1)}`}
                    color={result.option === 'cash' ? 'bg-ink' : 'bg-taxi'}
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="grid bg-night text-white md:grid-cols-2">
        <div className="relative min-h-80 md:min-h-[38rem]">
          <BackgroundVideo name="life" />
        </div>
        <MonthPreview />
      </section>

      <PulsoPreview headlines={headlines} />

      <section className="band wrap">
        <div className="grid gap-x-16 gap-y-10 md:grid-cols-[1fr_1.25fr]">
          <div className="flex flex-col items-start gap-7">
            <h2 className="title">{t('Un dólar, tres precios.', 'One dollar, three prices.')}</h2>
            <ButtonLink href="/convertir" tone="outline">
              {t('Convertir', 'Convert')}
            </ButtonLink>
          </div>
          {rates.length > 0 ? (
            <table className="w-full">
              <caption className="sr-only">{t('Pesos por dólar', 'Pesos per dollar')}</caption>
              <thead className="text-base text-muted">
                <tr>
                  <th className="pb-3 text-left font-normal">{t('Pesos por dólar', 'Pesos per dollar')}</th>
                  <th className="pb-3 text-right font-normal">{t('Vendés', 'You sell')}</th>
                  <th className="pb-3 text-right font-normal">{t('Comprás', 'You buy')}</th>
                </tr>
              </thead>
              <tbody className="rows">
                {rates.map((rate) => (
                  <tr key={rate.type}>
                    <th scope="row" className="py-4 text-left font-normal">
                      {RATE_NAMES[rate.type][lang]}
                    </th>
                    <td className="figure py-4 text-right text-2xl">{f.number(rate.buy)}</td>
                    <td className="figure py-4 text-right text-2xl">{f.number(rate.sell)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-muted">
              {t('No pudimos traer las cotizaciones. Probá en unos minutos.', 'Rates are unavailable. Try again in a few minutes.')}
            </p>
          )}
        </div>
      </section>

      <section className="bg-mist">
        <div className="wrap band grid gap-8 md:grid-cols-[1.25fr_1fr] md:items-end">
          <h2 className="title">
            {t('Cobrar bien también es poder elegir dónde vivir.', 'Getting paid well is also being able to choose where to live.')}
          </h2>
          <p className="text-muted">
            {t(
              'Alcanza nació de una investigación sobre jóvenes, trabajo y migración en Argentina. ',
              'Alcanza grew out of research on young people, work and migration in Argentina. ',
            )}
            <ExternalLink href={RESEARCH.pageUrl}>{t('Leer la investigación', 'Read the research')}</ExternalLink>
          </p>
        </div>
      </section>
    </>
  )
}

/** What Pulso is and what it says today, opposite the month above it. */
function PulsoPreview({ headlines }: { headlines: Headline[] }) {
  const { t, f, lang } = useLocale()
  return (
    <section aria-labelledby="pulso" className="grid md:grid-cols-2">
      <div className="relative min-h-72 md:order-2 md:min-h-[38rem]">
        <BackgroundVideo name="convertir" />
      </div>
      <div className="flex flex-col justify-center gap-7 px-[clamp(20px,4.5vw,64px)] py-16 min-[1360px]:pl-[calc((100vw-1360px)/2+64px)]">
        <h2 id="pulso" className="title">
          {t('Pulso: qué cambia en pagos y bancos.', 'Pulso: what’s changing in payments and banking.')}
        </h2>
        <p className="max-w-[34rem] text-muted">
          {t(
            'Noticias y reglas sobre billeteras, bancos y cripto en América Latina, con sus fuentes. Buscá un tema o preguntá. Es gratis.',
            'News and rules on digital wallets, banks and crypto in Latin America, with sources. Search a topic or ask a question. It’s free.',
          )}
        </p>
        {headlines.length ? (
          <ul className="rows">
            {headlines.map((item) => (
              <li key={item.id}>
                <Link href={`/pulso/novedades#${item.id}`} className="block py-4 underline-offset-4 hover:underline hover:decoration-1">
                  <span className="block leading-snug">{item.headline[lang]}</span>
                  <span className="mt-1 block text-base text-muted">
                    {[item.country && COUNTRY_NAMES[item.country][lang], item.date && f.date(item.date)].filter(Boolean).join(', ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <ButtonLink href="/pulso" className="self-start">
          {t('Abrir Pulso', 'Open Pulso')}
        </ButtonLink>
      </div>
    </section>
  )
}

/** Shows the visitor's own month once there is one, and what they can do until then. */
function MonthPreview() {
  const { t, f } = useLocale()
  const [month, setMonth] = useState<{ available: number; left: number | null } | null>(null)

  const { status } = useAccount()
  useEffect(() => {
    if (status === 'loading' || status === 'error') return
    const key = currentMonthKey()
    const totals = getMonthTotals(key)
    const planned = Object.values(getPlannedBudget(key)).reduce((sum, value) => sum + value, 0)
    if (totals.transactionCount > 0 || planned > 0) {
      setMonth({ available: totals.available, left: planned > 0 ? planned - totals.spent : null })
    }
  }, [status])

  return (
    <div className="flex flex-col justify-center gap-8 px-[clamp(20px,4.5vw,64px)] py-16">
      <h2 className="title">{t('Y con eso, vivís el mes.', 'And that has to last the month.')}</h2>
      {month ? (
        <dl className="flex flex-wrap gap-x-14 gap-y-6">
          <div>
            <dt className="text-base text-white/75">{t('Ingresos menos gastos', 'Income minus spending')}</dt>
            <dd className="figure text-4xl text-taxi">{f.ars(month.available)}</dd>
          </div>
          {month.left !== null ? (
            <div>
              <dt className="text-base text-white/75">{t('Queda del presupuesto', 'Left in your budget')}</dt>
              <dd className="figure text-4xl">{f.ars(month.left)}</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <ul className="[&>li]:border-t [&>li]:border-white/25 [&>li]:py-4">
          <li>{t('Poné cuánto pensás gastar', 'Set what you plan to spend')}</li>
          <li>{t('Anotá lo que entra y lo que sale', 'Log what comes in and goes out')}</li>
          <li>{t('Mirá qué categoría se está pasando', 'See which category is running over')}</li>
        </ul>
      )}
      <ButtonLink href="/mi-mes" tone="yellow" className="self-start">
        {month ? t('Ver mi mes', 'See my month') : t('Armar mi mes', 'Plan my month')}
      </ButtonLink>
    </div>
  )
}
