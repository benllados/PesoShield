'use client'

import { useState, type FormEvent, type ReactNode } from 'react'

import { BackgroundVideo } from '@/components/BackgroundVideo'
import { Field, inputStyle } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { AccountProblem } from '@/lib/account'

export const MIN_PASSWORD = 8
export const looksLikeEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text.trim())

export type FieldName = 'name' | 'email' | 'password'
export interface FormError {
  field: FieldName | null
  text: string
}

/** What went wrong, in words, and which field to fix. */
export function useExplain() {
  const { t } = useLocale()
  return (problem: AccountProblem): FormError => {
    switch (problem) {
      case 'credentials':
        return { field: 'password', text: t('El email o la contraseña no coinciden.', 'The email or password doesn’t match.') }
      case 'exists':
        return { field: 'email', text: t('Ya hay una cuenta con ese email. Probá entrar.', 'There is already an account with that email. Try signing in.') }
      case 'password':
        return { field: 'password', text: t(`Usá ${MIN_PASSWORD} letras o números, como mínimo.`, `Use at least ${MIN_PASSWORD} letters or numbers.`) }
      case 'email':
        return { field: 'email', text: t('Revisá el email: parece incompleto.', 'Check the email: it looks incomplete.') }
      case 'unconfirmed':
        return { field: 'email', text: t('Falta confirmar el email. Abrí el enlace que te mandamos.', 'Your email isn’t confirmed yet. Open the link we sent you.') }
      case 'expired':
        return { field: null, text: t('Este enlace ya se usó o venció. Pedí otro.', 'This link was already used or has expired. Ask for another.') }
      case 'wait':
        return { field: null, text: t('Hubo muchos intentos. Esperá unos minutos y probá de nuevo.', 'Too many attempts. Wait a few minutes and try again.') }
      default:
        return { field: null, text: t('No pudimos conectarnos. Probá de nuevo en un rato.', 'We couldn’t connect. Try again in a moment.') }
    }
  }
}

/** The sign-in pages: Buenos Aires on one side, the form on the other. */
export function AccountForm({
  title,
  lead,
  onSubmit,
  children,
}: {
  title: string
  lead?: string
  onSubmit?: (event: FormEvent) => void
  children?: ReactNode
}) {
  return (
    <div className="grid md:min-h-[calc(100svh-4.5rem)] md:grid-cols-2">
      <header className="page-banner relative isolate flex min-h-64 flex-col justify-end text-white">
        <BackgroundVideo name="cuenta" className="-z-20" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(11_14_20/.35),rgb(11_14_20/.35)_35%,rgb(11_14_20/.8))]" />
        <div className="px-[clamp(20px,4.5vw,64px)] pb-8 pt-12 md:pb-16">
          <h1 key={title} className="display arrive">
            {title}
          </h1>
          {lead ? (
            <p key={lead} className="arrive mt-4 max-w-[30rem] text-xl">
              {lead}
            </p>
          ) : null}
        </div>
      </header>
      <form
        key={title}
        onSubmit={onSubmit}
        noValidate
        className="arrive flex w-full max-w-[34rem] flex-col justify-center gap-6 px-[clamp(20px,4.5vw,64px)] py-12 md:mx-auto"
      >
        {children}
      </form>
    </div>
  )
}

export function FormMessage({ error }: { error: FormError | null }) {
  if (!error || error.field) return null
  return (
    <p role="alert" className="font-medium text-red">
      {error.text}
    </p>
  )
}

export const errorProps = (error: FormError | null, field: FieldName) =>
  error?.field === field ? { 'aria-describedby': `cuenta-${field}-error`, 'aria-invalid': true } : {}

export function EmailField({ value, error, onChange }: { value: string; error: FormError | null; onChange: (value: string) => void }) {
  return (
    <Field id="cuenta-email" label="Email" error={error?.field === 'email' ? error.text : null}>
      <input
        id="cuenta-email"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputStyle}
        {...errorProps(error, 'email')}
      />
    </Field>
  )
}

export function PasswordField({
  value,
  error,
  isNew,
  onChange,
}: {
  value: string
  error: FormError | null
  /** Choosing one, not typing the one they have. */
  isNew: boolean
  onChange: (value: string) => void
}) {
  const { t } = useLocale()
  const [visible, setVisible] = useState(false)
  return (
    <>
      <Field
        id="cuenta-password"
        label={t('Contraseña', 'Password')}
        error={error?.field === 'password' ? error.text : null}
        hint={isNew ? t(`${MIN_PASSWORD} letras o números, como mínimo.`, `At least ${MIN_PASSWORD} letters or numbers.`) : undefined}
      >
        <input
          id="cuenta-password"
          type={visible ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          maxLength={72}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputStyle}
          {...errorProps(error, 'password')}
        />
      </Field>
      <label className="-mt-3 flex min-h-11 items-center gap-3 text-base">
        <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className="size-6 accent-ink" />
        {t('Mostrar la contraseña', 'Show the password')}
      </label>
    </>
  )
}
