'use client'

import { useEffect, useRef, useState } from 'react'

import { PageHead } from '@/components/PageHead'
import { MoveRecords } from '@/components/account/MoveRecords'
import { SaveStatus } from '@/components/account/SaveStatus'
import { Button, cn } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { billsFor, dueDate, stillToPay } from '@/lib/bills'
import {
  buildBudgetLines,
  getMonthTotals,
  getPlannedBudget,
  getSpentByCategory,
  savePlannedBudget,
} from '@/lib/budget'
import { exportUserData } from '@/lib/export'
import { currentMonthKey, daysLeftInMonth, shiftMonth, todayISO } from '@/lib/format'
import { useLocale, usePageTitle } from '@/lib/locale'
import { movementTitle } from '@/lib/names'
import { buildMonthlySummary } from '@/lib/monthly-summary'
import { getList, load, removeItem, saveItem } from '@/lib/store'
import {
  addTransaction,
  deleteTransaction,
  getTransactions,
  restoreTransaction,
  updateTransaction,
} from '@/lib/transactions'
import { useFade } from '@/lib/use-fade'
import { categoryName, type Bill, type CategoryKey, type Transaction } from '@/lib/types'

import { BillDialog, Bills } from './Bills'
import { BudgetRows } from './BudgetRows'
import { MovementDialog } from './MovementDialog'
import { Movements } from './Movements'
import { PensionDialog } from './PensionDialog'
import { PensionPower } from './PensionPower'

const UNDO_MS = 20_000

interface Undo {
  text: string
  revert: () => void
  /** The month it landed in. Null when there is nothing to go and see. */
  month: string | null
}

type Open =
  | { name: 'movement'; movement: Transaction | null }
  | { name: 'pension'; movement: Transaction | null; month?: string }
  | { name: 'bill'; bill: Bill | null }
  | { name: 'pay'; bill: Bill }

export function MonthPage() {
  const { t, f, lang } = useLocale()
  usePageTitle('Mi mes', 'My month')
  const account = useAccount()
  // Null until mounted: the month and the data both come from the browser.
  const [month, setMonth] = useState<string | null>(null)
  const [, refresh] = useState(0)
  const [open, setOpen] = useState<Open | null>(null)
  /** Oldest first, so several changes in a row can be taken back one by one. */
  const [undos, setUndos] = useState<Undo[]>([])
  const undo = undos.at(-1)
  const timer = useRef<number | undefined>(undefined)
  const undoButton = useRef<HTMLButtonElement>(null)
  const sections = useFade<HTMLDivElement>(month)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    setMonth(currentMonthKey())
    return () => window.clearTimeout(timer.current)
  }, [])

  // A row that left the list took the focus with it, so move to the way back.
  useEffect(() => {
    if (undo && document.activeElement === document.body) undoButton.current?.focus()
  }, [undo])

  if (!month || account.status === 'loading') {
    return (
      <>
        <PageHead footage="mes" title={t('Mi mes', 'My month')} />
        <div className="min-h-[60vh]" aria-busy="true" />
      </>
    )
  }

  if (account.status === 'error') {
    return (
      <>
        <PageHead footage="mes" title={t('Mi mes', 'My month')} />
        <div className="wrap min-h-[50vh] pb-24 pt-10">
          <p role="alert" className="mb-8 max-w-[34rem] text-xl">
            {t(
              'No pudimos abrir tu cuenta. Tus datos siguen guardados: revisá la conexión y probá de nuevo.',
              'We couldn’t open your account. Your data is still saved: check your connection and try again.',
            )}
          </p>
          <Button onClick={() => void load()}>{t('Probar de nuevo', 'Try again')}</Button>
        </div>
      </>
    )
  }

  const thisMonth = currentMonthKey()
  const planned = getPlannedBudget(month)
  const lines = buildBudgetLines(planned, getSpentByCategory(month))
  const totals = getMonthTotals(month)
  const previousMonth = shiftMonth(month, -1)
  const totalPlanned = lines.reduce((sum, line) => sum + line.planned, 0)
  const left = totalPlanned - totals.spent
  const isCurrent = month === thisMonth
  const movements = getTransactions().filter((tx) => tx.date.startsWith(month))
  const bills = billsFor(month, getList('bills'), getTransactions(), todayISO())
  const toPay = stillToPay(bills)
  const pension = movements.reduce((sum, tx) => sum + (tx.pension ? tx.amount : 0), 0)
  const summary = buildMonthlySummary({
    month,
    previousMonth,
    lines,
    totals,
    previous: getMonthTotals(previousMonth),
    today: isCurrent ? Number(todayISO().slice(8)) : null,
    daysLeft: daysLeftInMonth(month),
    lang,
    f,
  })

  function setPlan(category: CategoryKey, amount: number) {
    savePlannedBudget(month!, { ...planned, [category]: amount })
    refresh((n) => n + 1)
  }

  function remember(text: string, revert: () => void, landed: string | null) {
    setOpen(null)
    setUndos((earlier) => [...earlier, { text, revert, month: landed }])
    expireUndo()
  }

  /** `alsoUndo` takes back anything that was saved along with it. */
  function saveMovement(tx: Transaction, alsoUndo?: () => void) {
    const before = getTransactions().find((saved) => saved.id === tx.id) ?? null
    const added = !(open && 'movement' in open && open.movement)
    // A second tap on Save, before the dialog closed.
    if (added && before) return
    if (added) addTransaction(tx)
    else updateTransaction(tx)
    const name = titleOf(tx)
    const landed = tx.date.slice(0, 7)
    remember(
      landed !== month
        ? t(`“${name}” quedó en ${f.month(landed)}.`, `“${name}” is now in ${f.month(landed)}.`)
        : added
          ? t(`Agregaste “${name}”.`, `Added “${name}”.`)
          : t(`Guardaste los cambios en “${name}”.`, `Saved changes to “${name}”.`),
      () => {
        restoreTransaction(tx.id, before)
        alsoUndo?.()
      },
      landed,
    )
  }

  function removeMovement(tx: Transaction) {
    deleteTransaction(tx.id)
    remember(t(`Borraste “${titleOf(tx)}”.`, `Deleted “${titleOf(tx)}”.`), () => restoreTransaction(tx.id, tx), null)
  }

  function titleOf(tx: Transaction): string {
    return movementTitle(tx, lang) || (tx.type === 'ingreso' ? t('Ingreso', 'Income') : categoryName(tx.category, lang))
  }

  function saveBill(bill: Bill) {
    const before = getList('bills').find((saved) => saved.id === bill.id)
    if (before && open?.name === 'bill' && !open.bill) return
    saveItem('bills', bill)
    remember(
      before ? t(`Guardaste los cambios en “${bill.name}”.`, `Saved changes to “${bill.name}”.`) : t(`Agregaste “${bill.name}”.`, `Added “${bill.name}”.`),
      () => (before ? saveItem('bills', before) : removeItem('bills', bill.id)),
      null,
    )
  }

  function removeBill(bill: Bill) {
    removeItem('bills', bill.id)
    remember(t(`Sacaste “${bill.name}” de la lista.`, `Removed “${bill.name}”.`), () => saveItem('bills', bill), null)
  }

  /** Never removes the button from under someone who is on it. */
  function expireUndo() {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (document.activeElement === undoButton.current) expireUndo()
      else setUndos([])
    }, UNDO_MS)
  }

  function undoLast() {
    if (!undo) return
    undo.revert()
    setUndos((all) => all.slice(0, -1))
    if (undos.length > 1) expireUndo()
    else heading.current?.focus({ preventScroll: true })
  }

  const elsewhere = undo?.month && undo.month !== month ? undo.month : null

  return (
    <>
      <PageHead footage="mes" title={t('Mi mes', 'My month')}>
        <div className="flex flex-wrap items-center gap-x-6">
          <p aria-live="polite" className="w-full text-3xl font-medium first-letter:uppercase sm:w-auto">
            {f.month(month)}
          </p>
          <button type="button" onClick={() => setMonth(previousMonth)} className="link min-h-11 text-base">
            {t('Mes anterior', 'Previous month')}
          </button>
          {!isCurrent ? (
            <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="link min-h-11 text-base">
              {t('Mes siguiente', 'Next month')}
            </button>
          ) : null}
        </div>
      </PageHead>

      <div ref={sections}>
        <div className="wrap pt-8 md:pt-10">
          <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:*:w-full">
            <Button tone="yellow" onClick={() => setOpen({ name: 'movement', movement: null })}>
              {t('Agregar movimiento', 'Add movement')}
            </Button>
            <Button tone="outline" onClick={() => setOpen({ name: 'pension', movement: null })}>
              {t('Importar jubilación', 'Import pension')}
            </Button>
          </div>

          <div className="mt-8 flex flex-col gap-6 empty:hidden">
            {account.saving === 'failed' || account.saving === 'signed-out' ? <SaveStatus /> : null}
            <MoveRecords />
          </div>

          <dl className="mt-10 grid gap-x-12 gap-y-6 border-y border-line py-8 md:grid-cols-3">
            <Figure label={t('Entró', 'Income')} value={f.ars(totals.income)}>
              {pension > 0
                ? pension === totals.income
                  ? t('Todo de tu jubilación', 'All from your pension')
                  : t(`Jubilación: ${f.ars(pension)}`, `Pension: ${f.ars(pension)}`)
                : null}
            </Figure>
            <Figure label={t('Gastaste', 'Spent')} value={f.ars(totals.spent)}>
              {toPay > 0 ? t(`Falta pagar: ${f.ars(toPay)}`, `Left to pay: ${f.ars(toPay)}`) : null}
            </Figure>
            <Figure
              label={
                totalPlanned > 0 && left < 0
                  ? t('Te pasaste del presupuesto por', 'Over budget by')
                  : t('Queda del presupuesto', 'Left in the budget')
              }
              value={totalPlanned > 0 ? f.ars(Math.abs(left)) : t('Sin plan', 'No plan yet')}
              alert={totalPlanned > 0 && left < 0}
            />
          </dl>
        </div>

        <PensionPower
          month={month}
          movements={getTransactions()}
          onAddPension={(base) => setOpen({ name: 'pension', movement: null, month: base })}
        />

        <Bills
          list={bills}
          onAdd={() => setOpen({ name: 'bill', bill: null })}
          onEdit={(bill) => setOpen({ name: 'bill', bill })}
          onPay={(bill) => setOpen({ name: 'pay', bill })}
        />

        <section className="wrap pb-[clamp(64px,9vw,128px)]">
          <h2 className="title">{t('Presupuesto', 'Budget')}</h2>
          <p className="mb-8 mt-4 max-w-[34rem] text-muted">
            {t(
              'Escribí cuánto pensás gastar en cada categoría. Se guarda solo.',
              'Enter what you plan to spend in each category. It saves as you type.',
            )}
          </p>
          <BudgetRows lines={lines} onChange={setPlan} />
        </section>

        {summary ? (
          <section className="bg-taxi">
            <div className="wrap grid gap-8 py-16 md:grid-cols-[1fr_1.6fr] md:py-20">
              <h2 className="title">{t('En pocas palabras', 'In short')}</h2>
              <ul className="flex flex-col gap-3 text-xl md:text-2xl">
                {summary.map((sentence) => (
                  <li key={sentence}>{sentence}</li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        <section className="wrap band">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 ref={heading} tabIndex={-1} className="title shadow-none outline-none">{t('Movimientos', 'Movements')}</h2>
            <Button tone="outline" onClick={() => setOpen({ name: 'movement', movement: null })}>
              {t('Agregar', 'Add')}
            </Button>
          </div>
          <Movements
            key={month}
            movements={movements}
            onEdit={(tx) => setOpen(tx.pension ? { name: 'pension', movement: tx } : { name: 'movement', movement: tx })}
            onDelete={removeMovement}
          />

          <div className="mt-16 flex flex-wrap items-center justify-between gap-5 text-base text-muted">
            <SaveStatus />
            <button type="button" onClick={exportUserData} className="link min-h-11 text-ink">
              {t('Descargar mis datos', 'Download my data')}
            </button>
          </div>
        </section>

      </div>

      {open?.name === 'pension' ? (
        <PensionDialog
          movement={open.movement}
          month={open.month ?? month}
          startByHand={open.month !== undefined}
          saved={getTransactions()}
          onClose={() => setOpen(null)}
          onSave={(tx) => {
            saveMovement(tx)
            // A statement is often from an earlier month, so show where it landed,
            // unless it was added to compare with the month on screen.
            if (!open.month) setMonth(tx.date.slice(0, 7))
          }}
        />
      ) : open?.name === 'movement' || open?.name === 'pay' ? (
        <MovementDialog
          movement={open.name === 'movement' ? open.movement : null}
          paying={open.name === 'pay' ? { bill: open.bill, month } : null}
          defaultDate={isCurrent ? todayISO() : open.name === 'pay' ? dueDate(open.bill, month) : lastDay(month)}
          onClose={() => setOpen(null)}
          onSave={(tx, nextAmount) => {
            if (open.name !== 'pay' || !nextAmount) return saveMovement(tx)
            const { bill } = open
            saveMovement(tx, () => saveItem('bills', bill))
            saveItem('bills', { ...bill, amount: nextAmount })
          }}
        />
      ) : open?.name === 'bill' ? (
        <BillDialog bill={open.bill} month={month} onClose={() => setOpen(null)} onSave={saveBill} onDelete={removeBill} />
      ) : null}

      <div role="status" className="fixed inset-x-0 bottom-0 z-30">
        {undo ? (
          <div key={undos.length} className="rise wrap flex flex-wrap items-center justify-between gap-x-8 bg-night py-3 text-white">
            <span className="min-w-0 break-words">{undo.text}</span>
            <span className="flex gap-6 whitespace-nowrap">
              {elsewhere ? (
                <button type="button" onClick={() => setMonth(elsewhere)} className="link min-h-11">
                  {t('Ver ese mes', 'See that month')}
                </button>
              ) : null}
              <button ref={undoButton} type="button" onClick={undoLast} className="link min-h-11 min-w-11 font-medium text-taxi">
                {t('Deshacer', 'Undo')}
              </button>
            </span>
          </div>
        ) : null}
      </div>
    </>
  )
}

/** "2026-11" → "2026-11-30" */
function lastDay(month: string): string {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10)
}

function Figure({
  label,
  value,
  alert = false,
  children,
}: {
  label: string
  value: string
  alert?: boolean
  children?: React.ReactNode
}) {
  return (
    <div>
      <dt className="text-base text-muted">{label}</dt>
      <dd className={cn('figure text-[clamp(2rem,3.4vw,3rem)] leading-tight', alert && 'text-red')}>
        {value}
      </dd>
      {children ? <dd className="text-base text-muted">{children}</dd> : null}
    </div>
  )
}
