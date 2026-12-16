'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { Dialog } from '@/components/Dialog'
import { AmountInput, Button, Field, cn, inputStyle } from '@/components/ui'
import { currentMonthKey, shiftMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { useLocale } from '@/lib/locale'
import { movementTitle } from '@/lib/names'
import {
  draftFromMovement,
  draftFromReading,
  draftProblem,
  emptyDraft,
  findDuplicate,
  mismatch,
  toMovement,
  type Duplicate,
  type PensionDraft,
  type PensionField,
} from '@/lib/pension-entry'
import type { Confidence, PensionCurrency, PensionReading, ReadFailure } from '@/lib/pension/contract'
import type { Transaction } from '@/lib/types'

/** Pictures are listed by type so iPhones hand over a JPEG instead of their own format. */
const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp'

type Step = { name: 'choose'; problem?: ReadFailure } | { name: 'reading'; progress: number } | { name: 'review'; byHand?: boolean }

type Flags = Partial<Record<PensionField, Confidence>>

const flagsOf = (reading: PensionReading): Flags =>
  Object.fromEntries(Object.entries(reading.fields).map(([field, read]) => [field, read.confidence]))

/**
 * Reads a pension statement on this device, or takes it by hand, and lets the
 * person check every field before anything is saved. The file is never kept.
 */
export function PensionDialog({
  movement,
  month,
  startByHand = false,
  saved,
  onSave,
  onClose,
}: {
  /** An entry to correct, or null for a new statement. */
  movement: Transaction | null
  month: string
  /** Skips choosing a file, for filling in an earlier month. */
  startByHand?: boolean
  saved: readonly Transaction[]
  onSave: (movement: Transaction) => void
  onClose: () => void
}) {
  const { t, f, lang } = useLocale()
  const [step, setStep] = useState<Step>(movement ? { name: 'review' } : startByHand ? { name: 'review', byHand: true } : { name: 'choose' })
  const [draft, setDraft] = useState<PensionDraft>(() => (movement ? draftFromMovement(movement) : emptyDraft(month)))
  const [flags, setFlags] = useState<Flags>({})
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<ReturnType<typeof draftProblem>>(null)
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null)
  const [asking, setAsking] = useState(false)
  /** Fixed while the dialog is open, so pressing Save twice can't make two entries. */
  const [id] = useState(() => movement?.id ?? newId())
  const reading = useRef<AbortController | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(true)

  useEffect(() => () => reading.current?.abort(), [])

  // Each step replaces the last one, so move to its title to have it read out.
  useEffect(() => {
    if (firstStep.current) firstStep.current = false
    else title.current?.focus()
  }, [step.name])

  function change(patch: Partial<PensionDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    // Correcting a field settles it.
    setFlags((current) => ({ ...current, ...Object.fromEntries(Object.keys(patch).map((key) => [key, 'sure'])) }))
    setTouched(true)
    setError(null)
    setDuplicate(null)
  }

  async function read(file: File) {
    const controller = new AbortController()
    reading.current = controller
    setStep({ name: 'reading', progress: 0 })
    try {
      const { readPensionStatement } = await import('@/lib/pension/read')
      const result = await readPensionStatement(file, {
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) setStep({ name: 'reading', progress })
        },
      })
      if (controller.signal.aborted) return
      if (!result.ok) return setStep({ name: 'choose', problem: result.reason })
      setDraft(draftFromReading(result.reading, month))
      setFlags(flagsOf(result.reading))
      setTouched(true)
      setStep({ name: 'review' })
    } catch {
      if (!controller.signal.aborted) setStep({ name: 'choose', problem: 'failed' })
    }
  }

  function byHand() {
    setDraft(emptyDraft(month))
    setFlags({})
    setStep({ name: 'review', byHand: true })
  }

  function requestClose() {
    if (step.name === 'review' && touched) setAsking(true)
    else onClose()
  }

  function save(event: React.FormEvent) {
    event.preventDefault()
    const problem = draftProblem(draft, todayISO())
    setError(problem)
    if (problem) return document.getElementById(`jub-${problem.field}`)?.focus()
    const entry = toMovement(draft, id)
    const found = duplicate ? null : findDuplicate(entry, saved)
    if (found) return setDuplicate(found)
    onSave(entry)
  }

  const heading = (text: string) => (
    <h2 id="jub-titulo" ref={title} tabIndex={-1} className="text-3xl shadow-none outline-none">
      {text}
    </h2>
  )

  const problems: Record<ReadFailure, string> = {
    unsupported: t('No podemos abrir ese archivo. Usá un PDF o una foto.', 'We can’t open that file. Use a PDF or a photo.'),
    'too-large': t('El archivo es muy grande. Probá con una foto o una captura.', 'That file is too large. Try a photo or a screenshot.'),
    locked: t('Ese PDF tiene contraseña. Sacale una captura de pantalla y subila.', 'That PDF has a password. Take a screenshot of it and upload that.'),
    unreadable: t(
      'No encontramos los datos de la jubilación. Probá con una foto más nítida, o cargalos a mano.',
      'We couldn’t find the pension details. Try a sharper photo, or enter them by hand.',
    ),
    failed: t('No pudimos leer el archivo. Probá de nuevo o cargá los datos a mano.', 'We couldn’t read the file. Try again or enter the details by hand.'),
  }

  return (
    <Dialog titleId="jub-titulo" focusId={movement || startByHand ? 'jub-net' : undefined} onRequestClose={requestClose} onClosed={onClose}>
      {step.name === 'choose' ? (
        <div className="flex flex-col gap-7 p-6 sm:p-9">
          {heading(t('Importar jubilación', 'Import pension'))}
          {step.problem ? (
            <p role="alert" className="font-medium text-red">
              {problems[step.problem]}
            </p>
          ) : (
            <p>
              {t(
                'Elegí el PDF del recibo, una captura de pantalla o una foto. Después vas a poder revisar todo.',
                'Choose the statement PDF, a screenshot or a photo. You can check everything afterwards.',
              )}
            </p>
          )}
          <FileButton onFile={read}>{t('Elegir archivo o foto', 'Choose a file or photo')}</FileButton>
          <Button tone="outline" onClick={byHand}>
            {t('Cargar a mano', 'Enter by hand')}
          </Button>
          <p className="text-base text-muted">
            {t(
              'El archivo se lee en este equipo. No lo enviamos ni lo guardamos: solo quedan los datos que confirmes.',
              'The file is read on this device. We don’t send or keep it: only the details you confirm are saved.',
            )}
          </p>
          <button type="button" onClick={onClose} className="link min-h-11 self-start text-base">
            {t('Cancelar', 'Cancel')}
          </button>
        </div>
      ) : null}

      {step.name === 'reading' ? (
        <div className="flex flex-col gap-7 p-6 sm:p-9">
          {heading(t('Leyendo el recibo…', 'Reading the statement…'))}
          <div
            role="progressbar"
            aria-label={t('Avance de la lectura', 'Reading progress')}
            aria-valuenow={Math.round(step.progress * 100)}
            className="h-4 w-full bg-line"
          >
            <div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${Math.max(4, step.progress * 100)}%` }} />
          </div>
          <p className="text-muted">{t('La primera vez puede tardar un minuto o más, según tu conexión.', 'The first time can take a minute or more, depending on your connection.')}</p>
          <Button
            tone="outline"
            onClick={() => {
              reading.current?.abort()
              setStep({ name: 'choose' })
            }}
          >
            {t('Cancelar', 'Cancel')}
          </Button>
        </div>
      ) : null}

      {step.name === 'review' ? (
        <form onSubmit={save} noValidate className="flex flex-col gap-7 p-6 sm:p-9">
          {heading(movement ? t('Editar jubilación', 'Edit pension') : step.byHand ? t('Cargá los datos', 'Enter the details') : t('Revisá los datos', 'Check the details'))}
          <Review draft={draft} flags={flags} error={error} onChange={change} />

          {duplicate ? (
            <div role="alert" className="flex flex-col gap-4 border-t border-line pt-6">
              <p className="font-medium">
                {duplicate.kind === 'same'
                  ? t(
                      `Este recibo ya está cargado: ${movementTitle(duplicate.movement, lang)}, ${f.ars(duplicate.movement.amount)}, del ${f.day(duplicate.movement.date)}.`,
                      `This statement is already saved: ${movementTitle(duplicate.movement, lang)}, ${f.ars(duplicate.movement.amount)}, on ${f.day(duplicate.movement.date)}.`,
                    )
                  : duplicate.kind === 'income'
                    ? t(
                        `Ya anotaste un ingreso por ${f.ars(duplicate.movement.amount)} el ${f.day(duplicate.movement.date)}. Si es esta jubilación, va a contar dos veces.`,
                        `You already added income of ${f.ars(duplicate.movement.amount)} on ${f.day(duplicate.movement.date)}. If it is this pension, it will count twice.`,
                      )
                    : t(
                        `Ya hay una jubilación de ${f.monthName(draft.period)} por ${f.ars(duplicate.movement.amount)}. Guardala solo si cobrás otra aparte.`,
                        `There is already a ${f.monthName(draft.period)} pension of ${f.ars(duplicate.movement.amount)}. Save this only if you receive a second one.`,
                      )}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button autoFocus onClick={onClose} className="flex-1 whitespace-nowrap max-sm:basis-full">
                  {t('No guardar', 'Don’t save')}
                </Button>
                <Button type="submit" tone="outline" className="max-sm:w-full">
                  {t('Guardar igual', 'Save anyway')}
                </Button>
              </div>
            </div>
          ) : asking ? (
            <div role="alert" className="border-t border-line pt-6">
              <p className="mb-4">{t('Todavía no guardaste esta jubilación.', 'You haven’t saved this pension yet.')}</p>
              <div className="flex flex-wrap gap-3">
                <Button autoFocus className="flex-1" onClick={() => setAsking(false)}>
                  {t('Seguir revisando', 'Keep checking')}
                </Button>
                <Button tone="outline" onClick={onClose}>
                  {t('Descartar', 'Discard')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <Button type="submit" tone="yellow" className="flex-1">
                {t('Guardar', 'Save')}
              </Button>
              <Button tone="outline" onClick={requestClose}>
                {t('Cancelar', 'Cancel')}
              </Button>
            </div>
          )}
        </form>
      ) : null}
    </Dialog>
  )
}

function Review({
  draft,
  flags,
  error,
  onChange,
}: {
  draft: PensionDraft
  flags: Flags
  error: ReturnType<typeof draftProblem>
  onChange: (patch: Partial<PensionDraft>) => void
}) {
  const { t, f } = useLocale()
  const foreign = draft.currency !== 'ARS'
  const expected = mismatch(draft)
  const doubtful = Object.entries(flags).filter(
    // Most statements have no aguinaldo or bonus, so leaving them out is normal.
    ([field, flag]) => flag === 'check' || (flag === 'missing' && field !== 'aguinaldo' && field !== 'bonus'),
  ).length

  const problem = (field: PensionField) =>
    error?.field !== field
      ? null
      : error.kind === 'future'
        ? t('Esa fecha todavía no llegó. Cargá el recibo cuando cobres.', 'That date hasn’t come yet. Add the statement once you’re paid.')
        : field === 'paymentDate'
          ? t('Elegí el día en que cobraste.', 'Choose the day you were paid.')
          : t('Escribí un monto mayor a cero.', 'Enter an amount above zero.')

  const note = (field: PensionField) =>
    flags[field] === 'check'
      ? t('Revisalo: no lo leímos con seguridad.', 'Check this: we aren’t sure we read it right.')
      : flags[field] === 'missing' && field !== 'aguinaldo' && field !== 'bonus'
        ? t('No lo encontramos. Completalo si lo tenés.', 'We didn’t find it. Fill it in if you have it.')
        : null

  const described = (field: PensionField) =>
    problem(field) ? `jub-${field}-error` : note(field) ? `jub-${field}-hint` : undefined

  const amount = (field: 'gross' | 'deductions' | 'net' | 'aguinaldo' | 'bonus' | 'pesos', label: string, large = false) => (
    <Flagged on={note(field) !== null}>
      <Field id={`jub-${field}`} label={label} hint={note(field)} error={problem(field)}>
        <AmountInput
          id={`jub-${field}`}
          currency={field === 'pesos' ? 'ARS' : draft.currency}
          large={large}
          value={draft[field]}
          onChange={(value) => onChange({ [field]: value })}
          describedBy={described(field)}
        />
      </Field>
    </Flagged>
  )

  return (
    <>
      {doubtful > 0 ? (
        <p className="bg-mist p-4 text-base">
          {doubtful === 1
            ? t('Hay un dato para revisar. Está marcado en amarillo.', 'One detail needs checking. It is marked in yellow.')
            : t(`Hay ${doubtful} datos para revisar. Están marcados en amarillo.`, `${doubtful} details need checking. They are marked in yellow.`)}
        </p>
      ) : null}

      {amount('net', t('Lo que cobraste (neto)', 'What you received (net)'), true)}
      {foreign ? amount('pesos', t('¿Cuántos pesos recibiste por esa jubilación?', 'How many pesos did you get for that pension?')) : null}

      <div className="grid gap-6 sm:grid-cols-2">
        <Flagged on={note('period') !== null}>
          <Field id="jub-period" label={t('Mes de la jubilación', 'Pension month')} hint={note('period')}>
            <MonthSelect id="jub-period" value={draft.period} describedBy={described('period')} onChange={(period) => onChange({ period })} />
          </Field>
        </Flagged>
        <Flagged on={note('paymentDate') !== null}>
          <Field id="jub-paymentDate" label={t('Día en que cobraste', 'Day you were paid')} hint={note('paymentDate')} error={problem('paymentDate')}>
            <input
              id="jub-paymentDate"
              type="date"
              value={draft.paymentDate}
              max={todayISO()}
              aria-describedby={described('paymentDate')}
              onChange={(event) => onChange({ paymentDate: event.target.value })}
              className={inputStyle}
            />
          </Field>
        </Flagged>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {amount('gross', t('Total antes de descuentos (bruto)', 'Total before deductions (gross)'))}
        {amount('deductions', t('Descuentos', 'Deductions'))}
      </div>
      {expected !== null ? (
        <p role="status" className="-mt-2 border-l-4 border-taxi pl-4 text-base">
          {t(
            `El total menos los descuentos da ${f.money(expected, draft.currency)}, no ${f.money(draft.net, draft.currency)}. Fijate si hay un número mal.`,
            `The total minus deductions is ${f.money(expected, draft.currency)}, not ${f.money(draft.net, draft.currency)}. Check for a wrong number.`,
          )}
        </p>
      ) : null}

      <details open={draft.aguinaldo > 0 || draft.bonus > 0 || foreign || undefined} className="border-y border-line py-3">
        <summary className="flex min-h-11 items-center text-base underline underline-offset-4">
          {t('Aguinaldo, bono y moneda', 'Extra salary, bonus and currency')}
        </summary>
        <div className="grid gap-6 pb-3 pt-4 sm:grid-cols-2">
          {amount('aguinaldo', t('Aguinaldo incluido', 'Aguinaldo included'))}
          {amount('bonus', t('Bono incluido', 'Bonus included'))}
          <Flagged on={note('currency') !== null}>
            <Field id="jub-currency" label={t('Moneda del recibo', 'Statement currency')} hint={note('currency')}>
              <select
                id="jub-currency"
                value={draft.currency}
                aria-describedby={described('currency')}
                onChange={(event) => onChange({ currency: event.target.value as PensionCurrency })}
                className={cn(inputStyle, 'select')}
              >
                <option value="ARS">{t('Pesos', 'Pesos')}</option>
                <option value="USD">{t('Dólares', 'US dollars')}</option>
                <option value="EUR">{t('Euros', 'Euros')}</option>
              </select>
            </Field>
          </Flagged>
        </div>
      </details>

      {draft.paymentDate ? (
        <p className="text-base text-muted">
          {t(
            `Se anota como ingreso del ${f.date(draft.paymentDate)}. Los descuentos quedan anotados, pero no cuentan como gastos.`,
            `This counts as income on ${f.date(draft.paymentDate)}. Deductions are kept as details and don’t count as spending.`,
          )}
        </p>
      ) : null}
    </>
  )
}

/** A yellow edge beside a field that needs a look. The field says so in words too. */
function Flagged({ on, children }: { on: boolean; children: ReactNode }) {
  return <div className={cn('min-w-0', on && 'border-l-4 border-taxi pl-4')}>{children}</div>
}

/** Months as words. Browsers don't agree on a month picker, and some have none. */
function MonthSelect({
  id,
  value,
  describedBy,
  onChange,
}: {
  id: string
  value: string
  describedBy?: string
  onChange: (value: string) => void
}) {
  const { f } = useLocale()
  const recent = Array.from({ length: 37 }, (_, i) => shiftMonth(currentMonthKey(), 1 - i))
  const months = recent.includes(value) ? recent : [...recent, value].sort().reverse()
  return (
    <select id={id} value={value} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value)} className={cn(inputStyle, 'select first-letter:uppercase')}>
      {months.map((month) => (
        <option key={month} value={month}>
          {f.month(month)}
        </option>
      ))}
    </select>
  )
}

/** A file input that looks like the main button. On a phone it also offers the camera. */
function FileButton({ onFile, children }: { onFile: (file: File) => void; children: ReactNode }) {
  const id = useId()
  return (
    <div className="relative">
      <input
        id={id}
        type="file"
        accept={ACCEPT}
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Lets the same file be chosen again, and keeps no reference to it.
          event.target.value = ''
          if (file) onFile(file)
        }}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className="flex min-h-16 cursor-pointer items-center justify-center rounded-control bg-taxi px-7 text-center text-xl font-medium transition-colors hover:bg-[#ffd65f] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ink"
      >
        {children}
      </label>
    </div>
  )
}
