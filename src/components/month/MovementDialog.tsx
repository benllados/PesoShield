'use client'

import { useState } from 'react'

import { Dialog } from '@/components/Dialog'
import { AmountInput, Button, Field, Segmented, cn, inputStyle } from '@/components/ui'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { useLocale } from '@/lib/locale'
import { movementTitle } from '@/lib/names'
import { BUDGET_CATEGORIES, type Bill, type CategoryKey, type Transaction } from '@/lib/types'

/** Adds or edits one movement. */
export function MovementDialog({
  movement,
  paying = null,
  defaultDate,
  onSave,
  onClose,
}: {
  /** Null to add a new one. */
  movement: Transaction | null
  /** The recurring cost this pays, and for which month. */
  paying?: { bill: Bill; month: string } | null
  defaultDate: string
  /** `nextAmount` is set when the recurring cost should expect this amount from now on. */
  onSave: (movement: Transaction, nextAmount: number | null) => void
  onClose: () => void
}) {
  const { t, lang } = useLocale()
  const [initial] = useState(() => ({
    type: movement?.type ?? ('gasto' as const),
    amount: movement?.amount ?? paying?.bill.amount ?? 0,
    category: movement?.category ?? paying?.bill.category ?? BUDGET_CATEGORIES[0].key,
    date: movement?.date ?? defaultDate,
    description: movement ? movementTitle(movement, lang) : (paying?.bill.name ?? ''),
  }))
  const [draft, setDraft] = useState<Omit<Transaction, 'id'>>(initial)
  const [keepAmount, setKeepAmount] = useState(true)
  const [id] = useState(() => movement?.id ?? newId())
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<'amount' | 'date' | null>(null)

  const set = (change: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...change }))

  function requestClose() {
    if (JSON.stringify(draft) === JSON.stringify(initial)) onClose()
    else setAsking(true)
  }

  function save(event: React.FormEvent) {
    event.preventDefault()
    const problem = draft.amount <= 0 ? 'amount' : !draft.date || draft.date > todayISO() ? 'date' : null
    setError(problem)
    if (problem) {
      document.getElementById(problem === 'amount' ? 'mov-monto' : 'mov-fecha')?.focus()
      return
    }
    const next = paying && keepAmount && draft.amount !== paying.bill.amount ? draft.amount : null
    const movementToSave: Transaction = {
      ...draft,
      id,
      description: draft.description.trim(),
      category: draft.type === 'ingreso' ? 'otros' : draft.category,
      // Renaming it, or making it an expense, drops the automatic name.
      payout:
        draft.type === 'ingreso' && draft.description === initial.description
          ? movement?.payout
          : undefined,
      bill:
        draft.type !== 'gasto' ? undefined : paying ? { id: paying.bill.id, month: paying.month } : movement?.bill,
    }
    onSave(movementToSave, next)
  }

  return (
    <Dialog titleId="mov-titulo" focusId="mov-monto" onRequestClose={requestClose} onClosed={onClose}>
      <form onSubmit={save} noValidate className="flex flex-col gap-7 p-6 sm:p-9">
        <h2 id="mov-titulo" className="text-3xl">
          {paying ? t(`Pagaste: ${paying.bill.name}`, `You paid: ${paying.bill.name}`) : movement ? t('Editar movimiento', 'Edit transaction') : t('Agregar movimiento', 'Add transaction')}
        </h2>

        {paying ? null : (
        <Segmented
          label={t('Tipo', 'Type')}
          value={draft.type}
          options={[
            { value: 'gasto', label: t('Gasto', 'Expense') },
            { value: 'ingreso', label: t('Ingreso', 'Income') },
          ]}
          onChange={(type) => set({ type })}
        />
        )}

        <Field
          id="mov-monto"
          label={t('Monto en pesos', 'Amount in pesos')}
          error={error === 'amount' ? t('Escribí un monto mayor a cero.', 'Enter an amount above zero.') : null}
        >
          <AmountInput
            id="mov-monto"
            currency="ARS"
            value={draft.amount}
            onChange={(amount) => {
              set({ amount })
              setError(null)
            }}
            describedBy={error === 'amount' ? 'mov-monto-error' : undefined}
          />
        </Field>

        <div className="grid gap-6 sm:grid-cols-2">
          {draft.type === 'gasto' && !paying ? (
            <Field id="mov-categoria" label={t('Categoría', 'Category')}>
              <select
                id="mov-categoria"
                value={draft.category}
                onChange={(event) => set({ category: event.target.value as CategoryKey })}
                className={cn(inputStyle, 'select')}
              >
                {BUDGET_CATEGORIES.map((category) => (
                  <option key={category.key} value={category.key}>
                    {category[lang]}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field
            id="mov-fecha"
            label={t('Fecha', 'Date')}
            error={error === 'date' ? t('Elegí una fecha hasta hoy.', 'Choose a date up to today.') : null}
          >
            <input
              id="mov-fecha"
              type="date"
              value={draft.date}
              max={todayISO()}
              aria-describedby={error === 'date' ? 'mov-fecha-error' : undefined}
              onChange={(event) => {
                set({ date: event.target.value })
                setError(null)
              }}
              className={inputStyle}
            />
          </Field>
        </div>

        {paying && draft.amount > 0 && draft.amount !== paying.bill.amount ? (
          <label className="flex min-h-11 items-center gap-3 text-base">
            <input type="checkbox" checked={keepAmount} onChange={(event) => setKeepAmount(event.target.checked)} className="size-6 shrink-0 accent-ink" />
            {t('Usar este monto para los próximos meses', 'Use this amount for the coming months')}
          </label>
        ) : null}

        {paying ? null : (
        <Field id="mov-descripcion" label={t('Descripción (opcional)', 'Description (optional)')}>
          <input
            id="mov-descripcion"
            type="text"
            maxLength={80}
            value={draft.description}
            onChange={(event) => set({ description: event.target.value })}
            className={inputStyle}
          />
        </Field>
        )}

        {asking ? (
          <div role="alert" className="border-t border-line pt-6">
            <p className="mb-4">{t('Hay cambios sin guardar.', 'You have unsaved changes.')}</p>
            <div className="flex flex-wrap gap-3">
              <Button autoFocus className="flex-1" onClick={() => setAsking(false)}>
                {t('Seguir editando', 'Keep editing')}
              </Button>
              <Button tone="outline" onClick={onClose}>
                {t('Descartar', 'Discard')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-3">
            <Button type="submit" className="flex-1">
              {t('Guardar', 'Save')}
            </Button>
            <Button tone="outline" onClick={requestClose}>
              {t('Cancelar', 'Cancel')}
            </Button>
          </div>
        )}
      </form>
    </Dialog>
  )
}
