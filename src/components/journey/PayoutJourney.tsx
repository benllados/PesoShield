'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { PageHead } from '@/components/PageHead'
import {
  AmountInput,
  Bar,
  Button,
  ButtonLink,
  ExternalLink,
  Field,
  Segmented,
  cn,
  inputStyle,
} from '@/components/ui'
import { PAYOUT_SOURCES, UNRANKED_PAYONEER_ROUTES } from '@/data/payout-sources'
import { RENT_EXAMPLE, RESEARCH } from '@/data/research'
import history from '@/data/savings-history.json'
import verifiedQuotes from '@/data/verified-quotes.json'
import { getPlannedBudget } from '@/lib/budget'
import type { RateReadings } from '@/lib/fetch-payout-rates'
import { currentMonthKey, todayISO } from '@/lib/format'
import { useLocale, usePageTitle, type Format, type Translate } from '@/lib/locale'
import { PROVIDER_NAMES, SAVINGS_NAMES, UNRANKED_REASONS, payoutAmount, toRouteRates } from '@/lib/names'
import {
  PAYONEER_RECEIVE_RATE,
  comparePayouts,
  type Evidence,
  type FeeStep,
  type NoteId,
  type PaymentMethod,
  type PayoutEstimate,
  type ProviderId,
} from '@/lib/payout'
import { compareSavings, monthsCovered, periodRecord, type MonthPoint } from '@/lib/savings'
import { useAccount } from '@/lib/account'
import { newId } from '@/lib/id'
import { addTransaction, getTransactions, updateTransaction } from '@/lib/transactions'
import type { Transaction } from '@/lib/types'

const MONTHS: MonthPoint[] = history.months
const LAST = MONTHS[MONTHS.length - 1].month
const YEAR_AGO = MONTHS[MONTHS.length - 13].month
const RECORD = periodRecord(MONTHS)

const RATE_SOURCE: Record<ProviderId, { label: string; url: string }> = {
  arq: { label: 'ComparaDólar', url: 'https://comparadolar.ar' },
  bitso: { label: 'Bitso API: USD/ARS', url: 'https://api.bitso.com/v3/ticker/?book=usd_ars' },
  prex: { label: 'DolarAPI: MEP', url: 'https://dolarapi.com/v1/dolares/bolsa' },
}

export function PayoutJourney({ rates }: { rates: RateReadings }) {
  const { t, f, lang } = useLocale()
  usePageTitle('Cobrar del exterior', 'Get paid from abroad')
  const [amount, setAmount] = useState(1500)
  const [method, setMethod] = useState<PaymentMethod>('ach')
  const [feeRate, setFeeRate] = useState<number>(PAYONEER_RECEIVE_RATE)
  const [chosen, setChosen] = useState<ProviderId | null>(null)
  const [start, setStart] = useState(YEAR_AGO)
  const [end, setEnd] = useState(LAST)
  const [cost, setCost] = useState(0)
  const [costFromBudget, setCostFromBudget] = useState(false)
  /** The payment last added to Mi mes today. `key` is null when it was added on an earlier visit. */
  const [added, setAdded] = useState<{
    id: string
    key: string | null
    provider: ProviderId
    amount: number
  } | null>(null)
  const { status } = useAccount()
  const addStatus = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const asked = Number(new URLSearchParams(window.location.search).get('usd'))
    if (asked > 0 && asked < 1e6) setAmount(Math.round(asked * 100) / 100)
  }, [])

  // The month's records may come from an account, which opens a moment later.
  useEffect(() => {
    if (status === 'loading' || status === 'error') return
    const earlier = getTransactions().findLast((tx) => tx.payout && tx.date === todayISO())
    if (earlier?.payout) {
      setAdded({ id: earlier.id, key: null, provider: earlier.payout, amount: earlier.amount })
    }

    const planned = Object.values(getPlannedBudget(currentMonthKey())).reduce(
      (sum, value) => sum + value,
      0,
    )
    if (planned > 0) {
      setCost(planned)
      setCostFromBudget(true)
    }
  }, [status])

  const comparison = useMemo(
    () => comparePayouts(amount, method, toRouteRates(rates), feeRate),
    [amount, method, rates, feeRate],
  )
  const selected =
    comparison.ranked.find((route) => route.provider === chosen) ?? comparison.ranked[0] ?? null
  // The cautious end of the range carries into the next sections.
  const pesos = selected?.low ?? 0
  const savings = compareSavings(MONTHS, pesos, start, end)
  /** Bars share one scale, stretched when an option beats inflation. */
  const scale = Math.max(1, ...(savings?.results.map((result) => result.kept) ?? []))

  const paymentKey = selected ? [selected.provider, amount, method, feeRate].join('|') : null
  const isAdded = added !== null && added.key === paymentKey

  function addToMonth(replaceId?: string) {
    if (!selected || isAdded) return
    const movement: Transaction = {
      id: replaceId ?? newId(),
      date: todayISO(),
      description: '',
      amount: Math.round(selected.low),
      type: 'ingreso',
      category: 'otros',
      payout: selected.provider,
    }
    // It may have been deleted in Mi mes since, in which case there is nothing to replace.
    if (getTransactions().some((tx) => tx.id === replaceId)) updateTransaction(movement)
    else addTransaction(movement)
    setAdded({ id: movement.id, key: paymentKey, provider: selected.provider, amount: movement.amount })
    addStatus.current?.focus()
  }

  const routeReason = {
    paysDollars: t('entrega dólares, no pesos.', 'pays out dollars, not pesos.'),
    rateUnclear: t(
      'no sabemos qué cotización incluye.',
      'we do not know which exchange rate it includes.',
    ),
  }

  return (
    <>
      <PageHead footage="cobrar" title={t('Cobrar del exterior', 'Get paid from abroad')}>
        {t(
          'Cuántos pesos te llegan, cuánto valor conservan y cuántos meses te cubren.',
          'How many pesos arrive, how well they hold their value, and how many months they cover.',
        )}
      </PageHead>

      {/* 1. What arrives */}
      <section aria-labelledby="llega">
        <div className="bg-taxi">
          <div className="wrap grid gap-x-16 gap-y-8 py-10 md:grid-cols-[1fr_1.3fr] md:py-14">
            <div>
              <label htmlFor="monto" className="mb-1 block text-base">
                {t('Monto que te pagan', 'Amount you are paid')}
              </label>
              <AmountInput id="monto" currency="USD" value={amount} onChange={setAmount} />
            </div>
            <div className="flex flex-col gap-6 [&_legend]:text-ink">
              <Segmented
                label={t('¿Cómo llega la plata?', 'How does the money arrive?')}
                value={method}
                onChange={setMethod}
                options={[
                  {
                    value: 'ach',
                    label: t('Transferencia de EE. UU. (ACH)', 'US bank transfer (ACH)'),
                  },
                  {
                    value: 'balance',
                    label: t('Ya está en Payoneer', 'Already in Payoneer'),
                  },
                ]}
              />
              {method === 'ach' ? (
                <div>
                  <Segmented
                    label={t(
                      '¿Cuánto te cobra Payoneer por recibir?',
                      'What does Payoneer charge you to receive?',
                    )}
                    value={feeRate}
                    onChange={setFeeRate}
                    options={[PAYONEER_RECEIVE_RATE, 0].map((rate) => ({
                      value: rate,
                      label: f.percent(rate),
                    }))}
                  />
                  <p className="mt-2 text-base">
                    {t(
                      'Depende de tu cuenta y puede cambiar el resultado.',
                      'It depends on your account and can change the result.',
                    )}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="wrap pb-[clamp(64px,9vw,128px)] pt-14 md:pt-20">
          <div aria-live="polite" className="mb-10">
            <h2 id="llega" className="title">
              {comparison.winner
                ? t(
                    `${PROVIDER_NAMES[comparison.winner]} paga más por este monto.`,
                    `${PROVIDER_NAMES[comparison.winner]} pays the most for this amount.`,
                  )
                : comparison.tooClose
                  ? t('Está muy parejo para elegir.', 'It’s too close to call.')
                  : t('No hay suficientes opciones para comparar.', 'Not enough options to compare.')}
            </h2>
            <p className="mt-4 max-w-[38rem] text-muted">
              {comparison.winner
                ? t(
                    'Es una estimación. El orden cambia con el monto y la cotización.',
                    'This is an estimate. The order changes with the amount and the rate.',
                  )
                : comparison.tooClose
                  ? t(
                      'La diferencia es menor a nuestro margen de error. Mirá la cotización final en cada app.',
                      'The gap is smaller than our margin of error. Check the final quote in each app.',
                    ) +
                    (selected && !chosen
                      ? t(
                          ` Más abajo usamos ${PROVIDER_NAMES[selected.provider]} como ejemplo; podés cambiarla.`,
                          ` Below we use ${PROVIDER_NAMES[selected.provider]} as an example; you can change it.`,
                        )
                      : '')
                  : t(
                      'Probá con otro monto, o volvé en unos minutos si faltan cotizaciones.',
                      'Try another amount, or come back in a few minutes if rates are missing.',
                    )}
            </p>
          </div>

          {comparison.ranked.length > 0 ? (
            <ol className="rows">
              {comparison.ranked.map((estimate) => (
                <RouteRow
                  key={estimate.provider}
                  estimate={estimate}
                  updatedAt={
                    (estimate.provider === 'prex' ? rates.mep : rates[estimate.provider])
                      ?.updatedAt ?? null
                  }
                  isSelected={selected?.provider === estimate.provider}
                  onSelect={() => setChosen(estimate.provider)}
                  t={t}
                  f={f}
                />
              ))}
            </ol>
          ) : null}

          {comparison.unranked.length > 0 ? (
            <ul className="mt-6 flex flex-col gap-1 text-muted">
              {comparison.unranked.map((item) => (
                <li key={item.provider}>
                  <span className="text-ink">{PROVIDER_NAMES[item.provider]}:</span>{' '}
                  {UNRANKED_REASONS[item.reason][lang]}
                </li>
              ))}
            </ul>
          ) : null}

          <details className="mt-8 text-base text-muted">
            <summary className="link min-h-11 py-2 text-ink">
              {t('Cómo comparamos', 'How we compare')}
            </summary>
            <div className="mt-3 flex max-w-[46rem] flex-col gap-4">
              <p>
                {t(
                  'Publicado: la empresa lo informa en su página. Estimado: lo calculamos nosotros o viene de un tercero. Verificado: sale de una operación real ya completada.',
                  'Published: the company states it on its own page. Estimated: we calculated it, or it comes from a third party. Verified: taken from a real, completed transaction.',
                )}
              </p>
              <p>
                {verifiedQuotes.length === 0
                  ? t(
                      'Todavía no tenemos operaciones reales verificadas, así que todos los totales son estimados.',
                      'We have no verified real transactions yet, so every total is an estimate.',
                    )
                  : t(
                      `Operaciones reales verificadas: ${verifiedQuotes.length}.`,
                      `Verified real transactions: ${verifiedQuotes.length}.`,
                    )}
              </p>
              <div>
                <p>
                  {t(
                    'Otras opciones de Payoneer que no comparamos:',
                    'Other Payoneer options we did not compare:',
                  )}
                </p>
                <ul className="mt-1">
                  {UNRANKED_PAYONEER_ROUTES.map((route) => (
                    <li key={route.name}>
                      {route.name} ({f.percent(route.fee, 1)} {t('de punta a punta', 'end to end')}):{' '}
                      {routeReason[route.reason]}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </details>
        </div>
      </section>

      {/* 2. What it keeps */}
      {selected ? (
        <section className="bg-mist" aria-labelledby="conserva">
          <div className="wrap band grid gap-x-16 gap-y-12 md:grid-cols-[1fr_1.25fr]">
            <div>
              <h2 id="conserva" className="title">
                {t('Cuánto valor conserva', 'How well it holds its value')}
              </h2>
              <p className="mb-8 mt-5 text-muted">
                {t(
                  `Qué habría pasado con ${f.ars(pesos)}, cobrados por ${PROVIDER_NAMES[selected.provider]} y guardados entre estas fechas, descontando la inflación.`,
                  `What would have happened to ${f.ars(pesos)}, paid through ${PROVIDER_NAMES[selected.provider]} and saved between these dates, after inflation.`,
                )}
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                <MonthField id="desde" label={t('Desde fines de', 'From the end of')} value={start} onChange={setStart} f={f} />
                <MonthField id="hasta" label={t('Hasta fines de', 'To the end of')} value={end} onChange={setEnd} f={f} />
              </div>
            </div>

            <div aria-live="polite">
              {savings ? (
                <>
                  <p className="mb-7 text-muted">
                    {t('Inflación del período: ', 'Inflation over the period: ')}
                    <span className="figure text-ink">{f.percent(savings.inflation)}</span>
                  </p>
                  <ul className="flex flex-col gap-8">
                    {savings.results.map((result) => {
                      const name = SAVINGS_NAMES[result.option][lang]
                      return (
                        <li key={result.option}>
                          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
                            <span>{name}</span>
                            <span className="figure text-3xl">{f.ars(result.real)}</span>
                          </div>
                          <Bar
                            percent={(result.kept / scale) * 100}
                            mark={scale > 1 ? 100 / scale : undefined}
                            label={`${name}: ${f.percent(result.kept, 1)}`}
                            color={result.option === 'cash' ? 'bg-ink' : 'bg-taxi'}
                          />
                          <p className="mt-2 text-base text-muted">
                            {result.kept >= 1
                              ? t(
                                  `Le ganó a la inflación por ${f.percent(result.kept - 1, 1)}`,
                                  `Beat inflation by ${f.percent(result.kept - 1, 1)}`,
                                )
                              : t(
                                  `Conservó el ${f.percent(result.kept, 1)} de su valor`,
                                  `Kept ${f.percent(result.kept, 1)} of its value`,
                                )}
                          </p>
                        </li>
                      )
                    })}
                  </ul>
                  {scale > 1 ? (
                    <p className="mt-6 text-base text-muted">
                      {t('La línea punteada marca el valor inicial.', 'The dashed line marks the starting value.')}
                    </p>
                  ) : null}
                  {savings.missing.map((option) => (
                    <p key={option} className="mt-6 text-muted">
                      {SAVINGS_NAMES[option][lang]}:{' '}
                      {t('no hay datos para una de estas fechas.', 'no data for one of these dates.')}
                    </p>
                  ))}
                </>
              ) : (
                <p>
                  {t(
                    'Elegí una fecha final posterior a la inicial.',
                    'Choose an end date after the start date.',
                  )}
                </p>
              )}
            </div>

            <div className="grid gap-x-16 gap-y-4 border-t border-field pt-8 md:col-span-2 md:grid-cols-[1fr_1.25fr]">
              <h3 className="text-2xl">
                {t('El ganador cambia según las fechas', 'The winner depends on the dates')}
              </h3>
              <div className="flex flex-col gap-4">
                <p>
                  {t(
                    `En ${RECORD.periods} períodos de 12 meses, el fondo superó al dólar en ${RECORD.fundBeatMep}. A la inflación le ganaron el fondo en ${RECORD.fundBeatInflation} y el dólar en ${RECORD.mepBeatInflation}. Los períodos se superponen y todos terminan en 2025 o 2026.`,
                    `Across ${RECORD.periods} 12-month periods, the fund beat dollars in ${RECORD.fundBeatMep}. The fund beat inflation in ${RECORD.fundBeatInflation} and dollars did in ${RECORD.mepBeatInflation}. The periods overlap and all end in 2025 or 2026.`,
                  )}
                </p>
                <p className="text-base text-muted">
                  <ExternalLink href={history.source}>argentinadatos.com</ExternalLink>
                  {t(
                    `, fuente no oficial, datos al ${f.date(history.generatedOn)}. Fondo: MEGAQM Pesos, Clase A. No incluye impuestos ni comisiones. Resultados pasados, no una recomendación.`,
                    `, an unofficial source, data as of ${f.date(history.generatedOn)}. Fund: MEGAQM Pesos, Class A. Excludes taxes and fees. Past results, not a recommendation.`,
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. What it covers */}
      {selected ? (
        <section className="bg-night text-white" aria-labelledby="cubre">
          <div className="wrap band grid gap-x-16 gap-y-12 md:grid-cols-[1fr_1.25fr]">
            <div>
              <h2 id="cubre" className="title">
                {t('Cuántos meses te cubre', 'How many months it covers')}
              </h2>
              <div className="mt-8 bg-white p-6 text-ink">
                <Field
                  id="gastos"
                  label={t('Tus gastos por mes', 'Your monthly costs')}
                  hint={
                    costFromBudget
                      ? t('Tomado de tu presupuesto en Mi mes.', 'Taken from your budget in My month.')
                      : t(
                          'Alquiler, comida, servicios: lo que necesitás para vivir un mes.',
                          'Rent, food, bills: what you need to live for a month.',
                        )
                  }
                >
                  <AmountInput
                    id="gastos"
                    currency="ARS"
                    value={cost}
                    onChange={(value) => {
                      setCost(value)
                      setCostFromBudget(false)
                    }}
                    describedBy="gastos-hint"
                  />
                </Field>
              </div>
            </div>

            <div aria-live="polite" className="flex flex-col justify-end gap-8">
              {cost > 0 ? (
                <>
                  <div>
                    <p className="text-white/75">{t('Con este cobro, hoy', 'With this payment, today')}</p>
                    <p className="text-taxi">
                      <span
                        className={cn(
                          'figure leading-none',
                          monthsCovered(pesos, cost)! < 1000
                            ? 'text-[clamp(4.5rem,12vw,10rem)]'
                            : 'text-[clamp(2rem,6vw,5rem)]',
                        )}
                      >
                        {f.number(monthsCovered(pesos, cost)!, 1)}
                      </span>{' '}
                      <span className="text-3xl">{t('meses', 'months')}</span>
                    </p>
                  </div>
                  {savings ? (
                    <div>
                      <p className="mb-3 text-white/75">
                        {t(
                          `Si se repitiera lo que pasó entre ${f.month(start)} y ${f.month(end)}, y tus gastos subieran con la inflación:`,
                          `If ${f.month(start)} to ${f.month(end)} repeated itself, and your costs rose with inflation:`,
                        )}
                      </p>
                      <dl>
                        {savings.results.map((result) => (
                          <div
                            key={result.option}
                            className="flex justify-between gap-4 border-t border-white/25 py-3"
                          >
                            <dt>{SAVINGS_NAMES[result.option][lang]}</dt>
                            <dd className="figure">
                              {f.number(monthsCovered(result.real, cost)!, 1)} {t('meses', 'months')}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-xl text-white/75">
                  {t(
                    'Escribí tus gastos para ver cuántos meses te cubre este cobro.',
                    'Enter your costs to see how many months this payment covers.',
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-white/25 pt-8 md:col-span-2">
              <p ref={addStatus} tabIndex={-1} role="status" className="max-w-[38rem]">
                {isAdded
                  ? t(
                      `Sumamos ${f.ars(pesos)} a tus ingresos de hoy. Es un estimado: corregilo cuando cobres.`,
                      `Added ${f.ars(pesos)} to today’s income. It’s an estimate: correct it once you’re paid.`,
                    )
                  : added
                    ? t(
                        `Hoy ya sumaste ${f.ars(added.amount)} por ${PROVIDER_NAMES[added.provider]}. Si es el mismo cobro, reemplazalo por ${f.ars(pesos)} de ${PROVIDER_NAMES[selected.provider]}.`,
                        `You already added ${f.ars(added.amount)} via ${PROVIDER_NAMES[added.provider]} today. If it’s the same payment, replace it with ${f.ars(pesos)} via ${PROVIDER_NAMES[selected.provider]}.`,
                      )
                    : t(
                      `¿Vas a cobrar por ${PROVIDER_NAMES[selected.provider]}? Sumá ${f.ars(pesos)} a los ingresos del mes.`,
                      `Getting paid through ${PROVIDER_NAMES[selected.provider]}? Add ${f.ars(pesos)} to this month’s income.`,
                    )}
              </p>
              {isAdded ? (
                <ButtonLink href="/mi-mes" tone="yellow">
                  {t('Ver mi mes', 'See my month')}
                </ButtonLink>
              ) : added ? (
                <div className="flex flex-wrap gap-3">
                  <Button tone="yellow" onClick={() => addToMonth(added.id)}>
                    {t('Reemplazar', 'Replace')}
                  </Button>
                  <Button
                    tone="outline"
                    className="border-white text-white hover:bg-white hover:text-ink"
                    onClick={() => addToMonth()}
                  >
                    {t('Sumar otro cobro', 'Add another payment')}
                  </Button>
                </div>
              ) : (
                <Button
                  tone="yellow"
                  disabled={status === 'loading' || status === 'error'}
                  onClick={() => addToMonth()}
                >
                  {t('Sumar a Mi mes', 'Add to My month')}
                </Button>
              )}
            </div>
          </div>
        </section>
      ) : null}

      <section className="wrap band grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1.25fr]">
        <h2 className="title">{t('Por qué lo medimos en meses', 'Why we measure in months')}</h2>
        <div className="flex flex-col gap-5">
          <p>
            {t(
              'En una investigación sobre jóvenes en Argentina, las experiencias de quienes volvieron a 9 de Julio sugieren que conservar un trabajo en otro lugar puede hacer posible el regreso. La pregunta no es solo cuánto ganás, sino qué te permite elegir.',
              'In a study of young people in Argentina, the experiences of people who returned to the town of 9 de Julio suggest that keeping a job elsewhere can make going back possible. The question is not only what you earn, but what it lets you choose.',
            )}
          </p>
          <p>
            {t(
              `Un ejemplo: 12 meses de alquiler de un monoambiente en Buenos Aires, ahorrados a fines de 2022, un año después alcanzaban para ${f.number(RENT_EXAMPLE.cashMonths, 1)} meses en pesos sin invertir o ${f.number(RENT_EXAMPLE.mepMonths, 1)} en dólar MEP.`,
              `An example: 12 months of rent for a Buenos Aires studio, saved in late 2022, covered ${f.number(RENT_EXAMPLE.cashMonths, 1)} months a year later in uninvested pesos, or ${f.number(RENT_EXAMPLE.mepMonths, 1)} in MEP dollars.`,
            )}
          </p>
          <p className="text-base text-muted">
            {t(
              'Se basa en cinco entrevistas y alquileres publicados. No representa a todo el país. ',
              'Based on five interviewees and advertised rents. It does not represent the whole country. ',
            )}
            <ExternalLink href={RESEARCH.pageUrl}>
              {t('Leer la investigación', 'Read the research')}
            </ExternalLink>
          </p>
        </div>
      </section>
    </>
  )
}

function MonthField({
  id,
  label,
  value,
  onChange,
  f,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  f: Format
}) {
  return (
    <Field id={id} label={label}>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={cn(inputStyle, 'select')}>
        {MONTHS.map((point) => (
          <option key={point.month} value={point.month}>
            {f.month(point.month)}
          </option>
        ))}
      </select>
    </Field>
  )
}

function noteText(note: NoteId, t: Translate): string {
  const notes: Record<NoteId, string> = {
    arqReceive: t(
      'US$ 3 por recibir una transferencia ACH. Enviar pesos a un banco no tiene costo.',
      'US$3 to receive an ACH transfer. Sending pesos to a bank is free.',
    ),
    arqConvert: t(
      'ARQ no publica su cotización. Usamos la que releva ComparaDólar y suponemos 1 dólar = 1 dólar digital.',
      'ARQ does not publish its rate. We use ComparaDólar’s reading and assume 1 dollar = 1 digital dollar.',
    ),
    payoneerReceive: t(
      '1% (mínimo US$ 1) por recibir dólares. Puede variar según tu cuenta.',
      '1% (US$1 minimum) to receive dollars. It may vary by account.',
    ),
    payoneerReceiveWaived: t(
      'No se cobra de nuevo: los dólares ya están en tu saldo.',
      'Not charged again: the dollars are already in your balance.',
    ),
    payoneerReceiveFree: t(
      'Elegiste 0% por recibir. Confirmalo en tu cuenta.',
      'You chose 0% to receive. Confirm it in your account.',
    ),
    bitsoWithdraw: t(
      '2,9% por pasar de Payoneer a Bitso. Llegan como dólares digitales.',
      '2.9% to move money from Payoneer to Bitso. It arrives as digital dollars.',
    ),
    bitsoConvert: t(
      'La conversión a pesos va aparte del 2,9%. Tomamos el mercado de Bitso, con y sin su comisión de 0,6%.',
      'Converting to pesos is separate from the 2.9%. We use Bitso’s market price, with and without its 0.6% fee.',
    ),
    prexWithdraw: t(
      'Prex informa 2% de comisión. Payoneer informa 3,8% de punta a punta. Mostramos ambos, sin sumarlos, sobre el dólar MEP.',
      'Prex states a 2% commission. Payoneer states 3.8% end to end. We show both, without adding them, at the MEP dollar rate.',
    ),
  }
  return notes[note]
}

function stepCost(step: FeeStep, t: Translate, f: Format): string {
  if (step.note === 'arqConvert') return t('Incluido en la cotización', 'Included in the rate')
  if (step.usdHigh === 0) return t('Sin cargo', 'No charge')
  if (step.usdLow === step.usdHigh) return `− ${f.usd(step.usdHigh, 2)}`
  return t(
    `− ${f.usd(step.usdLow, 2)} a ${f.usd(step.usdHigh, 2)}`,
    `− ${f.usd(step.usdLow, 2)} to ${f.usd(step.usdHigh, 2)}`,
  )
}

function RouteRow({
  estimate,
  updatedAt,
  isSelected,
  onSelect,
  t,
  f,
}: {
  estimate: PayoutEstimate
  updatedAt: string | null
  isSelected: boolean
  onSelect: () => void
  t: Translate
  f: Format
}) {
  const { provider } = estimate
  const name = PROVIDER_NAMES[provider]
  const [from, to] = payoutAmount(estimate, f)
  const sources = [
    ...PAYOUT_SOURCES[provider],
    ...(provider === 'arq' ? [] : PAYOUT_SOURCES.payoneer),
  ]
  const evidence: Record<Evidence, string> = {
    published: t('Publicado', 'Published'),
    estimate: t('Estimado', 'Estimated'),
    verified: t('Verificado', 'Verified'),
  }
  const kinds: Record<FeeStep['kind'], string> = {
    receive: t('Recibir', 'Receive'),
    withdraw: t('Retirar', 'Withdraw'),
    convert: t('Convertir a pesos', 'Convert to pesos'),
  }

  return (
    <li className="py-7">
      <div className="grid gap-x-8 gap-y-4 md:grid-cols-[minmax(12rem,1fr)_2fr_13rem] md:items-center">
        <h3 className="text-2xl">{name}</h3>
        <p>
          <span className="figure text-[clamp(1.75rem,3.3vw,2.75rem)] leading-tight">
            <span className="whitespace-nowrap">{from}</span>{' '}
            {to ? <span className="whitespace-nowrap">{to}</span> : null}
          </span>
          <span className="block text-base text-muted">
            {provider === 'arq'
              ? t(
                  'Pesos, estimado con la cotización que releva un tercero',
                  'Pesos, estimated from a third party’s reading of the rate',
                )
              : t('Pesos, estimado', 'Pesos, estimated')}
            {estimate.days > 1
              ? t(
                  `. Lleva ${estimate.days} días por el límite diario.`,
                  `. Takes ${estimate.days} days because of the daily limit.`,
                )
              : estimate.transfers > 1
                ? t(
                    `. Requiere ${f.number(estimate.transfers)} retiros por el límite de cada uno.`,
                    `. Takes ${f.number(estimate.transfers)} withdrawals because of the limit on each.`,
                  )
                : null}
          </span>
        </p>
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={onSelect}
          className={cn(
            'min-h-13 rounded-control border border-ink px-4 text-base transition-colors',
            isSelected ? 'bg-ink text-white' : 'hover:bg-mist',
          )}
        >
          {isSelected ? t('Elegida', 'Selected') : t('Elegir', 'Choose')}
          <span className="sr-only">: {name}</span>
        </button>
      </div>

      <details className="mt-3">
        <summary className="link min-h-11 py-2 text-base">
          {t('Comisiones y fuentes', 'Fees and sources')}
          <span className="sr-only">: {name}</span>
        </summary>
        <div className="mt-4 grid gap-x-16 gap-y-8 md:grid-cols-[1.4fr_1fr]">
          <ul className="flex flex-col gap-5">
            {estimate.steps.map((step) => (
              <li key={step.note}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span>
                    {kinds[step.kind]}{' '}
                    <span className="text-base text-muted">({evidence[step.evidence].toLowerCase()})</span>
                  </span>
                  <span className="figure">{stepCost(step, t, f)}</span>
                </div>
                <p className="mt-1 text-base text-muted">{noteText(step.note, t)}</p>
              </li>
            ))}
          </ul>
          <div className="text-base text-muted">
            {updatedAt ? (
              <p className="mb-3 text-ink">
                {t('Cotización', 'Rate')}: {f.ars(estimate.rate, 2)} {t('por dólar', 'per dollar')},{' '}
                {f.dateTime(updatedAt)} (
                <ExternalLink href={RATE_SOURCE[provider].url}>{RATE_SOURCE[provider].label}</ExternalLink>)
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {sources.map((source) => (
                <li key={source.url}>
                  <ExternalLink href={source.url}>{source.label}</ExternalLink>,{' '}
                  {t('consultado el', 'checked')} {f.date(source.checkedOn)}
                  {source.readVia === 'excerpt'
                    ? t(' (leído en un extracto del buscador)', ' (read in a search-engine excerpt)')
                    : ''}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>
    </li>
  )
}
