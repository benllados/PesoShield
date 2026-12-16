'use client'

import { useState } from 'react'

import { AmountInput, Field, Segmented, inputStyle } from '@/components/ui'
import { newId } from '@/lib/id'
import { useLocale } from '@/lib/locale'
import type { Property, PropertyCurrency, Valuation } from '@/lib/property/contract'
import { FIRST_DAY, MAX_TEXT } from '@/lib/property/property'

import { FormDialog } from './FormDialog'

export type ValuationDraft = Omit<Valuation, 'id'>
export type ValuationProblem = 'amount' | 'date'

export const emptyValuation: ValuationDraft = { date: '', amount: 0, currency: 'USD', source: '' }

/** Finds the first problem and moves the focus to it. */
export function checkValuation(draft: ValuationDraft, today: string): ValuationProblem | null {
  const problem = draft.amount <= 0 ? 'amount' : draft.date < FIRST_DAY || draft.date > today ? 'date' : null
  if (problem) document.getElementById(problem === 'amount' ? 'prop-monto' : 'prop-fecha')?.focus()
  return problem
}

/** What it was worth, when, and who said so. */
export function ValuationFields({
  draft,
  problem,
  today,
  onChange,
}: {
  draft: ValuationDraft
  problem: ValuationProblem | null
  today: string
  onChange: (change: Partial<ValuationDraft>) => void
}) {
  const { t } = useLocale()
  return (
    <>
      <Segmented<PropertyCurrency>
        label={t('Moneda', 'Currency')}
        value={draft.currency}
        options={[
          { value: 'USD', label: t('Dólares', 'US dollars') },
          { value: 'ARS', label: t('Pesos', 'Pesos') },
        ]}
        onChange={(currency) => onChange({ currency })}
      />
      <Field
        id="prop-monto"
        label={t('Cuánto valía', 'What it was worth')}
        error={problem === 'amount' ? t('Escribí un valor mayor a cero.', 'Enter a value above zero.') : null}
      >
        <AmountInput
          id="prop-monto"
          currency={draft.currency}
          value={draft.amount}
          onChange={(amount) => onChange({ amount })}
          describedBy={problem === 'amount' ? 'prop-monto-error' : undefined}
          large={false}
        />
      </Field>
      <Field
        id="prop-fecha"
        label={t('Fecha de ese valor', 'Date of that value')}
        hint={t('El día en que valía eso. No hace falta que sea hoy.', 'The day it was worth that. It need not be today.')}
        error={problem === 'date' ? t('Elegí una fecha hasta hoy.', 'Choose a date up to today.') : null}
      >
        <input
          id="prop-fecha"
          type="date"
          min={FIRST_DAY}
          max={today}
          value={draft.date}
          aria-describedby={problem === 'date' ? 'prop-fecha-error' : 'prop-fecha-hint'}
          onChange={(event) => onChange({ date: event.target.value })}
          className={inputStyle}
        />
      </Field>
      <Field
        id="prop-fuente"
        label={t('De dónde salió (opcional)', 'Where it came from (optional)')}
        hint={t('Por ejemplo: tasación de la inmobiliaria.', 'For example: an estate agent’s appraisal.')}
      >
        <input
          id="prop-fuente"
          type="text"
          maxLength={MAX_TEXT}
          value={draft.source}
          aria-describedby="prop-fuente-hint"
          onChange={(event) => onChange({ source: event.target.value })}
          className={inputStyle}
        />
      </Field>
    </>
  )
}

/** Adds or edits one value in a home's history. */
export function ValuationDialog({
  property,
  valuation,
  today,
  onSave,
  onClose,
}: {
  property: Property
  /** Null to add a new one. */
  valuation: Valuation | null
  today: string
  onSave: (valuation: Valuation) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const [initial] = useState<ValuationDraft>(() =>
    valuation
      ? { date: valuation.date, amount: valuation.amount, currency: valuation.currency, source: valuation.source }
      : emptyValuation,
  )
  const [draft, setDraft] = useState(initial)
  const [problem, setProblem] = useState<ValuationProblem | null>(null)

  return (
    <FormDialog
      title={valuation ? t('Editar valor', 'Edit value') : t('Agregar un valor', 'Add a value')}
      step={property.name}
      focusId="prop-monto"
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      submitLabel={t('Guardar', 'Save')}
      onClose={onClose}
      onSubmit={() => {
        const found = checkValuation(draft, today)
        setProblem(found)
        if (!found) onSave({ ...draft, source: draft.source.trim(), id: valuation?.id ?? newId() })
      }}
    >
      <ValuationFields
        draft={draft}
        problem={problem}
        today={today}
        onChange={(change) => {
          setDraft((current) => ({ ...current, ...change }))
          setProblem(null)
        }}
      />
      {property.isNew ? (
        <p className="text-base text-muted">
          {t(
            'Este departamento figura como a estrenar. Si en esa fecha ya era usado, cambialo después en “Editar datos”.',
            'This flat is listed as new. If it was already used by that date, change it afterwards in “Edit details”.',
          )}
        </p>
      ) : null}
    </FormDialog>
  )
}
