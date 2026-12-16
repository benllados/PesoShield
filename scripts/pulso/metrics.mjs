/**
 * How Pulso is used and what it costs, for one month:
 *   npm run pulso:metrics                 this month, real searches only
 *   npm run pulso:metrics -- 2026-12
 *   npm run pulso:metrics -- --fixture    counts example searches instead
 * Against the hosted database: HOSTED=1 SUPABASE_URL=… SUPABASE_SECRET_KEY=…
 */
import { budgetMonth, readLimits } from '../../src/lib/pulso/limits.ts'
import { all, db, env } from './env.mjs'

const args = process.argv.slice(2)
const mode = args.includes('--fixture') ? 'fixture' : 'live'
const month = args.find((arg) => /^\d{4}-\d{2}$/.test(arg)) ?? budgetMonth()
const from = `${month}-01`
const [year, number] = month.split('-').map(Number)
const to = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10)

const [events, usage, asked] = await Promise.all([
  all(() => db.from('pulso_events').select('visitor, name').gte('day', from).lt('day', to).order('id')),
  all(() => db.from('pulso_usage').select('kind, estimated, actual, state, ok, problem, latency_ms').eq('month', month).order('id')),
  all(() => db.from('pulso_history').select('user_id, asked_at, cached, pulso_research!inner(mode, state)')
    .eq('pulso_research.mode', mode).gte('asked_at', from).lt('asked_at', to).order('asked_at').order('research_id').order('user_id')),
])

const none = 'no data yet'
const share = (part, whole) => (whole ? `${((100 * part) / whole).toFixed(1)}%  (${part} of ${whole})` : none)
const each = (total, count) => (count ? `US$ ${(total / count).toFixed(4)}` : none)
const line = (name, value) => console.log(`${name.padEnd(34)}${value}`)

// A visitor's hash changes every day, so this counts visits per day and not people.
const who = (name) => new Set(events.filter((event) => !name || event.name === name).map((event) => event.visitor)).size
// Example searches are reserved at zero, which is how their rows are told apart.
const rows = usage.filter((row) => (Number(row.estimated) === 0) === (mode === 'fixture'))
const cost = (list) => list.filter((row) => row.state !== 'released').reduce((sum, row) => sum + Number(row.actual ?? row.estimated), 0)
const personal = rows.filter((row) => row.kind === 'standard' || row.kind === 'deep')
const finished = personal.filter((row) => row.state !== 'reserved')
const days = new Map()
for (const { user_id, asked_at } of asked) days.set(user_id, (days.get(user_id) ?? new Set()).add(asked_at.slice(0, 10)))
const answered = asked.filter((entry) => entry.pulso_research.state === 'ready')

console.log(`Alcanza Pulso, ${month} (${mode})\n`)
line('Unique visitors, summed by day', who() || none)
line('Search activation', share(who('search'), who()))
line('Searches completed', share(finished.filter((row) => row.ok).length, finished.length))
line('Answered from saved research', share(answered.filter((entry) => entry.cached).length, answered.length))
line('People who searched on 2+ days', share([...days.values()].filter((set) => set.size > 1).length, days.size))
line('Opened a source after a result', share(who('source'), who('result')))
line('Cost per new search', each(cost(personal), finished.filter((row) => row.ok).length))
line('Cost per answer, saved included', each(cost(personal), answered.length))
line('Cost per active person', each(cost(personal), days.size))
const { monthly } = readLimits({ ...env, ...process.env })
line('Spent, of the monthly limit', `US$ ${cost(rows).toFixed(4)} of US$ ${monthly.toFixed(2)}  (people ${cost(personal).toFixed(4)}, shared ${cost(rows.filter((row) => row.kind === 'shared')).toFixed(4)}, benchmark ${cost(rows.filter((row) => row.kind === 'benchmark')).toFixed(4)})`)
const open = rows.filter((row) => row.state === 'reserved').length
if (open) line('Searches that never reported back', open)
const problems = Object.entries(Object.groupBy(rows.filter((row) => row.problem), (row) => row.problem)).map(([name, list]) => `${name} ${list.length}`)
if (problems.length) line('Problems', problems.join(', '))
