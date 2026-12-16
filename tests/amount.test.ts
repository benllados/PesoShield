import assert from 'node:assert/strict'
import { test } from 'node:test'

import { readAmount } from '../src/lib/amount.ts'

/** Types one character at a time, regrouping after each one as the field does. */
function typed(keys: string, decimal: ',' | '.') {
  const locale = decimal === ',' ? 'es-AR' : 'en-US'
  let shown = ''
  let value = 0
  for (const key of keys) {
    const reading = readAmount(shown + key, decimal, 'type')
    value = reading.value
    const whole = new Intl.NumberFormat(locale).format(Math.trunc(value))
    shown = reading.cents === null ? whole : `${whole}${decimal}${reading.cents}`
  }
  return value
}

test('cents can be typed with either mark in either language', () => {
  for (const decimal of [',', '.'] as const) {
    assert.equal(typed('1500.50', decimal), 1500.5)
    assert.equal(typed('1500,50', decimal), 1500.5)
    assert.equal(typed('1500.505', decimal), 1500.5)
  }
})

test('thousands can be typed with either mark in either language', () => {
  for (const decimal of [',', '.'] as const) {
    assert.equal(typed('1500', decimal), 1500)
    assert.equal(typed('1.500', decimal), 1500)
    assert.equal(typed('1,500', decimal), 1500)
    assert.equal(typed('1234567', decimal), 1234567)
  }
})

test('pasted amounts', () => {
  for (const decimal of [',', '.'] as const) {
    assert.equal(readAmount('US$ 1,500.50', decimal, 'paste').value, 1500.5)
    assert.equal(readAmount('1.500,50', decimal, 'paste').value, 1500.5)
    assert.equal(readAmount('1500.5', decimal, 'paste').value, 1500.5)
    assert.equal(readAmount('1,500', decimal, 'paste').value, 1500)
    assert.equal(readAmount('1.500.000', decimal, 'paste').value, 1500000)
  }
})

test('deleting a digit never turns thousands into cents', () => {
  assert.equal(readAmount('1.50', ',', 'delete').value, 150)
  assert.equal(readAmount('1,50', '.', 'delete').value, 150)
  assert.equal(readAmount('1.500,5', ',', 'delete').value, 1500.5)
  assert.equal(readAmount('', ',', 'delete').value, 0)
})
