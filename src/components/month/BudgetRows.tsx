'use client'

import { AmountInput, Bar, cn } from '@/components/ui'
import type { BudgetLine } from '@/lib/budget'
import { useLocale } from '@/lib/locale'
import { categoryName, type CategoryKey } from '@/lib/types'

const FILL = { normal: 'bg-ink', near: 'bg-taxi', over: 'bg-red' } as const

export function BudgetRows({
  lines,
  onChange,
}: {
  lines: readonly BudgetLine[]
  onChange: (category: CategoryKey, amount: number) => void
}) {
  const { t, f, lang } = useLocale()

  function status(line: BudgetLine): string {
    if (line.planned <= 0) return line.spent > 0 ? t('Sin plan', 'No plan set') : ''
    if (line.status === 'over') {
      return t(`Se pasó por ${f.ars(-line.remaining)}`, `Over by ${f.ars(-line.remaining)}`)
    }
    if (line.remaining === 0) return t('Llegaste al límite', 'At the limit')
    const left = t(`Quedan ${f.ars(line.remaining)}`, `${f.ars(line.remaining)} left`)
    return line.status === 'near' ? `${t('Cerca del límite', 'Near the limit')}. ${left}` : left
  }

  return (
    <ul className="rows">
      {lines.map((line) => {
        const name = categoryName(line.category, lang)
        const id = `plan-${line.category}`
        return (
          <li
            key={line.category}
            className="grid grid-cols-[1fr_minmax(0,11rem)] items-end gap-x-6 gap-y-3 py-5 md:py-6 md:grid-cols-[1.1fr_11rem_2fr] md:gap-x-12"
          >
            <h3 className="self-center text-2xl">{name}</h3>
            <div>
              <label htmlFor={id} className="block text-base text-muted">
                {t('Plan', 'Plan')}
                <span className="sr-only">: {name}</span>
              </label>
              <AmountInput
                id={id}
                currency="ARS"
                large={false}
                value={line.planned}
                onChange={(amount) => onChange(line.category, amount)}
              />
            </div>
            <div className="max-md:col-span-2">
              <div className="mb-2 flex flex-wrap justify-between gap-x-4 text-base">
                <span>
                  {t('Gastado', 'Spent')} <span className="figure">{f.ars(line.spent)}</span>
                </span>
                <span
                  className={cn(
                    line.status === 'over' && line.planned > 0 && 'font-medium text-red',
                    line.status === 'near' && line.remaining > 0 && 'font-medium',
                    (line.status === 'normal' || line.remaining === 0) && 'text-muted',
                  )}
                >
                  {status(line)}
                </span>
              </div>
              <Bar
                percent={line.percent}
                color={FILL[line.remaining === 0 ? 'normal' : line.status]}
                className="h-2.5"
                label={
                  line.planned > 0
                    ? t(
                        `${name}: ${f.percent(line.percent / 100)} del plan usado`,
                        `${name}: ${f.percent(line.percent / 100)} of plan used`,
                      )
                    : `${name}: ${t('sin plan', 'no plan set')}`
                }
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
