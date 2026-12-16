'use client'

import Link from 'next/link'
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { readAmount } from '@/lib/amount'
import { useLocale } from '@/lib/locale'

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

type Tone = 'dark' | 'yellow' | 'outline'

const TONES: Record<Tone, string> = {
  dark: 'bg-night text-white hover:bg-[#2a303a]',
  yellow: 'bg-taxi text-ink hover:bg-[#ffd65f]',
  outline: 'border border-ink text-ink hover:bg-ink hover:text-white',
}

const BUTTON =
  'inline-flex min-h-13 items-center justify-center rounded-control px-7 font-medium transition duration-200 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50'

export function Button({
  tone = 'dark',
  className,
  ...rest
}: { tone?: Tone } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn(BUTTON, TONES[tone], className)} {...rest} />
}

export function ButtonLink({
  href,
  tone = 'dark',
  className,
  children,
}: {
  href: string
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <Link href={href} className={cn(BUTTON, TONES[tone], className)}>
      {children}
    </Link>
  )
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="link">
      {children}
    </a>
  )
}

/** A row of mutually exclusive choices. */
export function Segmented<T extends string | number>({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
}: {
  label: string
  hideLabel?: boolean
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 text-base'}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              'min-h-12 rounded-control border px-4 py-2 text-left text-base transition duration-200 active:scale-[.98]',
              value === option.value
                ? 'border-ink bg-ink text-white'
                : 'border-field bg-white text-ink hover:border-ink',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: ReactNode
  hint?: ReactNode
  error?: string | null
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <label htmlFor={id} className="mb-2 text-base text-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-base font-medium text-red">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-2 text-base text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export const inputStyle =
  'h-13 w-full min-w-0 rounded-control border border-field bg-white px-3.5 text-ink outline-offset-2'

/** Larger than any real payment or monthly cost; stops a slip from breaking the layout. */
const MAX_AMOUNT = { USD: 99_999_999.99, EUR: 99_999_999.99, ARS: 99_999_999_999 }

/** A money input that groups digits as they are typed and accepts cents. */
export function AmountInput({
  id,
  currency,
  value,
  onChange,
  describedBy,
  large = true,
  className,
}: {
  id: string
  currency: keyof typeof MAX_AMOUNT
  value: number
  onChange: (value: number) => void
  describedBy?: string
  large?: boolean
  className?: string
}) {
  const { f, lang } = useLocale()
  // Holds unfinished cents ("1.500," or "1.500,5") until the field is left.
  const [draft, setDraft] = useState<{ text: string; value: number } | null>(null)
  const formatted = value > 0 ? f.number(value, Number.isInteger(value) ? 0 : 2) : ''

  function change(event: React.ChangeEvent<HTMLInputElement>) {
    const kind = (event.nativeEvent as InputEvent).inputType ?? ''
    const decimal = lang === 'es' ? ',' : '.'
    const reading = readAmount(
      event.target.value,
      decimal,
      kind.startsWith('delete') ? 'delete' : kind === 'insertText' ? 'type' : 'paste',
    )
    if (reading.value > MAX_AMOUNT[currency]) return
    setDraft(
      reading.cents === null
        ? null
        : {
            text: `${f.number(Math.trunc(reading.value))}${decimal}${reading.cents}`,
            value: reading.value,
          },
    )
    onChange(reading.value)
  }

  return (
    <div
      className={cn(
        'flex items-baseline gap-2 border-b-2 border-ink focus-within:outline-3 focus-within:outline-offset-4 focus-within:outline-ink',
        large ? 'text-[clamp(2.25rem,4vw,3.5rem)] leading-tight' : 'text-2xl leading-normal',
        className,
      )}
    >
      <span aria-hidden="true">{currency === 'USD' ? 'US$' : currency === 'EUR' ? '€' : f.peso}</span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-describedby={describedBy}
        value={draft && draft.value === value ? draft.text : formatted}
        placeholder="0"
        onChange={change}
        onBlur={() => setDraft(null)}
        className={cn(
          'figure w-full min-w-0 bg-transparent shadow-none outline-none placeholder:text-field',
          !large && 'min-h-11',
        )}
      />
    </div>
  )
}

export function Bar({
  percent,
  label,
  color = 'bg-taxi',
  className = 'h-4',
  mark,
}: {
  percent: number
  label: string
  color?: string
  className?: string
  /** Draws a dashed reference line at this percentage. */
  mark?: number
}) {
  return (
    <div role="img" aria-label={label} className={cn('relative w-full bg-line', className)}>
      {/* The dark edge marks where the value ends; yellow on grey is too faint alone. */}
      <div className={cn('h-full transition-[width] duration-500 ease-out', percent > 0 && 'border-r-3 border-ink', color)} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
      {mark !== undefined ? (
        <span
          className="absolute -inset-y-2 border-l-2 border-dashed border-ink"
          style={{ left: `${mark}%` }}
        />
      ) : null}
    </div>
  )
}
