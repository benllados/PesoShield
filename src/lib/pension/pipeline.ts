/**
 * The reader without its surroundings: from a file to a reading.
 *
 * The browser (read.ts) and the tests each supply a Platform, so both run the
 * same steps and the same settings.
 */
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { Page as RecognisedPage, WorkerParams } from 'tesseract.js'

import type { ReadFailure, ReadOptions, ReadResult } from './contract.ts'
import { measureTilt, straighten, type Page, type Tilt, type Word } from './layout.ts'
import { parsePension } from './parse.ts'
import { evenOut, level } from './picture.ts'

const MAX_BYTES = 25 * 1024 * 1024
/** Statements run to one or two sheets. The rest of a long file is not worth the wait. */
const MAX_TEXT_PAGES = 8
const MAX_PICTURE_PAGES = 4

/** Long side of the picture handed to the recogniser, in pixels. */
const PICTURE_SIZE = { min: 1800, max: 2600 }

/** Page segmentation 3 is automatic. Threshold 2 (Sauvola) copes with shadows. */
export const RECOGNISER_SETTINGS = {
  tessedit_pageseg_mode: '3',
  thresholding_method: '2',
  user_defined_dpi: '200',
} as unknown as Partial<WorkerParams>

export interface Picture {
  width: number
  height: number
  draw(context: CanvasRenderingContext2D, width: number, height: number): void
  close(): void
}

export interface Recogniser {
  recognise(canvas: HTMLCanvasElement, onProgress: (ratio: number) => void): Promise<RecognisedPage>
  stop(): void
}

export interface Platform {
  openPdf(data: Uint8Array, signal: AbortSignal): Promise<PDFDocumentProxy>
  /** Rejects when the file is not a picture this platform can decode. */
  openPicture(file: File): Promise<Picture>
  createCanvas(width: number, height: number): HTMLCanvasElement
  startRecogniser(onProgress: (ratio: number) => void): Promise<Recogniser>
}

class Failure extends Error {
  reason: ReadFailure
  constructor(reason: ReadFailure) {
    super(reason)
    this.reason = reason
  }
}

type Kind = 'pdf' | 'picture'

/** Trusts the first bytes, not the name: phones and mail apps mislabel files. */
function kindOf(head: Uint8Array): Kind | null {
  const ascii = String.fromCharCode(...head)
  if (ascii.includes('%PDF-')) return 'pdf'
  if (head[0] === 0xff && head[1] === 0xd8) return 'picture'
  if (ascii.startsWith('\x89PNG')) return 'picture'
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'picture'
  if (ascii.slice(4, 8) === 'ftyp' && /hei|hev|mif1|msf1/.test(ascii.slice(8, 32))) return 'picture'
  return null
}

/** Frees the pixels now. Safari keeps them until memory runs out otherwise. */
function release(canvas: HTMLCanvasElement) {
  canvas.width = 0
  canvas.height = 0
}

interface Seen extends Page {
  tilt: Tilt | null
}

function toPage(recognised: RecognisedPage): Seen {
  const lines = (recognised.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
  const words = lines.flatMap((l) => l.words.map(({ text, bbox, confidence }) => ({ text, x0: bbox.x0, y0: bbox.y0, x1: bbox.x1, y1: bbox.y1, confidence })))
  const tilt = measureTilt(words, lines.map((l) => l.baseline))
  return { words: straighten(words, tilt), recognised: true, tilt }
}

/** Text of a page with upright positions, split into words. */
async function textWords(page: PDFPageProxy): Promise<Word[]> {
  const { transform } = page.getViewport({ scale: 1 })
  const content = await page.getTextContent()
  const words: Word[] = []
  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue
    const [a, b, c, d, e, f] = item.transform as number[]
    // Baseline direction and position on the page as shown, with y going down.
    const dx = transform[0] * a + transform[2] * b
    const dy = transform[1] * a + transform[3] * b
    // Sideways text is a watermark or a margin note.
    if (dx <= 0 || Math.abs(dy) > dx * 0.1) continue
    const x = transform[0] * e + transform[2] * f + transform[4]
    const y = transform[1] * e + transform[3] * f + transform[5]
    const height = Math.hypot(transform[0] * c + transform[2] * d, transform[1] * c + transform[3] * d)
    // One item can be a whole line, so share its width out by characters.
    const unit = item.width / item.str.length
    for (const match of item.str.matchAll(/\S+/g)) {
      const x0 = x + match.index * unit
      words.push({ text: match[0], x0, x1: x0 + match[0].length * unit, y0: y - height * 0.8, y1: y + height * 0.2, confidence: 100 })
    }
  }
  return joinPieces(words)
}

/** Some files place every few letters separately. Puts those words back together. */
function joinPieces(words: Word[]) {
  const joined: Word[] = []
  for (const word of words) {
    const last = joined[joined.length - 1]
    const height = word.y1 - word.y0
    if (last && Math.abs(last.y0 - word.y0) < height * 0.1 && Math.abs(word.x0 - last.x1) < height * 0.06) {
      last.text += word.text
      last.x1 = word.x1
    } else joined.push({ ...word })
  }
  return joined
}

/**
 * True when a page is a photo or a scan, even if it also carries text.
 *
 * Scanner apps hide their own recognised text behind the picture. It looks
 * exact but can be wrong, so it must not be taken for the file's own text.
 */
async function isScan(page: PDFPageProxy, OPS: Record<string, number>) {
  const [left, bottom, right, top] = page.view
  const area = (right - left) * (top - bottom)
  const { fnArray, argsArray } = await page.getOperatorList({ intent: 'print' })
  let matrix = [1, 0, 0, 1, 0, 0]
  const saved: number[][] = []
  const multiply = (m: number[], n: number[]) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
  let covered = 0
  let invisible = false
  for (let i = 0; i < fnArray.length; i++) {
    const op = fnArray[i]
    const args = argsArray[i]
    if (op === OPS.save) saved.push(matrix)
    else if (op === OPS.restore) matrix = saved.pop() ?? matrix
    else if (op === OPS.transform) matrix = multiply(matrix, Array.from(args as number[]))
    else if (op === OPS.paintFormXObjectBegin) {
      saved.push(matrix)
      if (args?.[0]) matrix = multiply(matrix, Array.from(args[0] as number[]))
    } else if (op === OPS.paintFormXObjectEnd) matrix = saved.pop() ?? matrix
    else if (op === OPS.setTextRenderingMode) invisible ||= args[0] === 3
    else if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject || op === OPS.paintImageMaskXObject) {
      // Adds up, because some scanners save a page as a stack of strips.
      covered += Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])
    }
  }
  return invisible || covered > area * 0.6
}

/** Fonts without a character map come out as nonsense, and then only a picture helps. */
const looksLikeSpanish = (words: Word[]) => /\b(de|total|fecha|importe|del|en|y|net|the)\b/i.test(words.map((w) => w.text).join(' '))

export async function readWith(platform: Platform, file: File, options: ReadOptions = {}): Promise<ReadResult> {
  const { onProgress } = options
  // A private signal, so that every path out of here also stops what is running.
  const stop = new AbortController()
  const aborted = () => new DOMException('The reading was stopped', 'AbortError')
  const onAbort = () => stop.abort()
  if (options.signal?.aborted) throw aborted()
  options.signal?.addEventListener('abort', onAbort, { once: true })

  let shown = 0
  const progress = (ratio: number) => {
    const next = Math.min(1, ratio)
    if (stop.signal.aborted || next <= shown) return
    shown = next
    onProgress?.(next)
  }

  // Workers that are shut down never answer, so waiting must end by itself.
  const halted = new Promise<never>((_, reject) => stop.signal.addEventListener('abort', () => reject(aborted()), { once: true }))
  halted.catch(() => {})

  try {
    return await Promise.race([read(platform, file, stop.signal, progress), halted])
  } catch (error) {
    if (options.signal?.aborted) throw aborted()
    return { ok: false, reason: error instanceof Failure ? error.reason : 'failed' }
  } finally {
    options.signal?.removeEventListener('abort', onAbort)
    stop.abort()
  }
}

async function read(platform: Platform, file: File, signal: AbortSignal, progress: (ratio: number) => void): Promise<ReadResult> {
  if (file.size > MAX_BYTES) throw new Failure('too-large')
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer())
  const kind = kindOf(head)
  if (!kind) throw new Failure('unsupported')
  progress(0.02)

  // Started on first use: a PDF with text never needs the recogniser.
  let starting: Promise<Recogniser> | null = null
  const recogniser = () => {
    starting ??= platform.startRecogniser((ratio) => progress(0.05 + 0.2 * ratio)).then((r) => {
      if (signal.aborted) r.stop()
      else signal.addEventListener('abort', () => r.stop(), { once: true })
      return r
    })
    return starting
  }
  const recognise: Recognise = async (canvas, from, to) => {
    const worker = await recogniser()
    // The caller already has its answer by now. This only ends the leftover work.
    signal.throwIfAborted()
    return toPage(await worker.recognise(canvas, (ratio) => progress(from + (to - from) * ratio)))
  }

  const sheets = kind === 'pdf' ? await openPdf(platform, file, signal) : [await openPicture(platform, file)]
  progress(0.05)

  const first: Page[] = []
  const pictures: { index: number; sheet: PictureSheet; turns: number; tilt: Tilt | null }[] = []
  for (const [index, sheet] of sheets.entries()) {
    if (sheet.page) first.push(sheet.page)
    else {
      const { page, turns } = await readUpright(platform, sheet, recognise, 0.25 + (0.4 * index) / sheets.length, 0.25 + (0.4 * (index + 1)) / sheets.length)
      first.push(page)
      pictures.push({ index, sheet, turns, tilt: page.tilt })
    }
  }
  let reading = parsePension(first)

  // A second look, with the page levelled and its shadows evened out, often
  // catches what the first one missed. The two then vouch for each other.
  if (pictures.length && !isSettled(reading)) {
    const second = [...first]
    for (const [i, { index, sheet, turns, tilt }] of pictures.entries()) {
      const canvas = await drawn(platform, sheet, turns)
      const flat = tilt ? level(canvas, tilt, platform.createCanvas) : canvas
      try {
        evenOut(flat)
        second[index] = await recognise(flat, 0.65 + (0.35 * i) / pictures.length, 0.65 + (0.35 * (i + 1)) / pictures.length)
      } finally {
        release(canvas)
        release(flat)
      }
    }
    reading = parsePension(first, second)
  }

  if (!reading) throw new Failure('unreadable')
  progress(1)
  return { ok: true, reading: { source: pictures.length ? 'image' : 'text', ...reading } }
}

/** True when another look could not improve anything. */
function isSettled(reading: ReturnType<typeof parsePension>) {
  if (!reading) return false
  const { period, paymentDate, gross, deductions, net, aguinaldo, bonus } = reading.fields
  return [period, paymentDate, gross, deductions, net].every((f) => f.confidence === 'sure') && aguinaldo.confidence !== 'check' && bonus.confidence !== 'check'
}

/** A page that has to be recognised. Drawn again when needed, to keep only one in memory. */
interface PictureSheet {
  page?: undefined
  draw(): Promise<HTMLCanvasElement>
}
type Sheet = { page: Page } | PictureSheet

type Recognise = (canvas: HTMLCanvasElement, from: number, to: number) => Promise<Seen>

async function openPdf(platform: Platform, file: File, signal: AbortSignal): Promise<Sheet[]> {
  let document: PDFDocumentProxy
  try {
    document = await platform.openPdf(new Uint8Array(await file.arrayBuffer()), signal)
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    if (name === 'PasswordException') throw new Failure('locked')
    throw new Failure(name === 'InvalidPDFException' || name === 'FormatError' ? 'unsupported' : 'failed')
  }
  const { OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')

  const sheets: Sheet[] = []
  let pictures = 0
  for (let number = 1; number <= Math.min(document.numPages, MAX_TEXT_PAGES); number++) {
    const page = await document.getPage(number)
    const words = await textWords(page)
    if (words.length >= 8 && looksLikeSpanish(words) && !(await isScan(page, OPS))) {
      sheets.push({ page: { words, recognised: false } })
    } else if (pictures++ < MAX_PICTURE_PAGES) {
      const size = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: PICTURE_SIZE.max / Math.max(size.width, size.height) })
      sheets.push({
        async draw() {
          const canvas = platform.createCanvas(Math.round(viewport.width), Math.round(viewport.height))
          // Drawing for the screen waits for animation frames, which stop when
          // the person switches to another app. Drawing for print does not.
          await page.render({ canvas, viewport, intent: 'print' }).promise
          page.cleanup()
          return canvas
        },
      })
    }
  }
  return sheets
}

async function openPicture(platform: Platform, file: File): Promise<PictureSheet> {
  const draw = async () => {
    const picture = await platform.openPicture(file)
    try {
      const long = Math.max(picture.width, picture.height)
      // Small screenshots are enlarged: the recogniser wants letters about 30 pixels tall.
      const scale = long > PICTURE_SIZE.max ? PICTURE_SIZE.max / long : long < PICTURE_SIZE.min ? Math.min(3, PICTURE_SIZE.min / long) : 1
      const width = Math.max(1, Math.round(picture.width * scale))
      const height = Math.max(1, Math.round(picture.height * scale))
      const canvas = platform.createCanvas(width, height)
      const context = canvas.getContext('2d')!
      // See-through screenshots would otherwise turn black.
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
      context.imageSmoothingQuality = 'high'
      picture.draw(context, width, height)
      return canvas
    } finally {
      picture.close()
    }
  }
  return {
    draw: () =>
      draw().catch(() => {
        throw new Failure('unsupported')
      }),
  }
}

/** Draws a page, turned by quarter turns when it was found lying on its side. */
async function drawn(platform: Platform, sheet: PictureSheet, turns: number) {
  const canvas = await sheet.draw()
  if (!turns) return canvas
  const sideways = turns % 2 === 1
  const turned = platform.createCanvas(sideways ? canvas.height : canvas.width, sideways ? canvas.width : canvas.height)
  const context = turned.getContext('2d')!
  context.translate(turned.width / 2, turned.height / 2)
  context.rotate((turns * Math.PI) / 2)
  context.drawImage(canvas, -canvas.width / 2, -canvas.height / 2)
  release(canvas)
  return turned
}

/** Reads a page, and tries its other sides when hardly a word makes sense. */
async function readUpright(platform: Platform, sheet: PictureSheet, recognise: Recognise, from: number, to: number) {
  let best: { page: Seen; turns: number } | null = null
  for (const turns of [0, 1, 3, 2]) {
    const canvas = await drawn(platform, sheet, turns)
    try {
      const page = await recognise(canvas, turns ? to : from, to)
      if (!best || legibleWords(page) > legibleWords(best.page)) best = { page, turns }
    } finally {
      release(canvas)
    }
    if (legibleWords(best.page) >= 8) break
  }
  return best!
}

/** Sideways lines can be recognised too, but then their words stand taller than wide. */
const legibleWords = (page: Page) => page.words.filter((w) => w.confidence > 75 && w.x1 - w.x0 > w.y1 - w.y0 && /^[\p{L}]{4,}/u.test(w.text)).length
