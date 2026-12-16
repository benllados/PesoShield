/**
 * What the statement reader hands to the review screen.
 *
 * The reader only proposes values. Nothing is saved until the person has seen
 * and confirmed every field, so a doubtful value must be marked, never hidden.
 */

/**
 * sure:    printed next to its label and consistent with the other figures.
 * check:   read, but faint, ambiguous, worked out from other fields, or in
 *          conflict with them. The review screen asks the person to look.
 * missing: not found. `value` is null.
 */
export type Confidence = 'sure' | 'check' | 'missing'

export interface FieldReading<T> {
  value: T | null
  confidence: Confidence
}

export type PensionCurrency = 'ARS' | 'USD' | 'EUR'

export interface PensionFields {
  /** The month the payment is for, "YYYY-MM". */
  period: FieldReading<string>
  /** The day the money was or will be paid, "YYYY-MM-DD". */
  paymentDate: FieldReading<string>
  currency: FieldReading<PensionCurrency>
  /** Total before deductions, including any aguinaldo and bonus. */
  gross: FieldReading<number>
  /** Sum of every deduction, as a positive number. */
  deductions: FieldReading<number>
  /** What the person receives. */
  net: FieldReading<number>
  /** Extra half-month salary, part of `gross`. Missing when not listed. */
  aguinaldo: FieldReading<number>
  /** One-off bonuses, part of `gross`. Missing when not listed. */
  bonus: FieldReading<number>
}

export interface PensionReading {
  /** Whether the text came from the file itself or was recognised from a picture. */
  source: 'text' | 'image'
  fields: PensionFields
  /** gross − deductions = net, within one unit. Null when a figure is missing. */
  addsUp: boolean | null
}

export type ReadFailure =
  /** Not a PDF or a picture this browser can open. */
  | 'unsupported'
  | 'too-large'
  /** The PDF asks for a password. */
  | 'locked'
  /** Opened, but no pension figures were found. */
  | 'unreadable'
  /** The reader itself could not start or crashed. */
  | 'failed'

export type ReadResult =
  | { ok: true; reading: PensionReading }
  | { ok: false; reason: ReadFailure }

export interface ReadOptions {
  /** Stops the work. The promise then rejects with an AbortError. */
  signal?: AbortSignal
  /** 0 to 1, for a progress bar. */
  onProgress?: (ratio: number) => void
}

/**
 * Runs entirely on the device. Never uploads, stores or logs the file or its
 * text, and never throws except for AbortError.
 */
export type ReadPensionStatement = (file: File, options?: ReadOptions) => Promise<ReadResult>
