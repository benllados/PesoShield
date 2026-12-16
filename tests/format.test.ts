import assert from 'node:assert/strict'
import { test } from 'node:test'

import { currentMonthKey, daysLeftInMonth, shiftMonth, todayISO } from '../src/lib/format.ts'

test('dates follow Buenos Aires, not UTC', () => {
  // 02:00 UTC on 1 January is still 31 December in Buenos Aires.
  const now = new Date('2027-01-01T02:00:00Z')
  assert.equal(todayISO(now), '2026-12-31')
  assert.equal(currentMonthKey(now), '2026-12')
  assert.equal(daysLeftInMonth('2026-12', now), 0)
})

test('months shift across years', () => {
  assert.equal(shiftMonth('2027-01', -1), '2026-12')
  assert.equal(daysLeftInMonth('2028-02', new Date('2028-02-10T15:00:00Z')), 19)
})
