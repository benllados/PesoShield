'use client'

import { useEffect, useMemo, useState } from 'react'

import { Button, Callout, Card, Chip, Field, ProgressBar, cn, fieldBorder, fieldShell } from '@/components/ui'
import { PAYOUT_SOURCES, UNRANKED_PAYONEER_ROUTES } from '@/data/payout-sources'
import { RENT_EXAMPLE, RESEARCH } from '@/data/research'
import history from '@/data/savings-history.json'
import verifiedQuotes from '@/data/verified-quotes.json'
import type { RateReadings } from '@/lib/fetch-payout-rates'
import { AR_TIME_ZONE } from '@/lib/format'
import {
  PAYONEER_RECEIVE_RATE,
  comparePayouts,
  type Evidence,
  type FeeStep,
  type PaymentMethod,
  type PayoutEstimate,
  type ProviderId,
} from '@/lib/payout'
import { compareSavings, monthsCovered, periodRecord, type MonthPoint } from '@/lib/savings'

import { COPY, type Copy, type Lang } from './copy'

const NAMES: Record<ProviderId, string> = {
  arq: 'ARQ',
  bitso: 'Payoneer → Bitso',
  prex: 'Payoneer → Prex',
}

const MONTHS: MonthPoint[] = history.months
const LAST = MONTHS[MONTHS.length - 1].month
const YEAR_AGO = MONTHS[MONTHS.length - 13].month
const RECORD = periodRecord(MONTHS)

/** Number formats follow the language: 2.577.639 in Spanish, 2,577,639 in English. */
function formatters(lang: Lang) {
  const locale = lang === 'es' ? 'es-AR' : 'en-US'
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)

  return {
    number,
    ars: (value: number) => `$\u00a0${number(value)}`,
    usd: (value: number) => `US$\u00a0${number(value, 2)}`,
    percent: (value: number, digits = 0) => `${number(value * 100, digits)}%`,
    month: (key: string) =>
      new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${key}-15T00:00:00Z`),
      ),
    date: (isoDate: string) =>
      new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(`${isoDate}T12:00:00Z`),
      ),
    dateTime: (value: string) =>
      new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: AR_TIME_ZONE,
      }).format(new Date(value)),
  }
}

type Format = ReturnType<typeof formatters>

export function PayoutJourney({ rates }: { rates: RateReadings }) {
  const [lang, setLang] = useState<Lang>('es')
  const [amount, setAmount] = useState(1500)
  const [method, setMethod] = useState<PaymentMethod>('ach')
  const [feeRate, setFeeRate] = useState(PAYONEER_RECEIVE_RATE)
  const [chosen, setChosen] = useState<ProviderId | null>(null)
  const [start, setStart] = useState(YEAR_AGO)
  const [end, setEnd] = useState(LAST)
  const [cost, setCost] = useState(0)

  // ?lang=en opens the page in English, so a link can be shared either way.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('lang') === 'en') setLang('en')
  }, [])

  function switchLang() {
    const next = lang === 'es' ? 'en' : 'es'
    setLang(next)
    const url = new URL(window.location.href)
    if (next === 'en') url.searchParams.set('lang', 'en')
    else url.searchParams.delete('lang')
    window.history.replaceState(null, '', url)
  }

  const t = COPY[lang]
  const f = useMemo(() => formatters(lang), [lang])

  const comparison = useMemo(
    () =>
      comparePayouts(amount, method, {
        arq: rates.arq?.value ?? null,
        bitso: rates.bitso?.value ?? null,
        mep: rates.mep?.value ?? null,
      }, feeRate),
    [amount, method, rates, feeRate],
  )

  const selected =
    comparison.ranked.find((r) => r.provider === chosen) ?? comparison.ranked[0] ?? null
  // The cautious end of the range carries into the next steps.
  const pesos = selected?.low ?? 0
  const savings = compareSavings(MONTHS, pesos, start, end)
  const readingFor = (id: ProviderId) => (id === 'prex' ? rates.mep : rates[id])

  return (
    <div lang={lang === 'es' ? 'es-AR' : 'en'} className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-[2rem] font-bold">{t.title}</h1>
          <Button tone="secondary" size="md" onClick={switchLang} lang={lang === 'es' ? 'en' : 'es'}>
            {t.switchTo}
          </Button>
        </div>
        <p className="max-w-[44rem] text-ink-strong">{t.intro}</p>
      </header>

      {/* 1. What arrives ---------------------------------------------------- */}
      <section className="flex flex-col gap-5" aria-labelledby="llega">
        <StepHeading id="llega" step={t.step(1)} title={t.arrives} />

        <Card className="grid gap-6 md:grid-cols-[1fr_1.6fr]">
          <MoneyField id="monto" label={t.amount} code="USD" value={amount} onChange={setAmount} f={f} />
          <fieldset>
            <legend className="mb-2 text-[1.0625rem] font-bold">{t.method}</legend>
            <div className="flex flex-col items-start gap-2">
              {(['ach', 'balance'] as const).map((option) => (
                <Chip
                  key={option}
                  active={method === option}
                  onClick={() => setMethod(option)}
                  className="h-auto min-h-12 py-2 text-left"
                >
                  {t[option]}
                </Chip>
              ))}
            </div>
          </fieldset>
          {method === 'ach' ? (
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-[1.0625rem] font-bold">{t.payoneerFee}</legend>
              <div className="flex gap-2">
                {[PAYONEER_RECEIVE_RATE, 0].map((rate) => (
                  <Chip key={rate} active={feeRate === rate} onClick={() => setFeeRate(rate)}>
                    {f.percent(rate)}
                  </Chip>
                ))}
              </div>
              <p className="mt-2 text-[1rem] text-ink-muted">{t.payoneerFeeHint}</p>
            </fieldset>
          ) : null}
        </Card>

        <Callout
          tone="info"
          title={
            comparison.winner
              ? t.best(NAMES[comparison.winner])
              : comparison.tooClose
                ? t.close
                : t.none
          }
        >
          {comparison.winner ? t.bestBody : comparison.tooClose ? t.closeBody : t.noneBody}
        </Callout>

        <ol className="flex flex-col gap-4">
          {comparison.ranked.map((estimate) => (
            <li key={estimate.provider}>
              <RouteCard
                estimate={estimate}
                updatedAt={readingFor(estimate.provider)?.updatedAt ?? null}
                isSelected={selected?.provider === estimate.provider}
                onSelect={() => setChosen(estimate.provider)}
                t={t}
                f={f}
              />
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-4 text-[1rem] text-ink-strong">
          <div>
            <h3 className="font-bold">{t.unrankedTitle}</h3>
            <ul className="mt-1 list-disc pl-5">
              {comparison.unranked.map((item) => (
                <li key={item.provider}>
                  <strong>{NAMES[item.provider]}:</strong> {t.unranked[item.reason]}
                </li>
              ))}
              {UNRANKED_PAYONEER_ROUTES.map((route) => (
                <li key={route.name}>
                  <strong>Payoneer → {route.name}</strong> ({t.endToEnd(f.percent(route.fee, 1))}):{' '}
                  {t[route.reason]}
                </li>
              ))}
            </ul>
          </div>
          <ul className="flex flex-col gap-1.5">
            {(['published', 'estimate', 'verified'] as const).map((kind) => (
              <li key={kind}>
                <EvidenceTag kind={kind} t={t} /> {t.evidenceHelp[kind]}
              </li>
            ))}
          </ul>
          <p>{t.verifiedCount(verifiedQuotes.length)}</p>
          <p>{t.neutral}</p>
        </div>
      </section>

      {/* 2. What it keeps --------------------------------------------------- */}
      {selected ? (
        <section className="flex flex-col gap-5" aria-labelledby="conserva">
          <StepHeading id="conserva" step={t.step(2)} title={t.keeps} />
          <p className="max-w-[44rem] text-ink-strong">{t.keepsIntro(f.ars(pesos))}</p>

          <Card className="flex flex-col gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <MonthField id="desde" label={t.from} value={start} onChange={setStart} f={f} />
              <MonthField id="hasta" label={t.to} value={end} onChange={setEnd} f={f} />
            </div>

            {savings ? (
              <>
                <p className="font-bold">{t.inflation(f.percent(savings.inflation))}</p>
                <ul className="flex flex-col gap-5">
                  {savings.results.map((result) => (
                    <li key={result.option} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <strong>{t.options[result.option]}</strong>
                        <span className="text-[1.25rem] font-bold tabular">{f.ars(result.real)}</span>
                      </div>
                      <ProgressBar
                        percent={result.kept * 100}
                        height={14}
                        label={`${t.options[result.option]}: ${f.percent(result.kept)}`}
                      />
                      <span className="text-[1rem] text-ink-strong">
                        {result.kept >= 1
                          ? t.grew(f.percent(result.kept - 1, 1))
                          : t.kept(f.percent(result.kept, 1))}
                      </span>
                    </li>
                  ))}
                </ul>
                {savings.missing.map((option) => (
                  <p key={option} className="text-ink-muted">
                    {t.missing(t.options[option])}
                  </p>
                ))}
              </>
            ) : (
              <p role="status">{t.badPeriod}</p>
            )}
          </Card>

          <Callout tone="info" title={t.recordTitle}>
            {t.record({
              periods: RECORD.periods,
              fund: RECORD.fundBeatMep,
              fi: RECORD.fundBeatInflation,
              mi: RECORD.mepBeatInflation,
            })}
          </Callout>
          <p className="text-[1rem] text-ink-muted">
            <SourceLink url={history.source}>argentinadatos.com</SourceLink>.{' '}
            {t.savingsSource(f.date(history.generatedOn))}
          </p>
        </section>
      ) : null}

      {/* 3. What it buys ---------------------------------------------------- */}
      <section className="flex flex-col gap-5" aria-labelledby="cubre">
        <StepHeading id="cubre" step={t.step(3)} title={t.buys} />

        {selected ? (
          <Card className="grid gap-6 md:grid-cols-[1fr_1.6fr]">
            <MoneyField
              id="gastos"
              label={t.cost}
              hint={t.costHint}
              code="ARS"
              value={cost}
              onChange={setCost}
              f={f}
            />
            <div aria-live="polite" className="flex flex-col justify-center gap-4">
              {cost > 0 ? (
                <>
                  <div>
                    <p className="text-ink-strong">{t.today}</p>
                    <p className="text-[2.25rem] font-bold leading-tight tabular">
                      {t.months(f.number(monthsCovered(pesos, cost)!, 1))}
                    </p>
                  </div>
                  {savings ? (
                    <div>
                      <p className="text-[1rem] text-ink-strong">{t.after(f.month(start), f.month(end))}</p>
                      <dl className="mt-2 flex flex-col gap-1">
                        {savings.results.map((result) => (
                          <div key={result.option} className="flex justify-between gap-4">
                            <dt>{t.options[result.option]}</dt>
                            <dd className="font-bold tabular">
                              {t.months(f.number(monthsCovered(result.real, cost)!, 1))}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-ink-muted">{t.costEmpty}</p>
              )}
            </div>
          </Card>
        ) : null}

        <div className="flex max-w-[44rem] flex-col gap-3">
          <h3 className="text-[1.25rem] font-bold">{t.researchTitle}</h3>
          <p>{t.research}</p>
          <p>{t.rent(f.number(RENT_EXAMPLE.cashMonths, 1), f.number(RENT_EXAMPLE.mepMonths, 1))}</p>
          <p className="text-[1rem] text-ink-muted">{t.researchLimit}</p>
          <p>
            <SourceLink url={RESEARCH.pageUrl}>{t.researchLink}</SourceLink>
          </p>
        </div>
      </section>
    </div>
  )
}

/* Pieces ------------------------------------------------------------------- */

function StepHeading({ id, step, title }: { id: string; step: string; title: string }) {
  return (
    <div>
      <p className="text-[1rem] text-ink-muted">{step}</p>
      <h2 id={id} className="text-[1.625rem] font-bold">
        {title}
      </h2>
    </div>
  )
}

function SourceLink({ url, children }: { url: string; children: React.ReactNode }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="font-bold text-violet-deep underline underline-offset-4"
    >
      {children}
    </a>
  )
}

const EVIDENCE_STYLE: Record<Evidence, string> = {
  published: 'border-violet-line bg-violet-soft text-violet-deep',
  estimate: 'border-amber-line bg-amber-soft text-amber-deep',
  verified: 'border-green-line bg-green-soft text-green-deep',
}

function EvidenceTag({ kind, t }: { kind: Evidence; t: Copy }) {
  return (
    <span
      className={cn(
        'inline-block rounded-md border px-2 py-0.5 text-[0.875rem] font-bold',
        EVIDENCE_STYLE[kind],
      )}
    >
      {t.evidence[kind]}
    </span>
  )
}

function MoneyField({
  id,
  label,
  hint,
  code,
  value,
  onChange,
  f,
}: {
  id: string
  label: string
  hint?: string
  code: 'USD' | 'ARS'
  value: number
  onChange: (value: number) => void
  f: Format
}) {
  return (
    <Field htmlFor={id} label={label} hint={hint}>
      <div className={cn(fieldShell, fieldBorder())}>
        <span aria-hidden="true" className="text-ink-muted">
          {code === 'USD' ? 'US$' : '$'}
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={value > 0 ? f.number(value) : ''}
          placeholder="0"
          onChange={(event) =>
            onChange(Number(event.target.value.replace(/\D/g, '').slice(0, 11)) || 0)
          }
          className="w-full min-w-0 bg-transparent text-[1.375rem] font-bold tabular outline-none"
        />
        <span className="text-[0.9375rem] text-ink-muted">{code}</span>
      </div>
    </Field>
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
    <Field htmlFor={id} label={label}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(fieldShell, fieldBorder())}
      >
        {MONTHS.map((point) => (
          <option key={point.month} value={point.month}>
            {f.month(point.month)}
          </option>
        ))}
      </select>
    </Field>
  )
}

function stepCost(step: FeeStep, t: Copy, f: Format): string {
  if (step.note === 'arqConvert') return t.inRate
  if (step.usdHigh === 0) return t.free
  if (step.usdLow === step.usdHigh) return `− ${f.usd(step.usdHigh)}`
  return `− ${f.usd(step.usdLow)} / ${f.usd(step.usdHigh)}`
}

function RouteCard({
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
  t: Copy
  f: Format
}) {
  const { provider, low, high } = estimate
  const isRange = Math.round(low) !== Math.round(high)
  const usesPayoneer = provider !== 'arq'
  const sources = [...PAYOUT_SOURCES[provider], ...(usesPayoneer ? PAYOUT_SOURCES.payoneer : [])]

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h3 className="text-[1.1875rem] font-bold">{NAMES[provider]}</h3>
          <p className="text-[1.5rem] font-bold leading-snug tabular">
            {isRange ? t.between(f.ars(low), f.ars(high)) : f.ars(high)}{' '}
            <span className="text-[1rem] font-normal text-ink-muted">ARS</span>
          </p>
          <p>
            <EvidenceTag kind="estimate" t={t} />
          </p>
        </div>
        <Button
          tone={isSelected ? 'primary' : 'secondary'}
          size="md"
          aria-pressed={isSelected}
          onClick={onSelect}
          className="shrink-0"
        >
          {isSelected ? t.using : t.use}
        </Button>
      </div>

      {estimate.days > 1 ? <p>{t.days(estimate.days)}</p> : null}
      {estimate.days === 1 && estimate.transfers > 1 ? <p>{t.transfers(estimate.transfers)}</p> : null}

      <details className="border-t border-rule-soft pt-3">
        <summary className="cursor-pointer py-1 font-bold text-violet-deep">{t.detail}</summary>
        <ul className="mt-3 flex flex-col gap-4">
          {estimate.steps.map((step) => (
            <li key={step.note} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-bold">
                  {t.kinds[step.kind]} <EvidenceTag kind={step.evidence} t={t} />
                </span>
                <span className="font-bold tabular">{stepCost(step, t, f)}</span>
              </div>
              <span className="text-[1rem] text-ink-strong">{t.notes[step.note]}</span>
            </li>
          ))}
        </ul>
        {updatedAt ? (
          <p className="mt-4 text-[1rem]">
            {t.rateLine(`$ ${f.number(estimate.rate, 2)}`, f.dateTime(updatedAt))}
          </p>
        ) : null}
        <ul className="mt-3 flex flex-col gap-1.5 text-[1rem] text-ink-muted">
          {sources.map((source) => (
            <li key={source.url}>
              <SourceLink url={source.url}>{source.label}</SourceLink>,{' '}
              {t.checked(f.date(source.checkedOn))}
              {source.readVia === 'excerpt' ? ` (${t.readExcerpt})` : ''}
            </li>
          ))}
          <li>
            <SourceLink url={RATE_SOURCE[provider].url}>{RATE_SOURCE[provider].label}</SourceLink>
          </li>
        </ul>
      </details>
    </Card>
  )
}

const RATE_SOURCE: Record<ProviderId, { label: string; url: string }> = {
  arq: { label: 'ComparaDólar', url: 'https://comparadolar.ar' },
  bitso: { label: 'Bitso API: USD/ARS', url: 'https://api.bitso.com/v3/ticker/?book=usd_ars' },
  prex: { label: 'DolarAPI: MEP', url: 'https://dolarapi.com/v1/dolares/bolsa' },
}
