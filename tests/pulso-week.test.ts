import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Brief, Source } from '../src/lib/pulso/contract.ts'
import { briefsOfWeek, composeReport, finishedWeek, isDue, weekSlug } from '../src/lib/pulso/server/week.ts'

test('a week is named by the ISO calendar and always finished', () => {
  assert.deepEqual(finishedWeek('2026-12-21'), { slug: '2026-w51', from: '2026-12-14', to: '2026-12-20' })
  assert.deepEqual(finishedWeek('2026-12-20'), { slug: '2026-w50', from: '2026-12-07', to: '2026-12-13' })
  assert.deepEqual(finishedWeek('2026-12-21', 2).slug, '2026-w50')
  // Years that end or start in the middle of a week.
  assert.equal(weekSlug('2026-12-28'), '2026-w53')
  assert.equal(weekSlug('2027-01-04'), '2027-w01')
  assert.equal(weekSlug('2024-12-30'), '2025-w01')
})

test('updates are due on schedule, half as often when money is short, and sooner after a failure', () => {
  const now = new Date('2026-12-21T10:00:05Z')
  const last = (refreshed_at: string, problem: string | null = null) => ({ topic: 't', refreshed_at, problem })
  assert.ok(isDue(undefined, 7, now, true))
  assert.ok(isDue(last('2026-12-14T10:00:40Z'), 7, now, false), 'a week ago, give or take seconds')
  assert.ok(!isDue(last('2026-12-14T10:00:40Z'), 7, now, true))
  assert.ok(isDue(last('2026-12-07T10:00:40Z'), 7, now, true))
  assert.ok(isDue(last('2026-12-20T10:00:00Z', 'timeout'), 7, now, false))
  assert.ok(!isDue(last('2026-12-21T04:00:00Z', 'timeout'), 7, now, false), 'not twice in a day')
})

const source = (url: string): Source => ({ url, title: 'x', domain: 'example.com', published: null, tier: 'press' })
const brief = (id: string, change: Partial<Brief> = {}): Brief => ({
  id, kind: 'news', category: 'payments', country: null, company: null, event: null, date: '2026-12-15',
  headline: { es: id, en: id }, summary: { es: id, en: id }, status: null, institution: null, impact: null,
  sources: [source(`https://example.com/${id}`)], mode: 'live', foundAt: '', ...change,
})

test('a report holds that week’s briefs, each in one section', () => {
  const week = finishedWeek('2026-12-21')
  const list = briefsOfWeek([
    brief('news'), brief('round', { category: 'funding' }), brief('firm', { kind: 'company', event: 'product' }),
    brief('raise', { kind: 'company', event: 'funding' }), brief('rule', { kind: 'regulation' }),
    brief('sunday', { date: '2026-12-20' }), brief('old', { date: '2026-12-13' }), brief('late', { date: '2026-12-21' }), brief('undated', { date: null }),
  ], week)
  const text = { overview: { es: 'a', en: 'b' }, overviewSources: [source('https://example.com/news'), source('https://example.com/other')], opportunities: [] }
  const report = composeReport(week, list, text, 'live', '2026-12-21T10:05:00Z')
  const ids = (section: Brief[]) => section.map((one) => one.id).sort()
  assert.deepEqual(ids(report.developments), ['news', 'sunday'])
  assert.deepEqual(ids(report.funding), ['raise', 'round'])
  assert.deepEqual(ids(report.companies), ['firm'])
  assert.deepEqual(ids(report.regulation), ['rule'])
  assert.deepEqual(report.counts, { developments: 6, sources: 7 })
  assert.deepEqual([report.slug, report.from, report.to], ['2026-w51', '2026-12-14', '2026-12-20'])
})
