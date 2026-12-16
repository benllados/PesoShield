/**
 * Reads a money field while it is being typed.
 *
 * People write cents and thousands with either "." or ",", so the text alone is
 * ambiguous: "1.500" is fifteen hundred in Buenos Aires. Three digits after a
 * separator are read as thousands and one or two as cents.
 */
export interface AmountReading {
  value: number
  /** Digits after the decimal mark, or null when there is no decimal mark. */
  cents: string | null
}

export type AmountEdit = 'type' | 'delete' | 'paste'

const digits = (text: string) => text.replace(/\D/g, '')

export function readAmount(text: string, decimal: ',' | '.', edit: AmountEdit): AmountReading {
  const clean = text.replace(/[^\d.,]/g, '')
  const at = Math.max(clean.lastIndexOf('.'), clean.lastIndexOf(','))
  const whole: AmountReading = { value: Number(digits(clean)), cents: null }
  if (at < 0) return whole

  const mark = clean[at]
  const before = clean.slice(0, at)
  const after = clean.slice(at + 1)
  const otherMark = mark === '.' ? ',' : '.'

  const isDecimal =
    after.length <= 2
      ? // Removing a digit from "1.500" leaves "1.50", which is still thousands.
        mark === decimal || edit === 'paste' || (edit === 'type' && after === '')
      : // "1.500,505" already has its thousands, so the last mark is the decimal.
        mark === decimal && before.includes(otherMark)
  if (!isDecimal) return whole

  const cents = after.slice(0, 2)
  return { value: Number(`${digits(before) || '0'}.${cents || '0'}`), cents }
}
