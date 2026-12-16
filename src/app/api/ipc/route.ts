import saved from '@/data/ipc.json'

export const revalidate = 21600

/** INDEC's national consumer price index by month, December 2016 = 100. */
export async function GET() {
  try {
    const response = await fetch(
      'https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=1000&format=json',
      { signal: AbortSignal.timeout(10_000) },
    )
    const live: [string, number | null][] = response.ok ? (await response.json()).data : []
    const series = live.filter(([, value]) => value !== null && value > 0).map(([day, value]) => [day.slice(0, 7), value])
    if (series.length >= saved.length) return Response.json(series)
  } catch {
    // Months only get added, so the saved copy is correct, just possibly behind.
  }
  return Response.json(saved)
}
