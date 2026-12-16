'use client'

import Link from 'next/link'

import { useAccount } from '@/lib/account'
import { useLocale } from '@/lib/locale'
import { flush } from '@/lib/store'

/** Says in plain words where this month is kept and whether it got there. */
export function SaveStatus() {
  const { t } = useLocale()
  const { status, available, user, saving, expired } = useAccount()

  if (status !== 'account') {
    return (
      <p className="max-w-[36rem]">
        {expired
          ? t('Tu sesión se cerró, así que esto queda solo en este navegador.', 'You were signed out, so this stays in this browser only.')
          : t(
              'Tus datos quedan solo en este navegador. Si lo borrás o cambiás de equipo, no los vas a ver.',
              'Your data stays in this browser only. If you clear it or switch devices, it won’t be there.',
            )}{' '}
        {available ? (
          <Link href="/cuenta" className="link text-ink">
            {expired ? t('Entrar de nuevo', 'Sign in again') : t('Guardarlos en una cuenta', 'Save it in an account')}
          </Link>
        ) : null}
      </p>
    )
  }

  if (saving === 'signed-out') {
    return (
      <p role="alert" className="max-w-[36rem] font-medium text-red">
        {t('Tu sesión se cerró y hay cambios sin guardar.', 'You were signed out with unsaved changes.')}{' '}
        <Link href="/cuenta" className="link">
          {t('Entrá de nuevo para guardarlos', 'Sign in again to save them')}
        </Link>
      </p>
    )
  }

  if (saving === 'failed') {
    return (
      <p role="alert" className="max-w-[36rem] font-medium text-red">
        {t('No pudimos guardar los últimos cambios.', 'We couldn’t save the latest changes.')}{' '}
        <button type="button" onClick={() => void flush()} className="link min-h-11">
          {t('Probar de nuevo', 'Try again')}
        </button>
      </p>
    )
  }

  return (
    <p role="status" className="max-w-[36rem]">
      {saving === 'saving'
        ? t('Guardando…', 'Saving…')
        : t(`Guardado en tu cuenta, ${user?.email}.`, `Saved in your account, ${user?.email}.`)}
    </p>
  )
}
