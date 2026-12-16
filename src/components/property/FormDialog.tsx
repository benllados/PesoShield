'use client'

import { useState, type ReactNode } from 'react'

import { Dialog } from '@/components/Dialog'
import { Button } from '@/components/ui'
import { useLocale } from '@/lib/locale'

/** A form in a dialog that asks before throwing away what was typed. */
export function FormDialog({
  title,
  step,
  focusId,
  dirty,
  submitLabel,
  onBack,
  onSubmit,
  onClose,
  children,
}: {
  title: string
  /** "Paso 1 de 2" */
  step?: string
  focusId: string
  dirty: boolean
  submitLabel: string
  onBack?: () => void
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useLocale()
  const [asking, setAsking] = useState(false)

  const requestClose = () => (dirty ? setAsking(true) : onClose())

  return (
    <Dialog titleId="prop-titulo" focusId={focusId} onRequestClose={requestClose} onClosed={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
        className="flex flex-col gap-7 p-5 sm:p-9"
      >
        <div>
          <h2 id="prop-titulo" tabIndex={-1} className="break-words text-3xl shadow-none outline-none">
            {title}
          </h2>
          {step ? <p className="mt-2 text-base text-muted">{step}</p> : null}
        </div>

        {children}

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
            <Button type="submit" className="flex-1">
              {submitLabel}
            </Button>
            {onBack ? (
              <Button tone="outline" onClick={onBack}>
                {t('Volver', 'Back')}
              </Button>
            ) : null}
            <Button tone="outline" onClick={requestClose}>
              {t('Cancelar', 'Cancel')}
            </Button>
          </div>
        )}
      </form>
    </Dialog>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2 text-base font-medium text-red">
      {children}
    </p>
  )
}
