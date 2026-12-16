'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Button, Field, inputStyle } from '@/components/ui'
import { forgotPassword, signIn, signUp } from '@/lib/account'
import { useLocale } from '@/lib/locale'

import { AccountForm, EmailField, FormMessage, MIN_PASSWORD, PasswordField, errorProps, looksLikeEmail, useExplain, type FormError } from './AccountForm'

/** Opens straight on "forgot my password". Used by links that have expired. */
export const FORGOT_HASH = '#olvide'

type Mode = 'in' | 'create' | 'forgot' | 'confirm-sent' | 'reset-sent'

export function SignForm({ expired }: { expired: boolean }) {
  const { t } = useLocale()
  const router = useRouter()
  const explain = useExplain()
  const [mode, setMode] = useState<Mode>('in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<FormError | null>(null)
  const creating = mode === 'create'

  useEffect(() => {
    if (window.location.hash === FORGOT_HASH) setMode('forgot')
  }, [])

  function go(next: Mode) {
    setMode(next)
    setError(null)
  }

  function firstProblem(): FormError | null {
    if (creating && !name.trim()) return { field: 'name', text: t('Escribí tu nombre.', 'Enter your name.') }
    if (!looksLikeEmail(email)) return explain('email')
    if (mode === 'forgot') return null
    if (creating && password.length < MIN_PASSWORD) return explain('password')
    if (!password) return { field: 'password', text: t('Escribí tu contraseña.', 'Enter your password.') }
    return null
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const problem = firstProblem()
    setError(problem)
    if (problem) return document.getElementById(`cuenta-${problem.field}`)?.focus()

    setWorking(true)
    if (mode === 'forgot') {
      const result = await forgotPassword(email)
      setWorking(false)
      return result ? setError(explain(result)) : go('reset-sent')
    }
    const result = creating ? await signUp(name, email, password) : await signIn(email, password)
    if (result === null) return router.push('/mi-mes')
    setWorking(false)
    if (result === 'confirm') return go('confirm-sent')
    setError(explain(result))
  }

  if (mode === 'confirm-sent' || mode === 'reset-sent') {
    return (
      <AccountForm
        title={t('Revisá tu email', 'Check your email')}
        lead={
          mode === 'reset-sent'
            ? t(`Si hay una cuenta con ${email}, te llega un enlace para elegir otra contraseña.`, `If there is an account for ${email}, a link to choose a new password is on its way.`)
            : t(`Mandamos un enlace a ${email}. Abrilo para terminar de crear tu cuenta.`, `We sent a link to ${email}. Open it to finish creating your account.`)
        }
      >
        <p role="status">
          {t('Puede tardar unos minutos. Si no lo ves, fijate en correo no deseado.', 'It can take a few minutes. If you don’t see it, check your spam folder.')}
        </p>
        <Button tone="outline" className="self-start" onClick={() => go('in')}>
          {t('Volver a entrar', 'Back to sign in')}
        </Button>
      </AccountForm>
    )
  }

  if (mode === 'forgot') {
    return (
      <AccountForm
        title={t('Olvidé mi contraseña', 'Forgot my password')}
        lead={t('Escribí tu email y te mandamos un enlace para elegir otra.', 'Enter your email and we’ll send you a link to choose a new one.')}
        onSubmit={submit}
      >
        <EmailField value={email} error={error} onChange={setEmail} />
        <FormMessage error={error} />
        <Button type="submit" tone="yellow" disabled={working}>
          {working ? t('Un momento…', 'One moment…') : t('Mandarme el enlace', 'Send me the link')}
        </Button>
        <button type="button" onClick={() => go('in')} className="link min-h-11 self-start text-base">
          {t('Volver a entrar', 'Back to sign in')}
        </button>
      </AccountForm>
    )
  }

  return (
    <AccountForm
      title={creating ? t('Crear tu cuenta', 'Create your account') : t('Entrar', 'Sign in')}
      lead={
        expired
          ? t('Tu sesión se cerró. Entrá de nuevo para ver tus datos.', 'You were signed out. Sign in again to see your data.')
          : t('Con una cuenta, tu mes queda guardado y lo ves desde cualquier equipo. Es gratis.', 'With an account, your month is saved and you can see it on any device. It’s free.')
      }
      onSubmit={submit}
    >
      {creating ? (
        <Field id="cuenta-name" label={t('Tu nombre', 'Your name')} error={error?.field === 'name' ? error.text : null}>
          <input
            id="cuenta-name"
            autoComplete="given-name"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputStyle}
            {...errorProps(error, 'name')}
          />
        </Field>
      ) : null}
      <EmailField value={email} error={error} onChange={setEmail} />
      <PasswordField value={password} error={error} isNew={creating} onChange={setPassword} />
      {creating ? null : (
        <button type="button" onClick={() => go('forgot')} className="link -mt-3 min-h-11 self-start text-base">
          {t('Olvidé mi contraseña', 'Forgot my password')}
        </button>
      )}
      <FormMessage error={error} />
      <Button type="submit" tone="yellow" disabled={working}>
        {working ? t('Un momento…', 'One moment…') : creating ? t('Crear cuenta', 'Create account') : t('Entrar', 'Sign in')}
      </Button>
      <button type="button" onClick={() => go(creating ? 'in' : 'create')} className="link min-h-11 self-start text-base">
        {creating ? t('Ya tengo cuenta', 'I already have an account') : t('No tengo cuenta: crear una', 'I don’t have an account: create one')}
      </button>
    </AccountForm>
  )
}
