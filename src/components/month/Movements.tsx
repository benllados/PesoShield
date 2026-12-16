'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { Field, Segmented, cn, inputStyle } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import { movementTitle } from '@/lib/names'
import { categoryName, type PensionDetails, type Transaction } from '@/lib/types'

type Filter = 'todos' | Transaction['type']

/** Accents and case are ignored, so "farmacia" finds "Farmácia". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function Movements({
  movements,
  onEdit,
  onDelete,
}: {
  /** One month's movements. */
  movements: readonly Transaction[]
  onEdit: (movement: Transaction) => void
  onDelete: (movement: Transaction) => void
}) {
  const { t, f, lang } = useLocale()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('todos')

  const shown = useMemo(() => {
    const needle = plain(query.trim())
    return movements
      .filter((tx) => filter === 'todos' || tx.type === filter)
      .filter((tx) => {
        const category = tx.type === 'gasto' ? categoryName(tx.category, lang) : t('Ingreso', 'Income')
        return plain(`${movementTitle(tx, lang)} ${category}`).includes(needle)
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [movements, query, filter, lang, t])

  if (movements.length === 0) {
    return (
      <p className="max-w-[34rem] text-muted">
        {t(
          'Todavía no hay movimientos este mes. Agregá un gasto o un ingreso para empezar.',
          'No movements this month yet. Add an expense or some income to start.',
        )}
      </p>
    )
  }

  return (
    <>
      <div className="mb-8 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <Field id="buscar" label={t('Buscar', 'Search')}>
          <input
            id="buscar"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={inputStyle}
          />
        </Field>
        <Segmented<Filter>
          label={t('Mostrar', 'Show')}
          hideLabel
          value={filter}
          options={[
            { value: 'todos', label: t('Todos', 'All') },
            { value: 'gasto', label: t('Gastos', 'Expenses') },
            { value: 'ingreso', label: t('Ingresos', 'Income') },
          ]}
          onChange={setFilter}
        />
      </div>

      <p role="status" className={shown.length > 0 ? 'sr-only' : 'text-muted'}>
        {shown.length > 0
          ? t(`Movimientos: ${shown.length}`, `Movements: ${shown.length}`)
          : t('Ningún movimiento coincide.', 'No movements match.')}
      </p>

      <ul className={shown.length > 0 ? 'rows' : undefined}>
        {shown.map((tx) => {
          const income = tx.type === 'ingreso'
          const kind = income ? t('Ingreso', 'Income') : categoryName(tx.category, lang)
          const name = movementTitle(tx, lang)
          const title = name || kind
          return (
            <li
              key={tx.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-6 py-4 md:grid-cols-[1fr_auto_auto] md:gap-x-10"
            >
              <div className="min-w-0">
                <p className="break-words text-xl">{title}</p>
                <p className="text-base text-muted">
                  {f.day(tx.date)}
                  {name ? `, ${kind}` : ''}
                </p>
                {tx.pension ? <PensionNote pension={tx.pension} /> : null}
              </div>
              <p className={cn('figure text-right text-xl', income && 'text-green')}>
                {income ? '+' : '−'}
                {f.ars(tx.amount)}
              </p>
              <div className="flex gap-5 text-base max-md:col-span-2">
                {tx.pension ? (
                  // Only the entry's id: an address ends up in histories and logs, so no amounts.
                  <Link href={`/convertir?ingreso=${encodeURIComponent(tx.id)}`} className="link inline-flex min-h-11 items-center">
                    {t('Ver en dólares', 'See in dollars')}
                    <span className="sr-only"> {title}</span>
                  </Link>
                ) : null}
                <button type="button" onClick={() => onEdit(tx)} className="link min-h-11 min-w-11 text-left">
                  {t('Editar', 'Edit')}
                  <span className="sr-only"> {title}</span>
                </button>
                <button type="button" onClick={() => onDelete(tx)} className="link min-h-11 min-w-11 text-left">
                  {t('Borrar', 'Delete')}
                  <span className="sr-only"> {title}</span>
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** What the statement said, so deductions are visible without counting as spending. */
function PensionNote({ pension }: { pension: PensionDetails }) {
  const { t, f } = useLocale()
  const money = (value: number) => f.money(value, pension.currency)
  const parts = [
    pension.currency !== 'ARS' && t(`Cobraste ${money(pension.net)}`, `Paid as ${money(pension.net)}`),
    pension.gross !== null && t(`Bruto ${money(pension.gross)}`, `Gross ${money(pension.gross)}`),
    pension.deductions ? t(`descuentos ${money(pension.deductions)}`, `deductions ${money(pension.deductions)}`) : null,
    pension.aguinaldo && t(`aguinaldo ${money(pension.aguinaldo)}`, `aguinaldo ${money(pension.aguinaldo)}`),
    pension.bonus && t(`bono ${money(pension.bonus)}`, `bonus ${money(pension.bonus)}`),
  ].filter(Boolean)
  return parts.length > 0 ? <p className="text-base text-muted">{parts.join(', ')}</p> : null
}
