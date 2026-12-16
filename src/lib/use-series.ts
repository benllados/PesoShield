'use client'

import { useEffect, useState } from 'react'

import type { Series } from './series'

const loading = new Map<string, Promise<Series>>()

function get(name: 'mep' | 'ipc'): Promise<Series> {
  let series = loading.get(name)
  if (!series) {
    series = fetch(`/api/${name}`).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json()
    })
    series.catch(() => loading.delete(name))
    loading.set(name, series)
  }
  return series
}

/** Undefined while loading, null when it could not be loaded. Loads only once it is wanted. */
export function useSeries(name: 'mep' | 'ipc', wanted = true): Series | null | undefined {
  const [series, setSeries] = useState<Series | null>()
  useEffect(() => {
    if (!wanted) return
    let current = true
    get(name).then(
      (data) => current && setSeries(data),
      () => current && setSeries(null),
    )
    return () => {
      current = false
    }
  }, [name, wanted])
  return series
}
