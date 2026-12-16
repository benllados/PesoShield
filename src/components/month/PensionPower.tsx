'use client'

import { useEffect, useState } from 'react'

import { Button, Field, cn, inputStyle } from '@/components/ui'
import { shiftMonth } from '@/lib/format'
import { useLocale } from '@/lib/locale'
import { pensionIn, priceChange, purchasingPower } from '@/lib/purchasing-power'
import type { Transaction } from '@/lib/types'
import { useSeries } from '@/lib/use-series'

/** The month someone last compared with. A preference, not a record. */
const BASE_KEY = 'pesoshield-base-month'

/** What this month's pension buys, compared with a month the person picks. */
export function PensionPower({
  month,
  movements,
  onAddPension,
}: {
  month: string
  /** Every month's. */
  movements: readonly Transaction[]
  onAddPension: (month: string) => void
}) {
  const { t, f } = useLocale()
  const now = pensionIn(month, movements)
  const ipc = useSeries('ipc', now !== null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [withBonus, setWithBonus] = useState(false)

  useEffect(() => {
    try {
      setChosen(localStorage.getItem(BASE_KEY))
    } catch {}
  }, [])

  if (!now) return null

  const latest = ipc?.at(-1)?.[0]
  const months = (ipc ?? []).map(([key]) => key).filter((key) => key < month && key !== latest).reverse()
  const saved = months.filter((key) => pensionIn(key, movements))
  const yearBefore = shiftMonth(month, -12)
  const base =
    chosen && months.includes(chosen) ? chosen : (saved.at(-1) ?? (months.includes(yearBefore) ? yearBefore : months[0]))

  const prices = ipc && base ? priceChange(ipc, base, month) : null
  const thenAll = base ? pensionIn(base, movements) : null
  const anyBonus = now.bonus || Boolean(thenAll?.bonus)
  const today = pensionIn(month, movements, { withBonus })!
  const then = base ? pensionIn(base, movements, { withBonus }) : null
  const power = prices && then ? purchasingPower(today.regular, then.regular, prices) : null
  const extras = now.aguinaldo || thenAll?.aguinaldo || (anyBonus && !withBonus)

  function choose(next: string) {
    setChosen(next)
    try {
      localStorage.setItem(BASE_KEY, next)
    } catch {}
  }

  const option = (key: string) => (
    <option key={key} value={key}>
      {f.month(key)}
    </option>
  )

  return (
    <section className="bg-mist" aria-busy={ipc === undefined}>
      <div className="wrap grid gap-x-16 gap-y-8 py-14 md:grid-cols-[1fr_1.3fr] md:py-20">
        <div className="flex flex-col gap-6">
          <h2 className="title">{t('Qué compra tu jubilación', 'What your pension buys')}</h2>
          {base ? (
            <Field id="comparar" label={t('Comparar con', 'Compare with')}>
              <select id="comparar" value={base} onChange={(event) => choose(event.target.value)} className={cn(inputStyle, 'select max-w-[22rem]')}>
                {saved.length > 0 ? (
                  <optgroup label={t('Meses con jubilación cargada', 'Months with a saved pension')}>{saved.map(option)}</optgroup>
                ) : null}
                <optgroup label={t('Otros meses', 'Other months')}>{months.filter((key) => !saved.includes(key)).map(option)}</optgroup>
              </select>
            </Field>
          ) : null}
          {anyBonus ? (
            <label className="flex min-h-11 items-center gap-3 text-base">
              <input type="checkbox" checked={withBonus} onChange={(event) => setWithBonus(event.target.checked)} className="size-6 accent-ink" />
              {t('Contar también el bono', 'Count the bonus too')}
            </label>
          ) : null}
        </div>

        <div className="min-w-0">
          {ipc === undefined ? (
            <p className="text-muted">{t('Buscando los datos del INDEC…', 'Getting INDEC’s figures…')}</p>
          ) : !prices || !base ? (
            <p role="status">
              {ipc === null
                ? t('No pudimos traer la inflación. Probá recargar en unos minutos.', 'Inflation data is unavailable. Try reloading in a few minutes.')
                : t('El INDEC no tiene datos para comparar estos meses.', 'INDEC has no data to compare these months.')}
            </p>
          ) : power && then ? (
            <>
              <p aria-live="polite">
                <span className="figure block text-[clamp(2.5rem,6vw,4.5rem)] leading-none">
                  {Math.abs(power.kept - 1) < 0.005
                    ? t('Lo mismo', 'The same')
                    : `${f.percent(Math.abs(power.kept - 1), Math.abs(power.kept - 1) < 0.1 ? 1 : 0)} ${power.kept < 1 ? t('menos', 'less') : t('más', 'more')}`}
                </span>
                <span className="mt-3 block text-xl">
                  {t(`Es lo que compra tu jubilación, comparada con la de ${f.month(base)}.`, `That is what your pension buys, compared with ${f.month(base)}.`)}
                </span>
              </p>
              <dl className="rows mt-8">
                <Line label={t(`Cobraste en ${f.month(base)}`, `Received in ${f.month(base)}`)} value={f.ars(then.regular)} />
                <Line label={t(`Para comprar lo mismo, harían falta`, `To buy the same, you would need`)} value={f.ars(power.needed)} />
                <Line label={t(`Cobraste en ${f.month(month)}`, `Received in ${f.month(month)}`)} value={f.ars(today.regular)} />
                <Line label={t('Cuánto subieron los precios', 'How much prices rose')} value={f.percent(prices.factor - 1, 1)} />
              </dl>
            </>
          ) : (
            <>
              <p aria-live="polite">
                <span className="figure block text-[clamp(2.5rem,6vw,4.5rem)] leading-none">{f.ars(today.regular / prices.factor)}</span>
                <span className="mt-3 block text-xl">
                  {t(
                    `Los ${f.ars(today.regular)} que cobraste compran lo mismo que esa plata en ${f.month(base)}. Desde entonces, los precios subieron ${f.percent(prices.factor - 1, 1)}.`,
                    `The ${f.ars(today.regular)} you received buys what that amount did in ${f.month(base)}. Prices have risen ${f.percent(prices.factor - 1, 1)} since then.`,
                  )}
                </span>
              </p>
              <p className="mb-4 mt-8">
                {t(
                  `Si cargás lo que cobrabas en ${f.month(base)}, te decimos si tu jubilación le ganó a los precios.`,
                  `Add what you received in ${f.month(base)} and we’ll tell you whether your pension kept up with prices.`,
                )}
              </p>
              <Button onClick={() => onAddPension(base)}>{t(`Cargar la de ${f.month(base)}`, `Add ${f.month(base)}`)}</Button>
            </>
          )}

          <div className="mt-6 flex flex-col gap-2 text-base text-muted">
            {prices?.behind ? (
              <p>
                {t(
                  `El INDEC publicó hasta ${f.month(prices.to)}. Este cálculo todavía no incluye los aumentos posteriores.`,
                  `INDEC has published up to ${f.month(prices.to)}. This doesn’t include price rises after that yet.`,
                )}
              </p>
            ) : null}
            {extras ? (
              <p>
                {t(
                  `Para comparar meses parecidos, no contamos ${now.aguinaldo || thenAll?.aguinaldo ? (anyBonus && !withBonus ? 'el aguinaldo ni el bono' : 'el aguinaldo') : 'el bono'}.`,
                  `To compare like with like, this leaves out ${now.aguinaldo || thenAll?.aguinaldo ? (anyBonus && !withBonus ? 'the aguinaldo and the bonus' : 'the aguinaldo') : 'the bonus'}.`,
                )}
                {today.approximate || then?.approximate
                  ? t(' El monto sin aguinaldo es aproximado.', ' The amount without aguinaldo is approximate.')
                  : ''}
              </p>
            ) : null}
            {then && then.count !== now.count ? (
              <p>
                {t(
                  `Ojo: cargaste ${now.count} en ${f.monthName(month)} y ${then.count} en ${f.month(base!)}. Si falta alguna, la comparación no sirve.`,
                  `Careful: you added ${now.count} in ${f.monthName(month)} and ${then.count} in ${f.month(base!)}. If one is missing, this comparison is wrong.`,
                )}
              </p>
            ) : null}
            {latest ? (
              <p>
                {t('Fuente: ', 'Source: ')}
                <a href="https://www.indec.gob.ar/indec/web/Nivel4-Tema-3-5-31" target="_blank" rel="noreferrer" className="link">
                  INDEC
                </a>
                {t(`, precios al consumidor de todo el país. Último mes publicado: ${f.month(latest)}.`, `, national consumer prices. Latest month published: ${f.month(latest)}.`)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
      <dt>{label}</dt>
      <dd className="figure text-2xl">{value}</dd>
    </div>
  )
}
