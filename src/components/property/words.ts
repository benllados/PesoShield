import type { Format, Translate } from '@/lib/locale'
import type { Property, PropertyArea, PropertyKind } from '@/lib/property/contract'

export const areaNames = (t: Translate): Record<PropertyArea, string> => ({
  caba: t('Ciudad de Buenos Aires', 'Buenos Aires city'),
  gba: t('Gran Buenos Aires', 'Greater Buenos Aires'),
  pba: t('Provincia de Buenos Aires', 'Buenos Aires province'),
  other: t('Otro lugar', 'Somewhere else'),
})

export const kindNames = (t: Translate): Record<PropertyKind, string> => ({
  flat: t('Departamento', 'Flat'),
  house: t('Casa', 'House'),
  land: t('Terreno', 'Land'),
  other: t('Otro', 'Other'),
})

/** "Departamento usado de 2 ambientes" */
export function describeKind({ kind, rooms, isNew }: Property, t: Translate): string {
  if (kind === 'other') return t('Otro tipo de propiedad', 'Another kind of property')
  if (kind !== 'flat') return kindNames(t)[kind]
  const size = rooms === null ? '' : rooms === 1 ? t(' de 1 ambiente', ', 1 room') : t(` de ${rooms} ambientes`, `, ${rooms} rooms`)
  return `${isNew ? t('Departamento a estrenar', 'New flat') : t('Departamento usado', 'Used flat')}${size}`
}

/** "9 de Julio, Provincia de Buenos Aires" */
export function describePlace({ area, town }: Property, t: Translate): string {
  if (!town) return areaNames(t)[area]
  return area === 'other' ? town : `${town}, ${areaNames(t)[area]}`
}

/** "2023-Q4" → "octubre-diciembre de 2023" */
export function quarterName(period: string, f: Format, t: Translate): string {
  const [year, quarter] = period.split('-Q')
  const month = (number: number) => f.monthName(`${year}-${String(number).padStart(2, '0')}`)
  const last = Number(quarter) * 3
  return t(`${month(last - 2)}-${month(last)} de ${year}`, `${month(last - 2)}–${month(last)} ${year}`)
}
