'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { Button, ButtonLink } from '@/components/ui'
import { resetPassword } from '@/lib/account'
import { useLocale, usePageTitle } from '@/lib/locale'

import { AccountForm, FormMessage, MIN_PASSWORD, PasswordField, useExplain, type FormError } from './AccountForm'
import { FORGOT_HASH } from './SignForm'

/** Where the emailed link lands. */
export function NewPassword() {
  const { t } = useLocale()
  const router = useRouter()
  const explain = useExplain()
  const token = useRef<string | null>(null)
  const [link, setLink] = useState<'checking' | 'ready' | 'unusable'>('checking')
  const [password, setPassword] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<FormError | null>(null)
  usePageTitle('Contraseña nueva', 'New password')

  useEffect(() => {
    // Kept in memory and taken out of the address, so it isn't left in the history.
    token.current ??= new URLSearchParams(window.location.hash.slice(1)).get('clave')
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
    setLink(token.current ? 'ready' : 'unusable')
  }, [])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (password.length < MIN_PASSWORD) {
      setError(explain('password'))
      return document.getElementById('cuenta-password')?.focus()
    }
    setError(null)
    setWorking(true)
    const problem = await resetPassword(token.current!, password)
    if (!problem) return router.push('/mi-mes')
    setWorking(false)
    if (problem === 'expired') setLink('unusable')
    else setError(explain(problem))
  }

  if (link === 'checking') return <div className="min-h-[70vh] bg-night" aria-busy="true" />

  if (link === 'unusable') {
    return (
      <AccountForm title={t('El enlace no sirve', 'This link doesn’t work')} lead={explain('expired').text}>
        <ButtonLink href={`/cuenta${FORGOT_HASH}`} tone="yellow" className="self-start">
          {t('Pedir otro enlace', 'Ask for another link')}
        </ButtonLink>
      </AccountForm>
    )
  }

  return (
    <AccountForm
      title={t('Contraseña nueva', 'New password')}
      lead={t('Elegí una que te acuerdes. Después entrás directo a tu cuenta.', 'Choose one you’ll remember. Then you go straight to your account.')}
      onSubmit={submit}
    >
      <PasswordField value={password} error={error} isNew onChange={setPassword} />
      <FormMessage error={error} />
      <Button type="submit" tone="yellow" disabled={working}>
        {working ? t('Un momento…', 'One moment…') : t('Guardar y entrar', 'Save and sign in')}
      </Button>
    </AccountForm>
  )
}
