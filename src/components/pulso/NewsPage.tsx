'use client'

import Link from 'next/link'

import { cn } from '@/components/ui'
import { CATEGORY_NAMES, COUNTRY_NAMES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { CATEGORIES, COUNTRIES, type Brief, type Category, type Country } from '@/lib/pulso/contract'

import { BriefRow, ShowRest, useBriefList } from './BriefList'
import { Filters } from './Filters'
import { Day, Empty, PageTop, PulsoPage, Status, isExample } from './parts'
import { realDay } from './words'

export function NewsPage({ briefs, toldIn, updatedAt, country, category }: { briefs: Brief[]; toldIn: Record<string, string>; updatedAt: string | null; country: Country | null; category: Category | null }) {
  const { t, lang, f } = useLocale()

  return (
    <PulsoPage title={['Novedades', 'News']} example={isExample(...briefs)}>
      <PageTop title={t('Novedades', 'News')} footage="ayuda">
        {t('Qué pasó en fintech, bancos y pagos en cinco países, resumido con sus fuentes.', 'What happened in fintech, banking and payments in five countries, summed up with sources.')}
      </PageTop>

      <Filters
        path="/pulso/novedades"
        count={t(`${briefs.length} ${briefs.length === 1 ? 'novedad' : 'novedades'}`, `${briefs.length} ${briefs.length === 1 ? 'item' : 'items'}`)}
        note={
          updatedAt ? (
            <span>
              {t('Actualizado el', 'Updated')} <time dateTime={updatedAt}>{f.dateTime(updatedAt)}</time>
            </span>
          ) : null
        }
        groups={[
          {
            key: 'pais',
            label: t('País', 'Country'),
            all: t('Todos los países', 'All countries'),
            value: country,
            options: COUNTRIES.map((value) => ({ value, label: COUNTRY_NAMES[value][lang] })),
          },
          {
            key: 'tema',
            label: t('Tema', 'Topic'),
            all: t('Todos los temas', 'All topics'),
            value: category,
            options: CATEGORIES.map((value) => ({ value, label: CATEGORY_NAMES[value][lang] })),
          },
        ]}
      />

      <div className="wrap pb-20 pt-2">
        {briefs.length ? (
          <NewsList key={`${country} ${category}`} briefs={briefs} toldIn={toldIn} />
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

function NewsList({ briefs, toldIn }: { briefs: Brief[]; toldIn: Record<string, string> }) {
  const { t, f } = useLocale()
  const days = groupByDay(briefs)
  const { list, row, isLate, all, rest, showAll } = useBriefList(days.flatMap(([, items]) => items), toldIn)
  return (
    <div ref={list}>
      {days.map(([day, items]) => {
        const late = isLate(items[0].id)
        return (
          <section
            key={day ?? 'none'}
            aria-label={day ? f.date(day) : t('Sin fecha', 'No date')}
            data-late={late || undefined}
            className={cn('grid gap-x-8 border-b border-ink last:border-b-0 lg:grid-cols-[9rem_1fr] print:grid', late && !all && 'hidden')}
          >
            <h2 className="pt-5 font-medium leading-snug tracking-normal lg:sticky lg:top-16 lg:self-start lg:pb-4 lg:text-lg lg:pt-5">
              <Day value={day} />
            </h2>
            <ul className="[&>li+li]:border-t [&>li+li]:border-line">
              {items.map((brief) => (
                <BriefRow key={brief.id} brief={brief} {...row(brief.id)}>
                  {brief.kind === 'regulation' ? (
                    <p className="mt-3 text-[0.9375rem]">
                      <Status brief={brief} />
                    </p>
                  ) : null}
                </BriefRow>
              ))}
            </ul>
          </section>
        )
      })}
      {all ? null : <ShowRest count={rest} onClick={showAll} />}
    </div>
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
