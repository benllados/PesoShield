'use client'

import { useEffect, useRef, useState } from 'react'

import { Dialog } from '@/components/Dialog'
import { Button } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Property, RateOn, Valuation } from '@/lib/property/contract'
import { MAX_VALUATIONS, newestFirst } from '@/lib/property/property'

import { HomeValue } from './HomeValue'
import { PropertyDialog } from './PropertyDialog'
import { ValuationDialog } from './ValuationDialog'
import { describeKind, describePlace } from './words'

type Open =
  | { what: 'add' }
  | { what: 'edit' | 'delete' | 'add-value'; home: string }
  | { what: 'edit-value' | 'delete-value'; home: string; valuation: string }

const headingId = (home: string) => `propiedad-${home}`
const historyId = (home: string) => `valores-${home}`

/** The homes someone keeps track of. Saving is up to whoever uses it. */
export function PropertyView({
  properties,
  rateOn,
  today,
  onSave,
  onDelete,
}: {
  properties: readonly Property[]
  rateOn: RateOn
  today: string
  onSave: (property: Property) => void
  onDelete: (property: Property) => void
}) {
  const { t, f } = useLocale()
  const [open, setOpen] = useState<Open | null>(null)
  const [status, setStatus] = useState('')
  const region = useRef<HTMLDivElement>(null)

  // Where the focus goes when the button that opened the dialog is gone.
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    if (open || !focusNext.current) return
    const target = focusNext.current === 'region' ? region.current : document.getElementById(focusNext.current)
    if (!target) return
    focusNext.current = null
    target.focus()
  }, [open, properties])

  const close = () => setOpen(null)
  const show = (next: Open) => {
    setStatus('')
    setOpen(next)
  }
  const home = open && open.what !== 'add' ? properties.find((property) => property.id === open.home) : undefined
  const valuation =
    open && 'valuation' in open ? home?.valuations.find((item) => item.id === open.valuation) : undefined

  function saveValuation(property: Property, saved: Valuation) {
    const known = property.valuations.some((item) => item.id === saved.id)
    onSave({
      ...property,
      valuations: known
        ? property.valuations.map((item) => (item.id === saved.id ? saved : item))
        : [...property.valuations, saved],
    })
    close()
  }

  return (
    <div ref={region} tabIndex={-1} className="shadow-none outline-none">
      {properties.length === 0 ? (
        <div className="max-w-[38rem]">
          <p className="text-xl">
            {t(
              'Anotá tu casa, departamento o terreno y cuánto valía en una fecha. Guardamos la historia de sus valores y, cuando hay datos confiables, estimamos cómo cambió.',
              'Enter your house, flat or land and what it was worth on a date. We keep a history of its values and, where there is reliable data, estimate how it has changed.',
            )}
          </p>
          <Button tone="yellow" className="mt-8 max-sm:w-full" onClick={() => show({ what: 'add' })}>
            {t('Agregar una propiedad', 'Add a home')}
          </Button>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-20">
            {properties.map((property) => (
              <li key={property.id}>
                <Home property={property} rateOn={rateOn} today={today} onOpen={show} />
              </li>
            ))}
          </ul>
          <div className="mt-16 border-t border-line pt-8">
            <Button tone="outline" className="max-sm:w-full" onClick={() => show({ what: 'add' })}>
              {t('Agregar otra propiedad', 'Add another home')}
            </Button>
          </div>
        </>
      )}

      <p role="status" className="sr-only">
        {status}
      </p>

      {open?.what === 'add' ? (
        <PropertyDialog
          property={null}
          today={today}
          onClose={close}
          onSave={(property) => {
            onSave(property)
            focusNext.current = headingId(property.id)
            close()
          }}
        />
      ) : null}
      {open?.what === 'edit' && home ? (
        <PropertyDialog
          property={home}
          today={today}
          onClose={close}
          onSave={(property) => {
            onSave(property)
            close()
          }}
        />
      ) : null}
      {home && (open?.what === 'add-value' || (open?.what === 'edit-value' && valuation)) ? (
        <ValuationDialog
          property={home}
          valuation={valuation ?? null}
          today={today}
          onClose={close}
          onSave={(saved) => saveValuation(home, saved)}
        />
      ) : null}
      {open?.what === 'delete' && home ? (
        <ConfirmDelete
          title={t(`¿Borrar “${home.name}”?`, `Delete “${home.name}”?`)}
          text={t('También se borran todos los valores que cargaste.', 'All the values you entered will be deleted too.')}
          onClose={close}
          onConfirm={() => {
            onDelete(home)
            setStatus(t(`Borraste “${home.name}”.`, `Deleted “${home.name}”.`))
            focusNext.current = 'region'
            close()
          }}
        />
      ) : null}
      {open?.what === 'delete-value' && home && valuation && home.valuations.length > 1 ? (
        <ConfirmDelete
          title={t('¿Borrar este valor?', 'Delete this value?')}
          text={`${f.money(valuation.amount, valuation.currency)}, ${f.date(valuation.date)}`}
          onClose={close}
          onConfirm={() => {
            onSave({ ...home, valuations: home.valuations.filter((item) => item.id !== valuation.id) })
            setStatus(t('Borraste el valor.', 'Value deleted.'))
            focusNext.current = historyId(home.id)
            close()
          }}
        />
      ) : null}
    </div>
  )
}

function Home({
  property,
  rateOn,
  today,
  onOpen,
}: {
  property: Property
  rateOn: RateOn
  today: string
  onOpen: (open: Open) => void
}) {
  const { t, f } = useLocale()
  const { id: home, name } = property
  const valuations = newestFirst(property.valuations)
  const action = 'link min-h-11 min-w-11 text-left text-base'

  return (
    <article aria-labelledby={headingId(home)}>
      <header className="mb-6">
        <h2 id={headingId(home)} tabIndex={-1} className="title break-words shadow-none outline-none">
          {name}
        </h2>
        <p className="mt-3 break-words text-muted">
          {describeKind(property, t)}. {describePlace(property, t)}.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-6">
          <button type="button" className={action} onClick={() => onOpen({ what: 'edit', home })}>
            {t('Editar datos', 'Edit details')}
            <span className="sr-only"> {name}</span>
          </button>
          <button type="button" className={action} onClick={() => onOpen({ what: 'delete', home })}>
            {t('Borrar propiedad', 'Delete home')}
            <span className="sr-only"> {name}</span>
          </button>
        </div>
      </header>

      <HomeValue property={property} rateOn={rateOn} today={today} />

      <section className="mt-12">
        <h3 id={historyId(home)} tabIndex={-1} className="mb-5 text-2xl shadow-none outline-none">
          {t('Valores que cargaste', 'Values you entered')}
        </h3>
        <ul className="rows">
          {valuations.map((valuation) => {
            const amount = f.money(valuation.amount, valuation.currency)
            const label = `${amount}, ${f.date(valuation.date)}`
            return (
              <li key={valuation.id} className="grid items-center gap-x-10 gap-y-1 py-4 md:grid-cols-[1fr_auto]">
                <div className="min-w-0">
                  <p className="figure text-xl [overflow-wrap:anywhere]">{amount}</p>
                  <p className="break-words text-base text-muted">
                    {f.date(valuation.date)}
                    {valuation.source ? `. ${valuation.source}` : ''}
                  </p>
                </div>
                <div className="flex gap-6">
                  <button
                    type="button"
                    className={action}
                    onClick={() => onOpen({ what: 'edit-value', home, valuation: valuation.id })}
                  >
                    {t('Editar', 'Edit')}
                    <span className="sr-only"> {label}</span>
                  </button>
                  {valuations.length > 1 ? (
                    <button
                      type="button"
                      className={action}
                      onClick={() => onOpen({ what: 'delete-value', home, valuation: valuation.id })}
                    >
                      {t('Borrar', 'Delete')}
                      <span className="sr-only"> {label}</span>
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
        {valuations.length < MAX_VALUATIONS ? (
          <Button className="mt-6 max-sm:w-full" onClick={() => onOpen({ what: 'add-value', home })}>
            {t('Agregar un valor', 'Add a value')}
            <span className="sr-only"> {name}</span>
          </Button>
        ) : (
          <p className="mt-6 text-base">
            {t(
              `Llegaste al máximo de ${MAX_VALUATIONS} valores. Para agregar otro, borrá uno.`,
              `You reached the limit of ${MAX_VALUATIONS} values. Delete one to add another.`,
            )}
          </p>
        )}
      </section>
    </article>
  )
}

function ConfirmDelete({
  title,
  text,
  onConfirm,
  onClose,
}: {
  title: string
  text: string
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useLocale()
  return (
    <Dialog titleId="prop-borrar" focusId="prop-borrar-no" onRequestClose={onClose} onClosed={onClose}>
      <div className="flex flex-col gap-6 p-5 sm:p-9">
        <h2 id="prop-borrar" className="break-words text-3xl">
          {title}
        </h2>
        <p>{text}</p>
        <div className="flex flex-wrap gap-3">
          <Button className="flex-1" onClick={onConfirm}>
            {t('Borrar', 'Delete')}
          </Button>
          <Button id="prop-borrar-no" tone="outline" className="flex-1" onClick={onClose}>
            {t('Cancelar', 'Cancel')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
