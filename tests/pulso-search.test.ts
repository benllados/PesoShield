import assert from 'node:assert/strict'
import { test } from 'node:test'

import { firstAnswers, searchLibrary } from '../src/components/pulso/match.ts'
import { paragraphs, splitSentences } from '../src/components/pulso/sentences.ts'
import type { LibraryItem } from '../src/lib/pulso/contract.ts'

const item = (kind: LibraryItem['kind'], es: string, en: string, rest: Partial<LibraryItem> = {}): LibraryItem =>
  ({ kind, title: { es, en }, href: `/pulso/${es || en}`, date: null, country: null, ...rest })

const ITEMS = [
  item('answer', '¿Qué fintech ofrecen cuentas en dólares en Argentina?', ''),
  item('answer', '', 'Which fintechs offer US dollar accounts in Argentina?'),
  item('news', 'Ualá lanza una billetera nueva', 'Ualá launches a new wallet', { date: '2026-12-10', country: 'ar' }),
  item('news', 'Nubank crece en México', 'Nubank grows in Mexico', { date: '2026-12-12', country: 'mx' }),
  item('news', 'Nubank pide licencia', 'Nubank applies for a licence', { date: '2026-11-01', country: 'br' }),
  item('company', 'Ualá', 'Ualá', { date: '2026-12-01' }),
  item('regulation', 'El banco central fija reglas para cuentas de pago', 'The central bank sets rules for payment accounts', { country: 'br' }),
]
const titles = (query: string, lang: 'es' | 'en' = 'es') => searchLibrary(ITEMS, query, lang).map(({ title }) => title[lang])

test('accents, capitals and order make no difference', () => {
  assert.deepEqual(titles('DOLARES cuentas'), ['¿Qué fintech ofrecen cuentas en dólares en Argentina?'])
  assert.deepEqual(titles('cuentas dólares'), titles('DOLARES cuentas'))
})

test('a word still being typed and a plural both match', () => {
  assert.deepEqual(titles('nub'), ['Nubank crece en México', 'Nubank pide licencia'])
  assert.deepEqual(titles('billeteras'), ['Ualá lanza una billetera nueva'])
})

test('the thing itself comes before what mentions it', () => {
  assert.deepEqual(titles('uala'), ['Ualá', 'Ualá lanza una billetera nueva'])
})

test('the country counts though the title leaves it out', () => {
  assert.deepEqual(titles('nubank brasil'), ['Nubank pide licencia'])
})

test('a kind of thing and a country are enough', () => {
  assert.deepEqual(titles('regulación brasil'), ['El banco central fija reglas para cuentas de pago'])
  assert.deepEqual(titles('rules brazil', 'en'), ['The central bank sets rules for payment accounts'])
})

test('short searches need every word and long questions most of them', () => {
  assert.deepEqual(titles('nubank billetera'), [])
  assert.deepEqual(titles('¿Qué cuentas en dólares ofrecen hoy las fintech?'), ['¿Qué fintech ofrecen cuentas en dólares en Argentina?'])
})

test('common words alone find nothing', () => {
  assert.deepEqual(titles('¿qué es el'), [])
  assert.deepEqual(titles('  '), [])
})

test('only answers in the reader’s language are offered', () => {
  assert.deepEqual(firstAnswers(ITEMS, 'en').map(({ title }) => title.en), ['Which fintechs offer US dollar accounts in Argentina?'])
  assert.deepEqual(titles('dollar accounts', 'en'), ['Which fintechs offer US dollar accounts in Argentina?'])
  assert.deepEqual(titles('dollar accounts'), [])
})

test('sentences end at real ends', () => {
  assert.deepEqual(splitSentences('Cuesta US$ 1.000 por mes. ¿Desde cuándo? Desde el 1.º de enero.'), ['Cuesta US$ 1.000 por mes.', '¿Desde cuándo?', 'Desde el 1.º de enero.'])
  assert.deepEqual(splitSentences('Opera en EE.UU. México sigue. Lemon Cash S.A. Argentina sigue igual.'), ['Opera en EE.UU. México sigue.', 'Lemon Cash S.A. Argentina sigue igual.'])
  assert.deepEqual(splitSentences('Opera en EE. UU. Nada más.'), ['Opera en EE. UU. Nada más.'])
  assert.deepEqual(splitSentences('Dice que no. La Ley No. 27 sí.'), ['Dice que no.', 'La Ley No. 27 sí.'])
  assert.deepEqual(splitSentences('Aplica el art. 5 y vale 3.5%. See exa.ai for more. "Quoted." Next'), ['Aplica el art. 5 y vale 3.5%.', 'See exa.ai for more.', '"Quoted."', 'Next'])
  assert.deepEqual(splitSentences('Sin punto final'), ['Sin punto final'])
  assert.deepEqual(splitSentences(''), [])
})

test('paragraphs keep every sentence, with the first one apart when asked', () => {
  const text = 'Uno. Dos. Tres. Cuatro.'
  assert.deepEqual(paragraphs(text), ['Uno. Dos.', 'Tres. Cuatro.'])
  assert.deepEqual(paragraphs(text, true), ['Uno.', 'Dos. Tres.', 'Cuatro.'])
})
