'use client'

import { useState } from 'react'

import { PageHead } from '@/components/PageHead'
import { Button, ButtonLink } from '@/components/ui'
import { deleteAccount, deleteRecords, signOut, useAccount } from '@/lib/account'
import { exportUserData } from '@/lib/export'
import { useLocale, usePageTitle } from '@/lib/locale'
import { load } from '@/lib/store'
import { getTransactions } from '@/lib/transactions'

import { MoveRecords } from './MoveRecords'
import { SignForm } from './SignForm'

export function AccountPage() {
  const { t } = useLocale()
  const { status, user, available, expired, saving } = useAccount()
  usePageTitle('Tu cuenta', 'Your account')

  if (status === 'loading') return <div className="min-h-[70vh] bg-night" aria-busy="true" />

  if (status === 'error') {
    return (
      <>
        <PageHead footage="cuenta" title={t('Tu cuenta', 'Your account')}>
          {t('No pudimos abrir tu cuenta. Tus datos siguen guardados.', 'We couldn’t open your account. Your data is still saved.')}
        </PageHead>
        <div className="wrap pb-24 pt-10">
          <Button onClick={() => void load()}>{t('Probar de nuevo', 'Try again')}</Button>
        </div>
      </>
    )
  }

  // Changes are waiting for this person to sign in again.
  if (saving === 'signed-out') return <SignForm expired />

  if (!user) {
    return available ? (
      <SignForm expired={expired} />
    ) : (
      <>
        <PageHead footage="cuenta" title={t('Tu cuenta', 'Your account')}>
          {t(
            'Las cuentas no están disponibles por ahora. Podés usar Mi mes igual: queda guardado en este navegador.',
            'Accounts aren’t available right now. You can still use My month: it stays saved in this browser.',
          )}
        </PageHead>
        <div className="wrap pb-24 pt-10">
          <ButtonLink href="/mi-mes">{t('Ir a Mi mes', 'Go to My month')}</ButtonLink>
        </div>
      </>
    )
  }

  return <Details name={user.name} email={user.email} />
}

function Details({ name, email }: { name: string; email: string }) {
  const { t } = useLocale()
  const [unsaved, setUnsaved] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const count = getTransactions().length

  async function leave() {
    setLeaving(true)
    if (!(await signOut({ evenIfUnsaved: unsaved }))) setUnsaved(true)
    setLeaving(false)
  }

  return (
    <>
      <PageHead footage="cuenta" title={t(`Hola, ${name || email}`, `Hello, ${name || email}`)}>
        {t(`Entraste con ${email}.`, `Signed in as ${email}.`)}
      </PageHead>

      <div className="wrap flex flex-col gap-16 pb-24 pt-10 md:pt-14">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/mi-mes" tone="yellow">
              {t('Ir a Mi mes', 'Go to My month')}
            </ButtonLink>
            <Button tone="outline" onClick={leave} disabled={leaving}>
              {unsaved ? t('Salir igual', 'Sign out anyway') : t('Salir de la cuenta', 'Sign out')}
            </Button>
          </div>
          {unsaved ? (
            <p role="alert" className="font-medium text-red">
              {t(
                'No pudimos guardar tus últimos cambios. Si salís ahora, se pierden.',
                'We couldn’t save your latest changes. If you sign out now, they will be lost.',
              )}
            </p>
          ) : null}
        </div>

        <MoveRecords always />

        <section>
          <h2 className="title mb-6">{t('Tus datos', 'Your data')}</h2>
          <ul className="rows">
            <li className="grid items-center gap-4 py-6 md:grid-cols-[1fr_auto]">
              <p>
                {t(
                  'Descargá una copia de tus movimientos, jubilaciones, gastos fijos, presupuestos y propiedades.',
                  'Download a copy of your movements, pensions, regular costs, budgets and homes.',
                )}
              </p>
              <Button tone="outline" onClick={exportUserData}>
                {t('Descargar mis datos', 'Download my data')}
              </Button>
            </li>
            <Erase
              explain={t('Vaciá tu cuenta y empezá de cero. Seguís teniendo cuenta.', 'Empty your account and start over. You keep the account.')}
              action={t('Borrar mis registros', 'Delete my records')}
              warning={t(
                `Se borran tus ${count} movimientos, tus gastos fijos, tus presupuestos y tus propiedades. No se puede deshacer.`,
                `This deletes your ${count} movements, regular costs, budgets and homes. It can’t be undone.`,
              )}
              confirm={t('Sí, borrar los registros', 'Yes, delete the records')}
              done={t('Listo, tu cuenta quedó vacía.', 'Done. Your account is empty.')}
              run={deleteRecords}
            />
            <Erase
              explain={t('Cerrá tu cuenta y borrá todo lo que guardaste.', 'Close your account and delete everything you saved.')}
              action={t('Borrar mi cuenta', 'Delete my account')}
              warning={t(
                `Se borran la cuenta ${email} y todos sus datos. No se puede deshacer.`,
                `This deletes the account ${email} and all its data. It can’t be undone.`,
              )}
              confirm={t('Sí, borrar mi cuenta', 'Yes, delete my account')}
              run={deleteAccount}
            />
          </ul>
        </section>
      </div>
    </>
  )
}

/** A deletion that says what will go before it goes. */
function Erase({
  explain,
  action,
  warning,
  confirm,
  done,
  run,
}: {
  explain: string
  action: string
  warning: string
  confirm: string
  done?: string
  run: () => Promise<string | null>
}) {
  const { t } = useLocale()
  const [step, setStep] = useState<'idle' | 'asking' | 'working' | 'done' | 'failed'>('idle')

  async function go() {
    setStep('working')
    setStep((await run()) ? 'failed' : 'done')
  }

  if (step === 'idle' || step === 'done') {
    return (
      <li className="grid items-center gap-4 py-6 md:grid-cols-[1fr_auto]">
        <p role={step === 'done' ? 'status' : undefined}>{step === 'done' ? done : explain}</p>
        <Button tone="outline" onClick={() => setStep('asking')}>
          {action}
        </Button>
      </li>
    )
  }
  return (
    <li className="flex flex-col gap-5 py-6">
      <p role="alert" className="max-w-[38rem] font-medium">
        {step === 'failed'
          ? t('No se pudo borrar. Revisá la conexión y probá de nuevo.', 'It couldn’t be deleted. Check your connection and try again.')
          : warning}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button autoFocus tone="outline" onClick={() => setStep('idle')} disabled={step === 'working'}>
          {t('No borrar', 'Don’t delete')}
        </Button>
        <Button onClick={go} disabled={step === 'working'} className="bg-red hover:bg-[#8f1813]">
          {confirm}
        </Button>
      </div>
    </li>
  )
}
