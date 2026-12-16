'use client'

import Link from 'next/link'

import type { Company } from '@/data/pulso/types'
import { useLocale } from '@/lib/locale'
import type { Brief } from '@/lib/pulso/contract'

import { Day, ExampleTag } from './parts'
import { countryName, realDay } from './words'

const byNewest = (a: Brief, b: Brief) => (realDay(b.date) ?? '').localeCompare(realDay(a.date) ?? '')

/** One row per company with its latest dated move. Rows stack on phones. */
export function CompanyTable({ companies, briefs, compact = false }: { companies: Company[]; briefs: Brief[]; compact?: boolean }) {
  const { t, lang } = useLocale()
  const newest = [...briefs].sort(byNewest)
  const latest = (slug: string) => newest.find((brief) => brief.company === slug)
  // The ones with something to tell go first. The others stay in catalog order.
  const ordered = [...companies].sort((a, b) => {
    const [x, y] = [latest(a.slug), latest(b.slug)]
    return x && y ? byNewest(x, y) : Number(Boolean(y)) - Number(Boolean(x))
  })

  return (
    <table role="table" className="pulso-table">
      <caption className="sr-only">{t('Última novedad de cada empresa', 'Latest news for each company')}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className={compact ? 'w-40' : 'w-72'}>
            {t('Empresa', 'Company')}
          </th>
          <th role="columnheader" scope="col">{t('Última novedad', 'Latest news')}</th>
          {compact ? null : (
            <th role="columnheader" scope="col" className="w-52">
              {t('Mercados que seguimos', 'Markets we follow')}
            </th>
          )}
          <th role="columnheader" scope="col" className="w-44 text-right">
            {t('Fecha', 'Date')}
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {ordered.map((company) => {
          const brief = latest(company.slug)
          return (
            <tr role="row" key={company.slug}>
              <th role="rowheader" scope="row">
                <Link href={`/pulso/radar/${company.slug}`} className="link inline-flex min-h-11 items-center font-medium lg:min-h-0">
                  {company.name}
                </Link>
                {compact ? null : <span className="block text-sm text-muted">{company.what[lang]}</span>}
              </th>
              <td role="cell" className={brief ? undefined : 'text-muted'}>
                {brief ? brief.headline[lang] : t('Sin novedades publicadas', 'No news published')}
              </td>
              {compact ? null : (
                <td role="cell" className="text-sm text-muted">
                  {company.markets.map((market) => countryName(market, lang)).join(', ')}
                </td>
              )}
              <td role="cell" className={brief ? 'text-sm text-muted lg:text-right' : 'text-sm text-muted max-lg:hidden lg:text-right'}>
                {brief ? (
                  <>
                    <ExampleTag mode={brief.mode} />
                    <Day value={brief.date} />
                  </>
                ) : null}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
