'use client'

import { useEffect, useState } from 'react'

import { Button } from '@/components/ui'
import { moveRecords, useAccount, type MoveResult } from '@/lib/account'
import { clearBrowserPlans, getBrowserPlans } from '@/lib/budget'
import { currentMonthKey } from '@/lib/format'
import { useLocale } from '@/lib/locale'
import { clearBrowserTransactions, getBrowserTransactions } from '@/lib/transactions'
import { clearBrowserList, getBrowserList } from '@/lib/store'
import type { Property } from '@/lib/property/contract'
import type { Bill, CategoryKey, Transaction } from '@/lib/types'

/** Remembers who chose to leave this browser's records out of their account. */
const LATER_KEY = 'pesoshield-move-later'

interface Found {
  movements: Transaction[]
  plans: { month: string; category: CategoryKey; planned: number }[]
  months: number
  bills: Bill[]
  properties: Property[]
}

function find(): Found | null {
  const movements = getBrowserTransactions()
  const plans = Object.entries(getBrowserPlans(currentMonthKey())).flatMap(([month, plan]) =>
    Object.entries(plan)
      .filter(([, planned]) => planned > 0)
      .map(([category, planned]) => ({ month, category: category as CategoryKey, planned })),
  )
  const bills = getBrowserList('bills')
  const properties = getBrowserList('properties')
  if (movements.length + plans.length + bills.length + properties.length === 0) return null
  return { movements, plans, months: new Set(plans.map((plan) => plan.month)).size, bills, properties }
}

/**
 * Offers to move what this browser saved before there was an account. The
 * browser's copy is only cleared once the account holds all of it.
 */
export function MoveRecords({ always = false }: { always?: boolean }) {
  const { t } = useLocale()
  const { user } = useAccount()
  const [found, setFound] = useState<Found | null>(null)
  const [step, setStep] = useState<'idle' | 'working' | 'failed'>('idle')
  const [result, setResult] = useState<MoveResult | null>(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    const later = localStorage.getItem(LATER_KEY) === userId
    setFound(later && !always ? null : find())
  }, [userId, always])

  function clear() {
    clearBrowserTransactions()
    clearBrowserPlans()
    clearBrowserList('bills')
    clearBrowserList('properties')
    localStorage.removeItem(LATER_KEY)
    setFound(null)
  }

  async function move() {
    if (!found) return
    setStep('working')
    const moved = await moveRecords(found)
    if (typeof moved === 'string') return setStep('failed')
    setStep('idle')
    setResult(moved)
    if (moved.different + moved.unreadable === 0) clear()
  }

  if (!user || (!found && !result)) return null

  if (result) {
    const kept = result.different + result.unreadable
    return (
      <section role="status" className="flex flex-col items-start gap-5 bg-mist p-6 md:p-9">
        <p className="max-w-[40rem] text-xl">
          {kept === 0
            ? t('Listo. Tus datos ya están en tu cuenta y los sacamos de este navegador.', 'Done. Your data is now in your account, and we removed it from this browser.')
            : t(
                `Pasamos lo que faltaba. ${kept === 1 ? 'Un dato era distinto' : `${kept} datos eran distintos`} en tu cuenta, así que dejamos lo de tu cuenta. La copia de este navegador sigue acá.`,
                `We moved what was missing. ${kept === 1 ? 'One item was different' : `${kept} items were different`} in your account, so we kept your account’s version. This browser’s copy is still here.`,
              )}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              setResult(null)
              // Asked and answered. It stays available on the account page.
              if (kept > 0) localStorage.setItem(LATER_KEY, user.id)
              setFound(null)
            }}
          >
            {t('Entendido', 'OK')}
          </Button>
          {kept > 0 ? (
            <Button
              tone="outline"
              onClick={() => {
                clear()
                setResult(null)
              }}
            >
              {t('Borrar la copia de este navegador', 'Delete this browser’s copy')}
            </Button>
          ) : null}
        </div>
      </section>
    )
  }

  const { movements, months, bills, properties } = found!
  const parts = [
    movements.length > 0 &&
      (movements.length === 1 ? t('1 movimiento', '1 transaction') : t(`${movements.length} movimientos`, `${movements.length} transactions`)),
    months > 0 && (months === 1 ? t('1 presupuesto', '1 budget') : t(`${months} presupuestos`, `${months} budgets`)),
    bills.length > 0 &&
      (bills.length === 1 ? t('1 gasto fijo', '1 regular cost') : t(`${bills.length} gastos fijos`, `${bills.length} regular costs`)),
    properties.length > 0 &&
      (properties.length === 1 ? t('1 propiedad', '1 home') : t(`${properties.length} propiedades`, `${properties.length} homes`)),
  ].filter((part): part is string => Boolean(part))
  const listed = (and: string) =>
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${and} ${parts.at(-1)}` : parts[0]

  return (
    <section aria-labelledby="pasar" className="flex flex-col items-start gap-5 bg-mist p-6 md:p-9">
      <h2 id="pasar" className="text-3xl">
        {t('¿Pasamos estos datos a tu cuenta?', 'Move this data to your account?')}
      </h2>
      <p className="max-w-[40rem]">
        {t(
          `Este navegador tiene ${listed('y')}. No cambiamos nada de lo que ya está en tu cuenta.`,
          `This browser has ${listed('and')}. Nothing already in your account will change.`,
        )}
      </p>
      {step === 'failed' ? (
        <p role="alert" className="font-medium text-red">
          {t('No se pudo pasar todo. Tus datos siguen acá: probá de nuevo.', 'Not everything could be moved. Your data is still here: try again.')}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button onClick={move} disabled={step === 'working'}>
          {step === 'working' ? t('Pasando…', 'Moving…') : t('Pasar a mi cuenta', 'Move to my account')}
        </Button>
        {always ? null : (
          <Button
            tone="outline"
            disabled={step === 'working'}
            onClick={() => {
              localStorage.setItem(LATER_KEY, user.id)
              setFound(null)
            }}
          >
            {t('No son míos, dejarlos acá', 'Not mine, leave them here')}
          </Button>
        )}
      </div>
    </section>
  )
}
