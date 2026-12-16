import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { PensionFields } from '../src/lib/pension/contract.ts'
import { measureTilt, straighten, toRows, type Page, type Word } from '../src/lib/pension/layout.ts'
import { parsePension } from '../src/lib/pension/parse.ts'
import { findDates, findMonths, readMoney } from '../src/lib/pension/values.ts'

/** Typewritten text to positioned words: each letter is 6 wide, each line 14 apart. */
function page(text: string, confidence = 100): Page {
  const words: Word[] = text.split('\n').flatMap((line, row) =>
    [...line.matchAll(/\S+/g)].map((m) => ({ text: m[0], x0: m.index * 6, x1: (m.index + m[0].length) * 6, y0: row * 14, y1: row * 14 + 10, confidence })),
  )
  return { words, recognised: confidence < 100 }
}

type Expected = Partial<Record<keyof PensionFields, string>>

/** Writes every field as "value confidence", which keeps the expectations readable. */
function read(...pages: Page[]) {
  const reading = parsePension(pages)
  if (!reading) return null
  const shown = Object.fromEntries(Object.entries(reading.fields).map(([key, f]) => [key, f.value === null ? f.confidence : `${f.value} ${f.confidence}`]))
  return { ...shown, addsUp: reading.addsUp } as Record<keyof PensionFields, string> & { addsUp: boolean | null }
}

function expect(actual: ReturnType<typeof read>, expected: Expected & { addsUp?: boolean | null }) {
  assert.ok(actual, 'no reading')
  for (const [key, value] of Object.entries(expected)) assert.equal(actual[key as keyof PensionFields], value, key)
}

const ANSES = `
ANSES                                        Recibo de haberes
Beneficiario: PERSONA INVENTADA              CUIL 00-99999999-0
Beneficio N° 15-0-0000000-0                  Documento 99.999.999
Período: 11/2026                             Cobro a partir del 10/11/2026
Código   Concepto                         Haberes     Descuentos
001      Haber mensual                 598.214,60
017      Reparación histórica          160.785,40
301      Obra social Ley 19.032                        49.750,15
370      Crédito cuota 08/24                           31.769,50
         Total haberes                 759.000,00
         Total descuentos                              81.519,65
         Neto a cobrar               $ 677.480,35
Próximo cobro: a partir del 10/12/2026
`

test('a complete ANSES receipt is read in full', () => {
  expect(read(page(ANSES)), {
    period: '2026-11 sure',
    paymentDate: '2026-11-10 sure',
    currency: 'ARS sure',
    gross: '759000 sure',
    deductions: '81519.65 sure',
    net: '677480.35 sure',
    aguinaldo: 'missing',
    bonus: 'missing',
    addsUp: true,
  })
})

test('labels and layouts vary', () => {
  // Totals without labels of their own, under the column headings.
  expect(
    read(page(`
IPS PROVINCIA DE BUENOS AIRES
Mes liquidado: NOV/26     Fecha de pago: 30/11/2026
CONCEPTO                  ASIGNACIONES     RETENCIONES
JUBILACION                  500.000,00
IOMA                                         24.000,00
TOTALES                     500.000,00       24.000,00
LIQUIDO A PERCIBIR        $ 476.000,00
`)),
    { period: '2026-11 sure', gross: '500000 sure', deductions: '24000 sure', net: '476000 sure' },
  )
  // Labels in one row, amounts in the next.
  expect(
    read(page(`
Haber jubilatorio del mes de noviembre de 2026
Total bruto        Total deducciones       Importe neto
$ 500.000,00       $ 24.000,00             $ 476.000,00
Banco de Ejemplo   CBU 0000000000000000000000
`)),
    { gross: '500000 sure', deductions: '24000 sure', net: '476000 sure', currency: 'ARS sure', period: '2026-11 sure' },
  )
  // "Haber bruto" as the first concept, not as the total. Headings with the next payment beside them.
  expect(
    read(page(`
ANSES Recibo de haberes
Período       Fecha de pago   Próximo pago
12/2026       10/12/2026      10/01/2027
Concepto              Haberes      Descuentos
Haber bruto          500.000,00
Aguinaldo            250.000,00
Obra social                         30.000,00
Total haberes        750.000,00
Total descuentos                    30.000,00
Neto                 720.000,00
`)),
    { gross: '750000 sure', net: '720000 sure', aguinaldo: '250000 sure', period: '2026-12 sure', paymentDate: '2026-12-10 sure' },
  )
  // All on one line.
  expect(read(page('ANSES\nTotal haberes $ 500.000,00 Total descuentos $ 24.000,00 Neto a cobrar $ 476.000,00')), { gross: '500000 sure', deductions: '24000 sure', net: '476000 sure' })
})

test('aguinaldo and bonus are separate, and their deductions are not mistaken for them', () => {
  const june = (aguinaldo: string) => `
ANSES Recibo de haberes
Mensual: 06/2026          Fecha de pago: 09/06/2026
Concepto                          Haberes     Descuentos
Haber mensual                  398.750,40
${aguinaldo}
Bono extraordinario             70.000,00
Obra social s/ aguinaldo                        5.981,26
Obra social                                    11.962,51
Total haberes                  668.125,60
Total descuentos                               17.943,77
Neto a cobrar                $ 650.181,83`
  for (const label of ['Sueldo anual complementario   199.375,20', 'SAC                           199.375,20', 'S.A.C.                        199.375,20', 'Aguinaldo 1ra cuota           199.375,20']) {
    expect(read(page(june(label))), { aguinaldo: '199375.2 sure', bonus: '70000 sure', gross: '668125.6 sure', period: '2026-06 sure' })
  }
  // The rows no longer add up to the total, so one of them is wrong.
  expect(read(page(june('SAC                           199.375,00'), 95)), { aguinaldo: '199375 check', gross: '668125.6 sure' })
  for (const bonus of ['Refuerzo previsional', 'Ayuda económica', 'Suma extraordinaria']) {
    expect(read(page(june('SAC                           199.375,20').replace('Bono extraordinario ', bonus.padEnd(20)))), { bonus: '70000 sure' })
  }
})

test('a missing figure is worked out and marked', () => {
  const without = (line: string) => page(ANSES.split('\n').filter((l) => !l.includes(line)).join('\n'))
  expect(read(without('Neto a cobrar')), { net: '677480.35 check', gross: '759000 sure', deductions: '81519.65 sure' })
  expect(read(without('Total haberes')), { gross: '759000 check', net: '677480.35 sure' })
  expect(read(without('Total descuentos')), { deductions: '81519.65 check' })
  // Only the net is printed, with nothing to compare it to.
  expect(read(page('ANSES haberes\nNeto a cobrar $ 677.480,35')), { net: '677480.35 check', gross: 'missing', deductions: 'missing', addsUp: null })
})

test('figures in conflict are all marked', () => {
  expect(read(page(ANSES.replace('677.480,35', '667.480,35'))), { gross: '759000 check', deductions: '81519.65 check', net: '667480.35 check', addsUp: false })
  // Rounding in the printed totals is not a conflict.
  expect(read(page(ANSES.replace('677.480,35', '677.480,00'))), { net: '677480 sure', addsUp: true })
  // In a picture, it is more likely a misread digit.
  expect(read(page(ANSES.replace('677.480,35', '677.480,85'), 95)), { net: '677480.85 check', addsUp: true })
})

test('two statements in one file are never mixed silently', () => {
  const december = ANSES.replace('598.214,60', '608.214,60').replace('759.000,00', '769.000,00').replace('677.480,35', '687.480,35').replace('11/2026', '12/2026').replace('10/11/2026', '10/12/2026')
  expect(read(page(ANSES), page(december)), { period: '2026-11 check', gross: '759000 check', net: '677480.35 check' })
  // An original and its copy are the same statement.
  expect(read(page(ANSES), page(ANSES)), { period: '2026-11 sure', gross: '759000 sure', net: '677480.35 sure' })
})

test('the next payment is never taken for this one', () => {
  const body = 'ANSES haberes\nTotal haberes 500.000,00\nTotal descuentos 24.000,00\nNeto a cobrar 476.000,00\n\n\n\n'
  for (const next of ['Próximo cobro: 10/12/2026', 'Próximo cobro\n10/12/2026', 'Próxima fecha de pago: 10/12/2026', 'Próximo pago a partir del 10/12/2026', 'Próximo cobro:          a partir del 10/12/2026', 'PROXIMO COBRO\nFecha de pago: 10/12/2026', 'Fecha de pago próximo mes: 10/12/2026', 'Fecha de vencimiento 10/12/2026', 'Fecha de emisión: 02/11/2026', 'Vigencia a partir del 01/12/2026']) {
    expect(read(page(body + next)), { paymentDate: 'missing' })
  }
  // Labelled as a payment, but far outside the month it is for.
  expect(read(page(`${body}Período: 11/2026\n\n\n\nFecha de pago: 20/12/2026`)), { paymentDate: '2026-12-20 check', period: '2026-11 check' })
})

test('identity and account numbers are not money or dates', () => {
  const ids = 'ANSES haberes\nBeneficio N° 15-0-1234567-0   CUIL 20-11111111-2\nDocumento 11.222.333\nCBU 0110000011122233344455\nCuenta 4012-123456/7 Neto\n'
  assert.equal(read(page(ids)), null)
  for (const id of ['20-11111111-2', '15-0-1234567-0', '0110000011122233344455', '4012-123456/7', '19.032-5']) {
    assert.equal(readMoney(id), null, id)
    assert.deepEqual([...findDates(id), ...findMonths(id)], [], id)
  }
})

test('currency is only sure when stated', () => {
  const totals = (mark: string) => `Total haberes ${mark}500,00\nTotal descuentos ${mark}24,00\nNeto a cobrar ${mark}476,00`
  expect(read(page(`Pensión\n${totals('US$ ')}`)), { currency: 'USD sure' })
  expect(read(page(`Pensión\n${totals('USD ')}`)), { currency: 'USD sure' })
  expect(read(page(`Pensión\n${totals('€ ')}`)), { currency: 'EUR sure' })
  expect(read(page(`Pensión\nMoneda: EUR\n${totals('')}`)), { currency: 'EUR sure' })
  expect(read(page(`ANSES haberes\n${totals('$ ')}`)), { currency: 'ARS sure' })
  expect(read(page(`Pensión\n${totals('$ ')}`)), { currency: 'ARS check' })
  expect(read(page(`ANSES haberes\n${totals('')}`)), { currency: 'ARS check' })
  // Converted for reference only.
  expect(read(page(`Pensión\n${totals('US$ ')}\nEquivalente en pesos: neto $ 690.200,00`)), { currency: 'USD sure', net: '476 sure' })
})

test('money is read as printed in Argentina', () => {
  const values: [string, number, boolean][] = [
    ['682.480,35', 682480.35, true],
    ['682480,35', 682480.35, true],
    ['$ 682.480,35', 682480.35, true],
    ['$682.480,35', 682480.35, true],
    ['-$ 682.480,35', 682480.35, true],
    ['682.480,35-', 682480.35, true],
    ['(682.480,35)', 682480.35, true],
    ['US$ 1.284,00', 1284, true],
    ['934,18 €', 934.18, true],
    ['1,284.50', 1284.5, true],
    // Repaired, so never "sure".
    ['682.480.35', 682480.35, false],
    ['682.48035', 682480.35, false],
    ['682.48O,35', 682480.35, false],
    ['682.480,l5', 682480.15, false],
  ]
  for (const [text, value, clean] of values) {
    const money = readMoney(text)
    assert.equal(money?.value, value, text)
    assert.equal(money?.clean, clean, text)
  }
  for (const text of ['5682.480,35', '682.48,35', '028,03', '68248035', '10/11/2026', '11.2026', 'Ley', '', '3,5']) assert.equal(readMoney(text), null, text)
})

test('months and days are read in the ways statements print them', () => {
  const months = (text: string) => findMonths(text).map((f) => f.value)
  for (const text of ['11/2026', '11-2026', 'noviembre 2026', 'noviembre de 2026', 'nov/26', 'nov-26', 'nov. 2026', '11/26', '2026-11', '01/11/2026 al 30/11/2026']) assert.deepEqual(months(text), ['2026-11'], text)
  for (const text of ['13/2026', '10/11', '10/11/2026', '1 2/2026', '111/2026']) assert.deepEqual(months(text), [], text)

  const days = (text: string) => findDates(text).map((f) => f.value)
  for (const text of ['10/11/2026', '10-11-2026', '10.11.2026', '10/11/26', '10 de noviembre de 2026', '10 nov 2026', '2026-11-10']) assert.deepEqual(days(text), ['2026-11-10'], text)
  for (const text of ['31/02/2026', '10/13/2026', '1 0/11/2026', '10/11/20265']) assert.deepEqual(days(text), [], text)
})

test('a doubtful picture never gives a sure value', () => {
  const fields = ['period', 'paymentDate', 'gross', 'deductions', 'net'] as const
  const faint = read(page(ANSES, 50))
  for (const field of fields) assert.match(faint![field], /check|missing/, field)

  // The start of every amount was lost, and what is left still adds up.
  const cut = page('ANSES haberes\nTotal haberes 577,87\nTotal descuentos 549,84\nNeto a cobrar 28,03', 95)
  assert.equal(read(cut)?.net ?? 'missing', 'missing')

  // "475 .877,35": half a number is worse than none.
  const split = page(ANSES, 95)
  const total = split.words.find((w) => w.text === '759.000,00')!
  split.words.push({ ...total, text: '1', x0: total.x0 - 8, x1: total.x0 - 2 })
  assert.equal(read(split)!.gross, '759000 check')
})

test('one figure misread in a picture cannot stay sure', () => {
  for (const [right, wrong] of [['759.000,00', '769.000,00'], ['81.519,65', '31.519,65'], ['677.480,35', '577.480,35']]) {
    const reading = read(page(ANSES.replace(right, wrong), 96))!
    for (const field of ['gross', 'deductions', 'net'] as const) assert.match(reading[field], /check/, `${wrong} ${field}`)
  }
})

test('a second look fills the gaps and exposes disagreement', () => {
  const look = (text: string) => [page(text, 95)]
  const values = (...looks: Page[][]) => parsePension(...looks)!.fields
  const noGross = ANSES.split('\n').filter((l) => !l.includes('Total haberes')).join('\n')
  const noNet = ANSES.split('\n').filter((l) => !l.includes('Neto a cobrar')).join('\n')
  assert.deepEqual(values(look(noGross), look(noNet)).gross, { value: 759000, confidence: 'sure' })
  assert.deepEqual(values(look(noGross), look(noNet)).net, { value: 677480.35, confidence: 'sure' })
  assert.equal(values(look(ANSES), look(ANSES.replace('10/11/2026', '16/11/2026'))).paymentDate.confidence, 'check')
})

test('papers that are not pension statements give nothing', () => {
  assert.equal(read(page('SUPERMERCADO\nTIQUE FACTURA B\nSUBTOTAL 16.735,70\nDto. jubilados -1.673,57\nTOTAL $ 15.062,13\nIVA 2.614,09')), null)
  assert.equal(read(page('Factura A\nImporte neto gravado $ 100.000,00\nIVA 21% $ 21.000,00\nTotal $ 121.000,00')), null)
  assert.equal(read(page('La jubilación en la Argentina\nUn texto sin importes')), null)
  assert.equal(read(), null)
})

test('a tilted photo is levelled before its rows are read', () => {
  const flat = page(ANSES, 95)
  const lean = (x: number, y: number) => y + (0.06 - 0.0002 * y) * (x - 180)
  const tilted = flat.words.map((w) => {
    const shift = lean((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2) - (w.y0 + w.y1) / 2
    return { ...w, y0: w.y0 + shift, y1: w.y1 + shift }
  })
  const lines = [28, 56, 84, 112, 154, 168].map((y) => ({ x0: 0, x1: 360, y0: lean(0, y), y1: lean(360, y) }))
  assert.equal(toRows([{ words: straighten(tilted, measureTilt(tilted, lines)), recognised: true }]).length, toRows([flat]).length)
  expect(read({ words: straighten(tilted, measureTilt(tilted, lines)), recognised: true }), { gross: '759000 sure', net: '677480.35 sure', period: '2026-11 sure' })
})
