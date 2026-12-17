'use client'

import Link from 'next/link'

import { cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import { QUESTION_MIN, type LibraryItem } from '@/lib/pulso/contract'

import { Day } from './parts'
import { KIND_NAMES } from './words'

export const optionId = (list: string, index: number) => `${list}-${index}`

/**
 * What is already published, under the question. Focus stays in the field; the
 * arrows only move the mark. The last row is always the new search.
 */
export function Results({
  id,
  query,
  items,
  loaded,
  active,
  settings,
  inline,
  onAsk,
  onOpen,
}: {
  id: string
  query: string
  items: LibraryItem[]
  loaded: boolean
  active: number
  settings: string
  /** Part of the page, instead of a sheet over it. */
  inline: boolean
  onAsk: () => void
  onOpen: () => void
}) {
  const { t, lang } = useLocale()
  const typed = query.trim()
  const heading = !typed
    ? t('Respuestas para empezar', 'Answers to start with')
    : items.length
      ? t('Ya publicado, gratis', 'Already published, free')
      : loaded && typed.length > 2
        ? t('Nada publicado sobre esto todavía', 'Nothing published on this yet')
        : t('Pregunta nueva', 'New question')
  const row = (index: number) =>
    cn('flex min-h-11 cursor-pointer flex-col justify-center px-4 py-2 leading-snug hover:bg-mist @lg:flex-row @lg:items-baseline @lg:justify-between @lg:gap-x-6', index === active && 'bg-mist shadow-[inset_3px_0_0_var(--color-ink)]')

  return (
    <div
      // Pressing here must not take the focus out of the field, which would close the list before the click.
      onMouseDown={(event) => event.preventDefault()}
      className={cn('@container bg-white text-left text-ink', inline ? 'mt-4 border-t border-line' : 'appear absolute inset-x-0 top-full z-30 mt-1.5 rounded-control border border-line')}
    >
      <p id={`${id}-title`} className="px-4 pb-1 pt-3 text-sm text-muted">
        {heading}
      </p>
      <ul id={id} role="listbox" aria-labelledby={`${id}-title`} className="pb-1.5 text-base">
        {items.map((item, index) => (
          <li key={item.href} role="none">
            <Link id={optionId(id, index)} role="option" aria-selected={index === active} tabIndex={-1} href={item.href} onClick={onOpen} className={row(index)}>
              <span className="line-clamp-2">{item.title[lang]}</span>
              <span className="shrink-0 text-sm text-muted">
                {KIND_NAMES[item.kind][lang]}
                {item.date ? (
                  <>
                    , <Day value={item.date} />
                  </>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
        {typed ? (
          <li id={optionId(id, items.length)} role="option" aria-selected={items.length === active} onClick={onAsk} className={cn(row(items.length), items.length > 0 && 'mt-1.5 border-t border-line pt-3.5')}>
            <span className="font-medium">{t('Preguntar esto con fuentes nuevas', 'Ask this, with new sources')}</span>
            <span className="text-sm text-muted @lg:text-right">
              {typed.length < QUESTION_MIN ? t('Escribila como una pregunta completa.', 'Write it as a full question.') : settings}
            </span>
          </li>
        ) : null}
      </ul>
    </div>
  )
}
