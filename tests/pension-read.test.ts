import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import type { PensionFields, ReadResult } from '../src/lib/pension/contract.ts'
import { readWith } from '../src/lib/pension/pipeline.ts'
import { imagePdf } from './fixtures/pension/pdf.mjs'
import { node } from './fixtures/pension/node-platform.ts'

const fixture = async (name: string) => new File([await readFile(new URL(`fixtures/pension/${name}`, import.meta.url))], name)

/** Writes every field as "value confidence", which keeps the expectations readable. */
function shown(result: ReadResult) {
  if (!result.ok) return result.reason
  const { fields, source, addsUp } = result.reading
  const text = (key: keyof PensionFields) => (fields[key].value === null ? fields[key].confidence : `${fields[key].value} ${fields[key].confidence}`)
  return {
    source,
    addsUp,
    period: text('period'),
    paymentDate: text('paymentDate'),
    currency: text('currency'),
    gross: text('gross'),
    deductions: text('deductions'),
    net: text('net'),
    aguinaldo: text('aguinaldo'),
    bonus: text('bonus'),
  }
}

const november: Exclude<ReturnType<typeof shown>, string> = {
  source: 'text',
  addsUp: true,
  period: '2026-11 sure',
  paymentDate: '2026-11-10 sure',
  currency: 'ARS sure',
  gross: '759000 sure',
  deductions: '81519.65 sure',
  net: '677480.35 sure',
  aguinaldo: 'missing',
  bonus: 'missing',
}

const expected: Record<string, ReturnType<typeof shown>> = {
  'anses-texto.pdf': november,
  'anses-dos-hojas.pdf': november,
  'anses-captura.png': { ...november, source: 'image' },
  'anses-foto.jpg': { ...november, source: 'image' },
  'anses-escaneado.pdf': { ...november, source: 'image', paymentDate: '2026-11-12 sure', gross: '470224.6 sure', deductions: '18808.99 sure', net: '451415.61 sure' },
  'anses-junio-aguinaldo.pdf': {
    ...november,
    period: '2026-06 sure',
    paymentDate: '2026-06-09 sure',
    gross: '668125.6 sure',
    deductions: '17943.77 sure',
    net: '650181.83 sure',
    aguinaldo: '199375.2 sure',
    bonus: '70000 sure',
  },
  // The only "$" was on the missing line, so the currency is no longer stated.
  'anses-sin-neto.pdf': { ...november, currency: 'ARS check', net: '677480.35 check' },
  'anses-no-cierra.pdf': { ...november, addsUp: false, gross: '759000 check', deductions: '81519.65 check', net: '667480.35 check' },
  'ips-texto.pdf': { ...november, paymentDate: '2026-11-30 sure', gross: '1065778.08 sure', deductions: '53141.35 sure', net: '1012636.73 sure' },
  'exterior-dolares.pdf': { ...november, paymentDate: '2026-11-03 sure', currency: 'USD sure', gross: '1284 sure', deductions: '192.6 sure', net: '1091.4 sure' },
  'exterior-euros.pdf': { ...november, paymentDate: '2026-11-25 sure', currency: 'EUR sure', gross: '934.18 sure', deductions: '37.37 sure', net: '896.81 sure' },
  'anses-con-clave.pdf': 'locked',
  'ticket-supermercado.png': 'unreadable',
}

for (const [name, result] of Object.entries(expected)) {
  test(name, async () => {
    const seen: number[] = []
    assert.deepEqual(shown(await readWith(node, await fixture(name), { onProgress: (ratio) => seen.push(ratio) })), result)
    assert.deepEqual(seen, [...seen].sort((a, b) => a - b), 'progress only moves forward')
    assert.ok(seen.every((ratio) => ratio > 0 && ratio <= 1))
  })
}

test('text hidden behind a scan is not trusted', async () => {
  const { default: sharp } = await import('sharp')
  const photo = await sharp(await readFile(new URL('fixtures/pension/anses-foto.jpg', import.meta.url))).rotate().jpeg().toBuffer()
  // What a scanner app would write: its own, wrong, idea of the text.
  const lines = ['ANSES Recibo de haberes de la persona', 'Total haberes 999.000,00', 'Total descuentos 99.000,00', 'Neto a cobrar 900.000,00']
  const hidden = `BT /F1 12 Tf 3 Tr ${lines.map((l, i) => `1 0 0 1 60 ${700 - i * 20} Tm (${l}) Tj`).join(' ')} ET`
  const result = shown(await readWith(node, new File([imagePdf(photo, 1920, 2560, hidden)], 'scan.pdf')))
  assert.ok(typeof result === 'object')
  assert.equal(result.source, 'image')
  assert.equal(result.net, '677480.35 sure')
})

test('a photo saved on its side is still read', async () => {
  const { default: sharp } = await import('sharp')
  const upright = await sharp(await readFile(new URL('fixtures/pension/anses-captura.png', import.meta.url))).rotate(90).png().toBuffer()
  const result = shown(await readWith(node, new File([new Uint8Array(upright)], 'side.png')))
  assert.ok(typeof result === 'object')
  assert.equal(result.net, '677480.35 sure')
})

test('files that cannot be opened say why', async () => {
  const reason = async (file: File) => shown(await readWith(node, file))
  assert.equal(await reason(new File(['hola'], 'nota.pdf', { type: 'application/pdf' })), 'unsupported')
  assert.equal(await reason(new File([], 'vacio.jpg')), 'unsupported')
  assert.equal(await reason(new File(['%PDF-1.4 roto'], 'roto.pdf')), 'unsupported')
  assert.equal(await reason(new File([new Uint8Array([0xff, 0xd8, 0xff, 0, 0])], 'rota.jpg')), 'unsupported')
  assert.equal(await reason(new File([new Uint8Array(26 * 1024 * 1024)], 'enorme.pdf')), 'too-large')
  const broken = { ...node, startRecogniser: () => Promise.reject(new Error('no wasm')) }
  assert.equal(shown(await readWith(broken, await fixture('anses-captura.png'))), 'failed')
})

test('stopping rejects with AbortError and releases the recogniser', async () => {
  let stopped = 0
  const watched = {
    ...node,
    async startRecogniser(onProgress: (ratio: number) => void) {
      const recogniser = await node.startRecogniser(onProgress)
      return {
        ...recogniser,
        stop() {
          stopped++
          recogniser.stop()
        },
      }
    },
  }
  const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError'

  const control = new AbortController()
  const file = await fixture('anses-foto.jpg')
  await assert.rejects(readWith(watched, file, { signal: control.signal, onProgress: (ratio) => ratio > 0.3 && control.abort() }), isAbort)
  assert.equal(stopped, 1)
  await assert.rejects(readWith(watched, file, { signal: AbortSignal.abort() }), isAbort)

  await readWith(watched, await fixture('anses-captura.png'))
  assert.equal(stopped, 2)
})

test('the files served to the browser match the installed packages', async () => {
  const pairs = {
    'pdf.worker.min.mjs': 'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    'tesseract.worker.min.js': 'tesseract.js/dist/worker.min.js',
    'tesseract-core-simd-lstm.wasm': 'tesseract.js-core/tesseract-core-simd-lstm.wasm',
  }
  for (const [served, installed] of Object.entries(pairs)) {
    const [a, b] = await Promise.all([readFile(new URL(`../public/ocr/${served}`, import.meta.url)), readFile(new URL(`../node_modules/${installed}`, import.meta.url))])
    assert.ok(a.equals(b), `${served} is out of date: run node scripts/copy-ocr-assets.mjs`)
  }
})
