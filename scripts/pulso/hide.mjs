/**
 * Takes a wrong item off every page, reports included, and keeps the next update from
 * bringing it back:  npm run pulso:hide -- <id> [--undo]
 * Without an id, lists the latest items with theirs. The pages catch up within 15 minutes.
 */
import { db } from './env.mjs'

const [id, undo] = process.argv.slice(2)
if (!id) {
  const { data, error } = await db.from('pulso_briefs').select('id, date, hidden, data->headline->>es').order('found_at', { ascending: false }).limit(60)
  if (error) throw error
  for (const row of data) console.log(row.id, row.date ?? 'no date   ', row.hidden ? 'HIDDEN' : '', row.es)
} else {
  const { data, error } = await db.from('pulso_briefs').update({ hidden: undo !== '--undo' }).eq('id', id).select('id, hidden')
  if (error) throw error
  console.log(data.length ? `${id}: ${data[0].hidden ? 'hidden' : 'shown again'}` : 'No item has that id.')
}
