'use client'

import Link from 'next/link'

import { CATEGORY_NAMES, COMPANIES, COUNTRY_NAMES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { CATEGORIES, COUNTRIES, type Brief, type Category, type Country } from '@/lib/pulso/contract'

import { Filters } from './Filters'
import { Day, Empty, Facts, PageTop, PulsoPage, Sources, Status, isExample } from './parts'
import { realDay } from './words'

export function NewsPage({ briefs, updatedAt, country, category }: { briefs: Brief[]; updatedAt: string | null; country: Country | null; category: Category | null }) {
  const { t, lang, f } = useLocale()
  const days = groupByDay(briefs)

  return (
    <PulsoPage title={['Novedades', 'News']} example={isExample(...briefs)}>
      <PageTop title={t('Novedades', 'News')}>
        <p>
          {t(
            'Fintech, bancos, pagos y activos digitales en cinco países. Cada texto resume las fuentes que cita.',
            'Fintech, banking, payments and digital assets in five countries. Each text sums up the sources it cites.',
          )}
        </p>
        {updatedAt ? (
          <p className="mt-1 text-sm">
            {t('Actualizado el', 'Updated')} <time dateTime={updatedAt}>{f.dateTime(updatedAt)}</time>
          </p>
        ) : null}
      </PageTop>

      <Filters
        path="/pulso/novedades"
        groups={[
          {
            key: 'pais',
            label: t('País', 'Country'),
            all: t('Todos', 'All'),
            value: country,
            options: COUNTRIES.map((value) => ({ value, label: COUNTRY_NAMES[value][lang] })),
          },
          {
            key: 'tema',
            label: t('Tema', 'Topic'),
            all: t('Todos', 'All'),
            value: category,
            options: CATEGORIES.map((value) => ({ value, label: CATEGORY_NAMES[value][lang] })),
          },
        ]}
      />

      <div className="wrap pb-20 pt-8 lg:pt-10">
        <p role="status" className="sr-only">
          {t(`${briefs.length} novedades`, `${briefs.length} items`)}
        </p>
        {days.length ? (
          days.map(([day, items]) => (
            <section key={day ?? 'none'} aria-label={day ? f.date(day) : t('Sin fecha', 'No date')} className="grid gap-x-10 border-t-2 border-ink pb-10 lg:grid-cols-[10rem_1fr]">
              <h2 className="pt-4 text-xl leading-tight lg:sticky lg:top-16 lg:self-start">
                <Day value={day} />
              </h2>
              <ul className="[&>li+li]:border-t [&>li+li]:border-line">
                {items.map((brief) => (
                  <NewsItem key={brief.id} brief={brief} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <Empty title={country || category ? t('No hay novedades con estos filtros', 'No news with these filters') : t('Todavía no hay novedades publicadas', 'No news published yet')}>
            <p>
              {t(
                'Publicamos una vez por semana y solo lo que tiene una fuente. Si buscás algo puntual, preguntalo.',
                'We publish once a week, and only what has a source. If you’re after something specific, ask.',
              )}
            </p>
            <p className="flex flex-wrap gap-x-6 text-ink">
              <Link href="/pulso" className="link inline-flex min-h-11 items-center">
                {t('Hacer una pregunta', 'Ask a question')}
              </Link>
              {country || category ? (
                <Link href="/pulso/novedades" className="link inline-flex min-h-11 items-center">
                  {t('Ver todas las novedades', 'See all news')}
                </Link>
              ) : null}
            </p>
          </Empty>
        )}
      </div>
    </PulsoPage>
  )
}

function NewsItem({ brief }: { brief: Brief }) {
  const { lang } = useLocale()
  const company = COMPANIES.find((item) => item.slug === brief.company)
  return (
    <li id={brief.id} className="scroll-mt-20 pb-6 pt-4 target:bg-mist target:px-4">
      <article className="grid gap-x-10 gap-y-3 lg:grid-cols-[1fr_17rem]">
        <div>
          <h3 className="text-[1.375rem] leading-snug tracking-[-0.01em]">{brief.headline[lang]}</h3>
          <p className="mt-2 max-w-[44rem] leading-relaxed">{brief.summary[lang]}</p>
        </div>
        <div className="flex flex-col gap-1 text-sm lg:pt-1.5">
          <Facts brief={brief} date={false} />
          {brief.kind === 'regulation' ? <Status status={brief.status} /> : null}
          {company ? (
            <p>
              <Link href={`/pulso/radar/${company.slug}`} className="link inline-block py-1 max-lg:py-3">
                {company.name}
              </Link>
            </p>
          ) : null}
          <Sources sources={brief.sources} />
        </div>
      </article>
    </li>
  )
}

/** Newest first; what has no date goes last. */
function groupByDay(briefs: Brief[]): [string | null, Brief[]][] {
  const days = new Map<string | null, Brief[]>()
  for (const brief of briefs) {
    const day = realDay(brief.date)
    days.set(day, [...(days.get(day) ?? []), brief])
  }
  return [...days].sort(([a], [b]) => (b ?? '').localeCompare(a ?? ''))
}
