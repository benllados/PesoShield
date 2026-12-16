'use client'

import { useEffect, useRef, useState } from 'react'

import { Field, Segmented, cn, inputStyle } from '@/components/ui'
import { newId } from '@/lib/id'
import { useLocale } from '@/lib/locale'
import type { BenchmarkOption, Property, PropertyArea, PropertyKind } from '@/lib/property/contract'
import { MAX_TEXT, benchmarksFor } from '@/lib/property/property'

import { ErrorText, FormDialog } from './FormDialog'
import { ValuationFields, checkValuation, emptyValuation, type ValuationProblem } from './ValuationDialog'
import { areaNames, kindNames } from './words'

interface Details {
  name: string
  kind: PropertyKind | ''
  rooms: number | null
  /** Null until answered, because the answer picks the prices used. */
  isNew: boolean | null
  area: PropertyArea | ''
  town: string
}

/** The answer about estimating, and the options it was given for. */
interface Choice {
  benchmark: string | null
  asked: string
}

type Problem = 'name' | 'kind' | 'isNew' | 'area' | 'choice'

const FOCUS: Record<Problem, string> = {
  name: '#prop-nombre',
  kind: '#prop-tipo button',
  isNew: '#prop-estado button',
  area: '#prop-zona',
  choice: '#prop-referencia input',
}

function optionsFor(details: Details): BenchmarkOption[] {
  const { area, kind, rooms, isNew } = details
  if (!area || !kind || (kind === 'flat' && isNew === null)) return []
  return benchmarksFor({ area, kind, rooms, isNew: isNew === true })
}

/** Changes whenever the options do, so an old answer is not applied to a different home. */
const askedOf = (options: BenchmarkOption[]) => options.map(({ series, fit }) => `${series.id} ${fit}`).join()

/** Adds a home in two short steps, or edits the details of one. */
export function PropertyDialog({
  property,
  today,
  onSave,
  onClose,
}: {
  /** Null to add a new one. */
  property: Property | null
  today: string
  onSave: (property: Property) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const [initial] = useState<{ details: Details; choice: Choice | null }>(() => {
    if (!property) {
      return { details: { name: '', kind: '', rooms: null, isNew: null, area: '', town: '' }, choice: null }
    }
    const { name, kind, rooms, isNew, area, town, benchmark } = property
    const details: Details = { name, kind, rooms, isNew: kind === 'flat' ? isNew : null, area, town }
    return { details, choice: { benchmark, asked: askedOf(optionsFor(details)) } }
  })
  const [details, setDetails] = useState(initial.details)
  const [choice, setChoice] = useState(initial.choice)
  const [valuation, setValuation] = useState(emptyValuation)
  const [step, setStep] = useState<1 | 2>(1)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [valuationProblem, setValuationProblem] = useState<ValuationProblem | null>(null)

  const options = optionsFor(details)
  const asked = askedOf(options)
  const benchmark = options.length === 0 ? null : choice?.asked === asked ? choice.benchmark : undefined
  const flat = details.kind === 'flat'

  // Each step starts at its top, also for a screen reader.
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current === step) return
    shown.current = step
    document.getElementById('prop-titulo')?.focus()
  }, [step])

  const set = (change: Partial<Details>) => {
    setDetails((current) => ({ ...current, ...change }))
    setProblem(null)
  }

  function stopAt(found: Problem | null): boolean {
    setProblem(found)
    if (found) document.querySelector<HTMLElement>(FOCUS[found])?.focus()
    return found !== null
  }

  function submit() {
    const { name, kind, rooms, isNew, area, town } = details
    if (step === 1) {
      const found = !name.trim() ? 'name' : !kind ? 'kind' : flat && isNew === null ? 'isNew' : !area ? 'area' : null
      if (stopAt(found)) return
      if (!property) return setStep(2)
    } else {
      const found = checkValuation(valuation, today)
      setValuationProblem(found)
      if (found) return
    }
    if (stopAt(benchmark === undefined ? 'choice' : null)) return
    if (!kind || !area) return
    onSave({
      id: property?.id ?? newId(),
      name: name.trim(),
      area,
      town: town.trim(),
      kind,
      rooms: flat ? rooms : null,
      isNew: flat && isNew === true,
      benchmark: benchmark ?? null,
      valuations: property?.valuations ?? [{ ...valuation, source: valuation.source.trim(), id: newId() }],
    })
  }

  const areas = areaNames(t)
  const kinds = kindNames(t)
  const roomChoices = [1, 2, 3, 4, 5, 6, 7, 8]
  if (details.rooms !== null && details.rooms > 8) roomChoices.push(details.rooms)

  const estimateChoice =
    options.length > 0 ? (
      <BenchmarkChoice
        options={options}
        value={benchmark}
        missing={problem === 'choice'}
        onChange={(next) => {
          setChoice({ benchmark: next, asked })
          setProblem(null)
        }}
      />
    ) : details.kind && details.area && (!flat || details.isNew !== null) ? (
      <p className="border-t border-line pt-6 text-base">
        {t(
          'No hay datos confiables de precios para este lugar y tipo de propiedad. Vas a ver los valores que cargues, sin una estimación.',
          'There is no reliable price data for this place and kind of property. You will see the values you enter, without an estimate.',
        )}
      </p>
    ) : null

  return (
    <FormDialog
      title={property ? t('Editar datos', 'Edit details') : t('Agregar una propiedad', 'Add a home')}
      step={property ? undefined : t(`Paso ${step} de 2`, `Step ${step} of 2`)}
      focusId="prop-nombre"
      dirty={
        JSON.stringify([details, choice, valuation]) !==
        JSON.stringify([initial.details, initial.choice, emptyValuation])
      }
      submitLabel={!property && step === 1 ? t('Seguir', 'Continue') : t('Guardar', 'Save')}
      onBack={step === 2 ? () => setStep(1) : undefined}
      onSubmit={submit}
      onClose={onClose}
    >
      {step === 1 ? (
        <>
          <Field
            id="prop-nombre"
            label={t('Nombre', 'Name')}
            hint={t('Por ejemplo: Casa de 9 de Julio.', 'For example: House in 9 de Julio.')}
            error={problem === 'name' ? t('Escribí un nombre.', 'Enter a name.') : null}
          >
            <input
              id="prop-nombre"
              type="text"
              maxLength={MAX_TEXT}
              autoComplete="off"
              value={details.name}
              aria-describedby={problem === 'name' ? 'prop-nombre-error' : 'prop-nombre-hint'}
              onChange={(event) => set({ name: event.target.value })}
              className={inputStyle}
            />
          </Field>

          <div id="prop-tipo">
            <Segmented<PropertyKind | ''>
              label={t('Tipo', 'Type')}
              value={details.kind}
              options={(['flat', 'house', 'land', 'other'] as const).map((value) => ({ value, label: kinds[value] }))}
              onChange={(kind) => set({ kind })}
            />
            {problem === 'kind' ? <ErrorText>{t('Elegí el tipo.', 'Choose the type.')}</ErrorText> : null}
          </div>

          {flat ? (
            <>
              <Field
                id="prop-ambientes"
                label={t('Ambientes', 'Rooms')}
                hint={t(
                  'Contá dormitorios, living y comedor. No cuentes cocina ni baño.',
                  'Count bedrooms, living room and dining room, not the kitchen or bathroom.',
                )}
              >
                <select
                  id="prop-ambientes"
                  value={details.rooms ?? ''}
                  aria-describedby="prop-ambientes-hint"
                  onChange={(event) => set({ rooms: Number(event.target.value) || null })}
                  className={cn(inputStyle, 'select')}
                >
                  <option value="">{t('No sé', 'I don’t know')}</option>
                  {roomChoices.map((count) => (
                    <option key={count} value={count}>
                      {count === 1 ? t('1 (monoambiente)', '1 (studio)') : count}
                    </option>
                  ))}
                </select>
              </Field>
              <div id="prop-estado">
                <Segmented
                  label={
                    property
                      ? t('¿Cómo estaba en la fecha del último valor?', 'What was it at the date of the latest value?')
                      : t('¿Cómo estaba en la fecha del valor que vas a cargar?', 'What was it at the date of the value you will enter?')
                  }
                  value={details.isNew === null ? '' : details.isNew ? 'new' : 'used'}
                  options={[
                    { value: 'used', label: t('Usado', 'Used') },
                    { value: 'new', label: t('A estrenar', 'New') },
                  ]}
                  onChange={(value) => set({ isNew: value === 'new' })}
                />
                {problem === 'isNew' ? (
                  <ErrorText>{t('Elegí usado o a estrenar.', 'Choose used or new.')}</ErrorText>
                ) : null}
              </div>
            </>
          ) : null}

          <Field
            id="prop-zona"
            label={t('Zona', 'Area')}
            error={problem === 'area' ? t('Elegí la zona.', 'Choose the area.') : null}
          >
            <select
              id="prop-zona"
              value={details.area}
              aria-describedby={problem === 'area' ? 'prop-zona-error' : undefined}
              onChange={(event) => set({ area: event.target.value as Details['area'] })}
              className={cn(inputStyle, 'select')}
            >
              <option value="">{t('Elegí una', 'Choose one')}</option>
              {(['caba', 'gba', 'pba', 'other'] as const).map((value) => (
                <option key={value} value={value}>
                  {areas[value]}
                </option>
              ))}
            </select>
          </Field>

          <Field id="prop-localidad" label={t('Barrio o localidad (opcional)', 'Neighbourhood or town (optional)')}>
            <input
              id="prop-localidad"
              type="text"
              maxLength={MAX_TEXT}
              value={details.town}
              onChange={(event) => set({ town: event.target.value })}
              className={inputStyle}
            />
          </Field>
          {property ? estimateChoice : null}
        </>
      ) : (
        <>
          <ValuationFields
            draft={valuation}
            problem={valuationProblem}
            today={today}
            onChange={(change) => {
              setValuation((current) => ({ ...current, ...change }))
              setValuationProblem(null)
            }}
          />
          {estimateChoice}
        </>
      )}
    </FormDialog>
  )
}

/** Nothing starts selected: an estimate is only made with prices the person agreed to. */
function BenchmarkChoice({
  options,
  value,
  missing,
  onChange,
}: {
  options: BenchmarkOption[]
  /** Undefined until answered. */
  value: string | null | undefined
  missing: boolean
  onChange: (benchmark: string | null) => void
}) {
  const { t, lang } = useLocale()
  const choices = [
    ...options.map(({ series, caution }) => ({
      id: series.id as string | null,
      title: t(`Estimar con: ${series.name.es}`, `Estimate with: ${series.name.en}`),
      text:
        series.priceType === 'asking'
          ? t('Es un promedio de avisos, no una tasación.', 'It is an average of listings, not an appraisal.')
          : t('Es un promedio de ventas, no una tasación.', 'It is an average of sales, not an appraisal.'),
      caution: caution?.[lang],
    })),
    {
      id: null,
      title: t('Usar solo mis valores', 'Use only my values'),
      text: t('Vas a ver el último valor que cargaste, sin estimación.', 'You will see the last value you entered, without an estimate.'),
      caution: undefined,
    },
  ]
  return (
    <fieldset id="prop-referencia" className="min-w-0" aria-describedby={missing ? 'prop-referencia-error' : undefined}>
      <legend className="mb-3 text-xl">
        {t('¿Querés que estimemos cómo cambió su valor?', 'Should we estimate how its value has changed?')}
      </legend>
      <div className="rows">
        {choices.map((choice) => (
          <label key={choice.id ?? 'none'} className="flex min-h-12 cursor-pointer gap-4 py-4">
            <input
              type="radio"
              name="prop-referencia"
              checked={value === choice.id}
              onChange={() => onChange(choice.id)}
              className="mt-0.5 size-6 shrink-0 accent-ink"
            />
            <span className="min-w-0 text-base">
              <span className="block font-medium">{choice.title}</span>
              <span className="block text-muted">{choice.text}</span>
              {choice.caution ? (
                <span className="mt-2 block">
                  <span className="font-medium">{t('Atención: ', 'Please note: ')}</span>
                  {choice.caution}
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
      {missing ? (
        <p id="prop-referencia-error" role="alert" className="mt-2 text-base font-medium text-red">
          {t('Elegí una opción.', 'Choose an option.')}
        </p>
      ) : null}
    </fieldset>
  )
}
