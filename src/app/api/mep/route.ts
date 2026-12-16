import saved from '@/data/mep-history.json'
import type { Series } from '@/lib/series'

export const revalidate = 21600

/** Every daily MEP selling price since 2018. */
export async function GET() {
  let days: { fecha: string; venta: number }[] = saved
  try {
    const response = await fetch('https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa', {
      signal: AbortSignal.timeout(10_000),
    })
    const live = response.ok ? await response.json() : null
    if (Array.isArray(live) && live.length >= saved.length) days = live
  } catch {
    // The saved copy is complete up to the day it was made.
  }
  const series: Series = days.filter((day) => day.venta > 0).map((day) => [day.fecha, day.venta])
  return Response.json(series)
}
