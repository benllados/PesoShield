import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { ResearchRequest } from '../src/lib/pulso/contract.ts'
import { cacheKeyParts, cleanQuestion, normalizeQuestion, questionProblem } from '../src/lib/pulso/question.ts'

test('a question is reduced to one clean line', () => {
  assert.equal(cleanQuestion('  ¿Qué   cambió\n\ten  Brasil?\u0000 '), '¿Qué cambió en Brasil?')
  assert.equal(cleanQuestion('pa​gos‮ en ⁦México'), 'pagos en México')
  assert.equal(cleanQuestion('ﬁntech ＡＢＣ'), 'fintech ABC')
  assert.equal(cleanQuestion(undefined), '')
})

test('a question must have a length and some words', () => {
  assert.equal(questionProblem('¿Pix?'), 'invalid')
  assert.equal(questionProblem('¿? ... 123 !!! ---'), 'invalid')
  assert.equal(questionProblem('a'.repeat(301)), 'invalid')
  assert.equal(questionProblem('¿Qué es Pix Automático?'), null)
})

test('personal data is refused', () => {
  for (const text of [
    '¿Es confiable ana.perez+x@gmail.com para pagar?',
    'De quién es el CBU 2850590940090418135201',
    'De quién es la cuenta 28505909 40090418135201',
    'Información sobre 20-12345678-6 en el BCRA',
    'Información sobre 27-12.345.678-0 en el BCRA',
    'Información sobre 20123456786 en el BCRA',
    'Deudas del CUIT 20123456789 en el BCRA',
    'Me cobraron en la tarjeta 4509 9535 6623 3704',
    'Me cobraron en la tarjeta 4509-9535-6623-3704',
    'Me cobraron en la tarjeta 4509953566233704',
    'Me cobraron en la tarjeta 3717 449635 98431',
    'Deudas del DNI 12.345.678 en bancos',
    'Deudas del documento nº 12345678 en bancos',
    'Quién me llama del +54 9 11 5555-4444',
    'Quién me llama del +5491155554444',
    'Quién me llama del (011) 4555-4444',
    'Quién me llama del 11 5555-4444 siempre',
    'Quién me llama del 2317 42-1234 siempre',
    'Quién me llama del 1155554444 siempre',
    'Mi whatsapp es 5555-4444, escribime',
    'Dívidas do CPF 123.456.789-09 no banco',
    'Deudas del RUT 12.345.678-5 en Chile',
    'Créditos de GARC800101HDFRRL09 en México',
  ]) assert.equal(questionProblem(text), 'personal', text)
})

test('figures, dates and the names of rules are not personal data', () => {
  for (const text of [
    '¿Qué exige la Resolución 4.308/2024 a las billeteras?',
    '¿Qué dice el PL 4308/2024 sobre stablecoins?',
    '¿Qué cambió con la Comunicación A 8518 del BCRA?',
    '¿Qué cambió con las Comunicaciones A 8518, 8519 y 8520?',
    '¿Qué pasó el 2026-12-16 con las tasas?',
    '¿Qué pasó entre el 2026-12-16 y el 2027-01-31 con las tasas?',
    '¿Qué pasó el 16/12/2026 o el 16-12-2026 con las tasas?',
    '¿Cómo afecta el tope de US$ 10.000 a los freelancers?',
    '¿Quién levantó US$ 1.500.000.000 en 2025 y 2026?',
    '¿Quién levantó US$ 1 000 000 000 000 en la región?',
    '¿Quién levantó $ 30000000000 en la región este año?',
    '¿Creció +120% el uso de Pix entre 2024 y 2026?',
    '¿Cuánto creció Nubank en 2023 2024 2025 2026?',
    '¿Cuánto creció Nubank entre 2024-2025 y 2025-2026?',
    '¿Qué dice la Ley 27.430 o la Ley 25 326 de 2000?',
    '¿Qué exige la Resolución General 1172/2026 de la CNV?',
    '¿Qué bancos aceptan documento digital desde 2026?',
  ]) assert.equal(questionProblem(text), null, text)
})

test('the same question in other words of punctuation shares a cache key, and nothing else does', () => {
  const ask = (change: Partial<ResearchRequest> = {}): ResearchRequest =>
    ({ question: '¿Qué cambió en México?', lang: 'es', depth: 'standard', country: null, ...change })
  const key = (request: ResearchRequest, mode = 'live', version = '1') => cacheKeyParts(request, mode, version)
  assert.equal(normalizeQuestion('¿Qué cambió en  MÉXICO?'), 'que cambio en mexico')
  assert.equal(key(ask()), key(ask({ question: 'que cambio en mexico' })))
  const others = [
    key(ask({ question: '¿Qué cambió en Chile?' })), key(ask({ lang: 'en' })), key(ask({ depth: 'deep' })),
    key(ask({ country: 'mx' })), key(ask(), 'fixture'), key(ask(), 'live', '2'),
  ]
  assert.equal(new Set([key(ask()), ...others]).size, 7)
})

test('a period next to a label is not a number, and more countries’ ids are caught', () => {
  for (const text of [
    'How did mobile payments 2024-2025 grow in Brazil?', '¿Cómo creció la telefonía móvil 2023-2025 en Chile?',
    '¿Qué cambió entre CBU y CVU en 2024-2025?', 'Documento del BCRA 2024-2026 sobre billeteras', 'Argentina call money rate 2024-2025 trend',
    '¿Qué dice la Resolución 4308/2024 sobre PSAV?', 'Pix moved R$ 26.455.000.000 in 2024', '¿Qué establece la NCG 514-2024 de la CMF?',
  ]) assert.equal(questionProblem(text), null, text)
  for (const text of [
    '¿Qué deudas tiene el RUT 12345678-5 en Chile?', '¿Está registrado GODE561231GR8 en la CNBV?', 'Llamame al tel 4555.4444 por la cuenta',
  ]) assert.equal(questionProblem(text), 'personal', text)
})
