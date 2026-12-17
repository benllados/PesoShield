'use client'

import Link from 'next/link'

import type { Company } from '@/data/pulso/types'
import { useLocale } from '@/lib/locale'
import type { Brief } from '@/lib/pulso/contract'

import { Day, ExampleTag } from './parts'
import { countryName, eventName, realDay } from './words'

/** One row per company with its latest dated move, newest first. Rows stack on phones. */
export function RadarTable({ companies, briefs }: { companies: Company[]; briefs: Brief[] }) {
  const { t, lang } = useLocale()
  const day = (brief?: Brief) => realDay(brief?.date) ?? ''
  const rows = companies
    .map((company) => {
      const own = briefs.filter((brief) => brief.company === company.slug).sort((a, b) => day(b).localeCompare(day(a)))
      return { company, latest: own[0] as Brief | undefined, count: own.length }
    })
    .sort((a, b) => day(b.latest).localeCompare(day(a.latest)))

  return (
    <table role="table" className="pulso-table">
      <caption className="sr-only">{t('Lo último de cada empresa, de lo más nuevo a lo más viejo', 'The latest from each company, newest first')}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className="w-[30%]">{t('Empresa', 'Company')}</th>
          <th role="columnheader" scope="col">{t('Lo último', 'Latest')}</th>
          <th role="columnheader" scope="col" className="w-32">{t('Fecha', 'Date')}</th>
          <th role="columnheader" scope="col" className="w-52">{t('Países que seguimos', 'Countries we follow')}</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(({ company, latest, count }) => (
          <tr role="row" key={company.slug}>
            <th role="rowheader" scope="row">
              <Link href={`/pulso/radar/${company.slug}`} className="link inline-flex min-h-11 items-center text-xl lg:min-h-0">
                {company.name}
              </Link>
              <span className="block text-sm leading-snug text-muted lg:mt-1">{company.what[lang]}</span>
            </th>
            <td role="cell" className={latest ? 'max-lg:mt-2' : 'text-muted max-lg:mt-2'}>
              {latest ? (
                <>
                  <Link href={`/pulso/radar/${company.slug}#${latest.id}`} className="block leading-snug underline-offset-4 hover:underline max-lg:py-2.5">
                    <ExampleTag mode={latest.mode} />
                    {latest.headline[lang]}
                  </Link>
                  <span className="text-sm text-muted">
                    {[eventName(latest.event, lang), count > 1 ? t(`${count} novedades en total`, `${count} items in total`) : null].filter(Boolean).join(', ')}
                  </span>
                </>
              ) : (
                t('Sin novedades publicadas', 'No news published')
              )}
            </td>
            <td role="cell" className={latest ? 'text-sm text-muted lg:pt-[0.95rem]' : 'text-sm text-muted max-lg:hidden'}>
              {latest ? <Day value={latest.date} /> : null}
            </td>
            <td role="cell" className="text-sm text-muted lg:pt-[0.95rem] max-lg:hidden">
              {company.markets.map((market) => countryName(market, lang)).join(', ')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
