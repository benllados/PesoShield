import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Brief, SourceTier } from '../src/lib/pulso/contract.ts'
import { rankBriefs } from '../src/lib/pulso/rank.ts'

const TODAY = '2026-12-17'
const brief = (id: string, date: string | null, en: string, tiers: SourceTier[], change: Partial<Brief> = {}): Brief => ({
  id, date, kind: 'news', category: 'fintech', country: null, company: null, event: null,
  headline: { es: en, en }, summary: { es: '', en: '' }, status: null, institution: null, impact: null,
  sources: tiers.map((tier, at) => ({ url: `https://example.com/${id}/${at}`, title: id, domain: 'example.com', published: date, tier })),
  mode: 'live', foundAt: `${TODAY}T00:00:00.000Z`, ...change,
})
const order = (briefs: Brief[]) => rankBriefs(briefs, TODAY).map(({ id }) => id)

// Real items from the middle of December, newest first as the page used to show them.
const REAL = [
  brief('jeeves', '2026-12-16', 'Jeeves expands stablecoin commercial cards to 10 Latin American countries', ['press']),
  brief('avianca', '2026-12-16', 'Global66 partners with Avianca Lifemiles for debit card rewards program in Colombia', ['press', 'press'], { kind: 'company', category: 'payments', event: 'partnership', company: 'global66' }),
  brief('chargebee', '2026-12-16', 'Chargebee and dLocal partner on subscription payments', ['press'], { kind: 'company', category: 'payments', event: 'partnership', company: 'dlocal' }),
  brief('bcb-licences', '2026-12-15', 'New BCB resolutions introduce license expiration for payment institutions', ['other', 'other', 'other'], { kind: 'regulation', category: 'regulation', status: 'approved', country: 'br' }),
  brief('bcb-629', '2026-12-15', 'BCB Resolution 629 regulates virtual asset reporting and proof of reserves', ['other', 'press', 'other'], { kind: 'regulation', category: 'regulation', status: 'approved', country: 'br' }),
  brief('chile-rates', '2026-12-15', 'Chilean central bank surprises with interest rate hike to 4.75%', ['other', 'other'], { category: 'banking', country: 'cl' }),
  brief('karta', '2026-12-11', 'Miami fintech Karta raises $50 million Series B led by Norwest', ['other'], { category: 'funding' }),
  brief('mp-bank', '2026-12-01', 'Mercado Pago obtains banking license from the Central Bank of Argentina', ['press', 'press', 'company', 'press'], { country: 'ar', company: 'mercado-pago' }),
  brief('nubank-bank', '2026-11-16', 'Nubank gains banking licence in Brazil through bank acquisition', ['press', 'press'], { category: 'banking', country: 'br', company: 'nubank' }),
]

test('a bank licence leads the page, and a card partnership doesn’t', () => {
  assert.deepEqual(order(REAL).slice(0, 4), ['mp-bank', 'bcb-629', 'chile-rates', 'karta'])
  assert.ok(order(REAL).indexOf('jeeves') > 3)
})

test('news fades: the same story weighs less each day, and a month-old one gives way', () => {
  const fresh = brief('fresh', '2026-12-16', 'A wallet adds a button', ['press'])
  const older = brief('older', '2026-12-06', 'A wallet adds a button', ['press'])
  assert.deepEqual(order([older, fresh]), ['fresh', 'older'])
  assert.ok(order(REAL).indexOf('nubank-bank') > order(REAL).indexOf('mp-bank') + 3)
  assert.deepEqual(order([brief('undated', null, 'A wallet adds a button', ['press']), older]), ['older', 'undated'])
})

test('who says it and how many say it break the tie', () => {
  const at = '2026-12-10'
  const list = [brief('press', at, 'x', ['press']), brief('two', at, 'x', ['press', 'press']), brief('official', at, 'x', ['official']), brief('followed', at, 'x', ['official'], { company: 'wise' })]
  assert.deepEqual(order(list), ['followed', 'official', 'two', 'press'])
})

test('waiting for a licence isn’t getting one', () => {
  const at = '2026-12-10'
  assert.deepEqual(order([brief('awaits', at, 'Wallet awaits regulatory approval for a licence', ['press']), brief('gets', at, 'Wallet receives a banking licence', ['press'])]), ['gets', 'awaits'])
})

test('one firm or one country’s rules don’t fill the top', () => {
  const rules = REAL.filter(({ id }) => id.startsWith('bcb'))
  assert.notDeepEqual(order(REAL).slice(1, 3).sort(), rules.map(({ id }) => id).sort())
})

test('every item stays, the list passed in is untouched, and the order it came in doesn’t matter', () => {
  const before = REAL.map(({ id }) => id)
  const ranked = order(REAL)
  assert.deepEqual([...ranked].sort(), [...before].sort())
  assert.deepEqual(REAL.map(({ id }) => id), before)
  assert.deepEqual(order([...REAL].reverse()), ranked)
  assert.deepEqual(rankBriefs([], TODAY), [])
})
