'use client'

import { useState } from 'react'

import { Dialog } from '@/components/Dialog'
import { AmountInput, Button, Field, cn, inputStyle } from '@/components/ui'
import { stillToPay, type BillStatus } from '@/lib/bills'
import { newId } from '@/lib/id'
import { useLocale } from '@/lib/locale'
import { BUDGET_CATEGORIES, type Bill, type CategoryKey } from '@/lib/types'

/** Costs that come back every month, and whether each one is paid. */
export function Bills({
  list,
  onAdd,
  onEdit,
  onPay,
}: {
  list: readonly BillStatus[]
  onAdd: () => void
  onEdit: (bill: Bill) => void
  onPay: (bill: Bill) => void
}) {
  const { t, f } = useLocale()
  const left = stillToPay(list)
  const paid = list.reduce((sum, item) => sum + (item.payment?.amount ?? 0), 0)

  return (
    <section className="wrap band">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="title">{t('Gastos fijos', 'Regular costs')}</h2>
        <Button tone="outline" onClick={onAdd}>
          {t('Agregar gasto fijo', 'Add regular cost')}
        </Button>
      </div>

      {list.length === 0 ? (
        <p className="mt-4 max-w-[34rem] text-muted">
          {t(
            'Anotá una vez lo que pagás todos los meses, como el alquiler, la luz o la obra social. Cada mes te mostramos qué falta pagar.',
            'Add what you pay every month once, like rent, electricity or health cover. Each month we show what is left to pay.',
          )}
        </p>
      ) : (
        <>
          <p className="mb-8 mt-4 text-xl">
            {left > 0 ? (
              <>
                {t('Falta pagar ', 'Left to pay: ')}
                <span className="figure">{f.ars(left)}</span>
                {paid > 0 ? t(`. Ya pagaste ${f.ars(paid)}.`, `. Already paid: ${f.ars(paid)}.`) : '.'}
              </>
            ) : (
              t(`Pagaste todo: ${f.ars(paid)}.`, `All paid: ${f.ars(paid)}.`)
            )}
          </p>
          <ul className="rows">
            {list.map(({ bill, due, payment, state }) => (
              <li key={bill.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 py-5 md:grid-cols-[1fr_auto_12rem]">
                <div className="min-w-0">
                  <p className="break-words text-xl">{bill.name}</p>
                  <p className={cn('text-base', state === 'late' ? 'font-medium text-red' : 'text-muted')}>
                    {payment
                      ? t(`Pagado el ${f.day(payment.date)}`, `Paid on ${f.day(payment.date)}`)
                      : state === 'late'
                        ? t(`Venció el ${f.day(due)}`, `Was due on ${f.day(due)}`)
                        : t(`Vence el ${f.day(due)}`, `Due on ${f.day(due)}`)}
                  </p>
                </div>
                <p className={cn('figure text-right text-xl', !payment && 'text-muted')}>
                  {payment ? f.ars(payment.amount) : t(`Aprox. ${f.ars(bill.amount)}`, `About ${f.ars(bill.amount)}`)}
                </p>
                <div className="flex items-center gap-5 max-md:col-span-2 md:justify-end">
                  {payment ? null : (
                    <Button onClick={() => onPay(bill)} className="min-h-12 px-5">
                      {t('Ya lo pagué', 'I paid it')}
                      <span className="sr-only">: {bill.name}</span>
                    </Button>
                  )}
                  <button type="button" onClick={() => onEdit(bill)} className="link min-h-11 min-w-11 text-left text-base">
                    {t('Editar', 'Edit')}
                    <span className="sr-only"> {bill.name}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export function BillDialog({
  bill,
  month,
  onSave,
  onDelete,
  onClose,
}: {
  /** Null to add a new one. */
  bill: Bill | null
  /** A new one starts in the month on screen. */
  month: string
  onSave: (bill: Bill) => void
  onDelete: (bill: Bill) => void
  onClose: () => void
}) {
  const { t, lang } = useLocale()
  const [initial] = useState<Bill>(
    () => bill ?? { id: newId(), name: '', amount: 0, category: 'servicios', day: 10, since: month },
  )
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<'name' | 'amount' | null>(null)
  const [asking, setAsking] = useState(false)

  function set(change: Partial<Bill>) {
    setDraft((current) => ({ ...current, ...change }))
    setError(null)
  }

  function requestClose() {
    if (JSON.stringify(draft) === JSON.stringify(initial)) onClose()
    else setAsking(true)
  }

  function save(event: React.FormEvent) {
    event.preventDefault()
    const problem = !draft.name.trim() ? 'name' : draft.amount <= 0 ? 'amount' : null
    setError(problem)
    if (problem) return document.getElementById(`fijo-${problem}`)?.focus()
    onSave({ ...draft, name: draft.name.trim() })
  }

  return (
    <Dialog titleId="fijo-titulo" focusId="fijo-name" onRequestClose={requestClose} onClosed={onClose}>
      <form onSubmit={save} noValidate className="flex flex-col gap-7 p-6 sm:p-9">
        <h2 id="fijo-titulo" className="text-3xl">
          {bill ? t('Editar gasto fijo', 'Edit regular cost') : t('Agregar gasto fijo', 'Add regular cost')}
        </h2>
        <Field id="fijo-name" label={t('¿Qué pagás?', 'What do you pay?')} error={error === 'name' ? t('Escribí un nombre, como “Luz”.', 'Enter a name, like “Electricity”.') : null}>
          <input
            id="fijo-name"
            maxLength={80}
            value={draft.name}
            aria-describedby={error === 'name' ? 'fijo-name-error' : undefined}
            onChange={(event) => set({ name: event.target.value })}
            className={inputStyle}
          />
        </Field>
        <Field
          id="fijo-amount"
          label={t('¿Cuánto pagás, más o menos?', 'About how much?')}
          hint={t('Cuando lo pagues, vas a poder poner el monto exacto.', 'You can enter the exact amount when you pay it.')}
          error={error === 'amount' ? t('Escribí un monto mayor a cero.', 'Enter an amount above zero.') : null}
        >
          <AmountInput
            id="fijo-amount"
            currency="ARS"
            value={draft.amount}
            onChange={(amount) => set({ amount })}
            describedBy={error === 'amount' ? 'fijo-amount-error' : 'fijo-amount-hint'}
          />
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field id="fijo-day" label={t('Día en que vence', 'Day it is due')}>
            <select id="fijo-day" value={draft.day} onChange={(event) => set({ day: Number(event.target.value) })} className={cn(inputStyle, 'select')}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  {day === 31 ? t('31, o el último día', '31, or the last day') : day}
                </option>
              ))}
            </select>
          </Field>
          <Field id="fijo-category" label={t('Categoría', 'Category')}>
            <select
              id="fijo-category"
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
        </div>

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
          <div className="flex flex-wrap gap-3">
            <Button type="submit" tone="yellow" className="flex-1">
              {t('Guardar', 'Save')}
            </Button>
            <Button tone="outline" onClick={requestClose}>
              {t('Cancelar', 'Cancel')}
            </Button>
          </div>
        )}
        {bill && !asking ? (
          <div className="border-t border-line pt-5">
            <button type="button" onClick={() => onDelete(bill)} className="link min-h-11 text-left text-base">
              {t('Ya no lo pago: sacarlo de la lista', 'I no longer pay it: remove it')}
            </button>
            <p className="text-base text-muted">{t('Los pagos que anotaste no se borran.', 'Payments you recorded are kept.')}</p>
          </div>
        ) : null}
      </form>
    </Dialog>
  )
}
