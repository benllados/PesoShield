'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'

import { AR_TIME_ZONE } from './format'

export type Lang = 'es' | 'en'

const KEY = 'pesoshield-lang'

/** Number and date formats follow the language: 2.577.639 or 2,577,639. */
export function formatters(lang: Lang) {
  const locale = lang === 'es' ? 'es-AR' : 'en-US'
  const peso = lang === 'es' ? '$' : 'ARS'
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)
  const date = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, options).format(new Date(value))
  /** "2026-10" or "2026-10-31", read as a calendar date with no time zone shift. */
  const calendar = (value: string, options: Intl.DateTimeFormatOptions) =>
    date(`${value.length === 7 ? `${value}-15` : value}T12:00:00Z`, { ...options, timeZone: 'UTC' })

  return {
    number,
    /** A bare "$" reads as US dollars in English, so pesos are named there. */
    peso,
    ars: (value: number, digits = 0) =>
      `${value < 0 ? '−' : ''}${peso}\u00a0${number(Math.abs(value), digits)}`,
    usd: (value: number, digits = 0) => `US$\u00a0${number(value, digits)}`,
    /** An amount in the currency it was paid in. */
    money: (value: number, currency: 'ARS' | 'USD' | 'EUR') =>
      `${currency === 'ARS' ? peso : currency === 'USD' ? 'US$' : '€'}\u00a0${number(value, Number.isInteger(value) ? 0 : 2)}`,
    percent: (value: number, digits = 0) => `${number(value * 100, digits)}%`,
    month: (key: string) => calendar(key, { month: 'long', year: 'numeric' }),
    monthName: (key: string) => calendar(key, { month: 'long' }),
    date: (value: string) => calendar(value, { dateStyle: 'medium' }),
    day: (value: string) => calendar(value, { day: 'numeric', month: 'short' }),
    dateTime: (value: string) =>
      date(value, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        ...(lang === 'es' ? { hourCycle: 'h23' as const } : {}),
        timeZone: AR_TIME_ZONE,
      }),
  }
}

export type Format = ReturnType<typeof formatters>
export type Translate = (es: string, en: string) => string

interface LocaleValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Translate
  f: Format
}

const LocaleContext = createContext<LocaleValue | null>(null)

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('es')

  // A ?lang=en link wins over the remembered choice and replaces it, so the
  // language survives the next page load.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('lang')
    let saved: string | null = null
    try {
      saved = localStorage.getItem(KEY)
    } catch {}
    const next = asked ?? saved
    if (next !== 'en' && next !== 'es') return
    setLangState(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {}
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang === 'es' ? 'es-AR' : 'en'
  }, [lang])

  const value = useMemo<LocaleValue>(
    () => ({
      lang,
      setLang: (next) => {
        setLangState(next)
        try {
          localStorage.setItem(KEY, next)
        } catch {}
      },
      t: (es, en) => (lang === 'es' ? es : en),
      f: formatters(lang),
    }),
    [lang],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale(): LocaleValue {
  const value = useContext(LocaleContext)
  if (!value) throw new Error('useLocale must be used inside LocaleProvider')
  return value
}

/**
 * Page metadata is written in Spanish; this keeps the browser tab in the chosen language.
 * The home page passes no name, so its tab always reads "Alcanza".
 */
export function usePageTitle(es = '', en = '') {
  const { t } = useLocale()
  const name = t(es, en)
  const title = name ? `${name} | Alcanza` : 'Alcanza'
  useEffect(() => {
    const apply = () => {
      if (document.title !== title) document.title = title
    }
    apply()
    // Next can insert its own title after the page has loaded.
    const observer = new MutationObserver(apply)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [title])
}
