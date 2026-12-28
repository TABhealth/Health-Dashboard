import { Temporal } from '@js-temporal/polyfill'
import type { Tables } from '../../lib/database.types'

export const metrics = [
  { code: 'weight', label: 'Körpergewicht', unit: 'kg', max: 1000, zero: false, kind: 'measured' },
  {
    code: 'body_fat_percent',
    label: 'Körperfettanteil',
    unit: '%',
    max: 100,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'fat_mass',
    label: 'Körperfettmasse',
    unit: 'kg',
    max: 1000,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'fat_free_mass',
    label: 'Fettfreie Masse',
    unit: 'kg',
    max: 1000,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'muscle_mass',
    label: 'Muskelmasse',
    unit: 'kg',
    max: 1000,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'bone_mass',
    label: 'Knochenmasse',
    unit: 'kg',
    max: 1000,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'water_percent',
    label: 'Körperwasseranteil',
    unit: '%',
    max: 100,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'water_mass',
    label: 'Körperwassermasse',
    unit: 'kg',
    max: 1000,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'visceral_fat_index',
    label: 'Viszeralfettindex',
    unit: 'Index',
    max: 1000,
    zero: true,
    kind: 'estimated',
  },
  {
    code: 'scale_heart_rate',
    label: 'Herzfrequenz bei der Waagenmessung',
    unit: 'bpm',
    max: 400,
    zero: false,
    kind: 'measured',
  },
  {
    code: 'basal_metabolic_rate',
    label: 'Geschätzter Grundumsatz',
    unit: 'kcal/Tag',
    max: 20000,
    zero: false,
    kind: 'estimated',
  },
] as const
export type MetricCode = (typeof metrics)[number]['code']
export type MetricValue = {
  metric_code: MetricCode
  value: number
  value_kind: 'measured' | 'estimated'
}
export type Measurement = Tables<'body_measurement_versions'> & {
  body_measurement_values: Tables<'body_measurement_values'>[]
}
export type BodySettings = Tables<'body_setting_versions'>
export type BodySnapshot = {
  adjustments?: import('../adjustments/model').Point[]
  versions: Measurement[]
  current: Measurement[]
  settings: BodySettings[]
}

export function decimal(input: string): number | null {
  if (!input.trim()) return null
  if (!/^\d+(?:[.,]\d{1,4})?$/.test(input.trim()))
    throw Error('Bitte eine Zahl mit höchstens vier Nachkommastellen eingeben, zum Beispiel 80,5.')
  const value = Number(input.trim().replace(',', '.'))
  if (!Number.isFinite(value)) throw Error('Bitte eine gültige Zahl eingeben.')
  return value
}
export function parseMetrics(
  values: Record<string, string>,
  kinds: Record<string, string>,
): MetricValue[] {
  return metrics.flatMap((metric) => {
    const value = decimal(values[metric.code] ?? '')
    if (value === null) {
      if (metric.code === 'weight') throw Error('Bitte das Körpergewicht eingeben.')
      return []
    }
    if (value > metric.max || value < 0 || (!metric.zero && value === 0))
      throw Error(
        `${metric.label}: Bitte einen Wert ${metric.zero ? 'ab 0' : 'größer als 0'} bis ${metric.max} eingeben.`,
      )
    const kind = kinds[metric.code] ?? metric.kind
    if (kind !== 'measured' && kind !== 'estimated')
      throw Error('Bitte die Herkunft des Werts prüfen.')
    return [{ metric_code: metric.code, value, value_kind: kind }]
  })
}
export function localInstant(local: string, timezone: string): string {
  // Reject DST gaps AND ambiguous clock times instead of silently shifting a measurement.
  return Temporal.PlainDateTime.from(local)
    .toZonedDateTime(timezone, { disambiguation: 'reject' })
    .toInstant()
    .toString()
}
export function localInput(instant: string, timezone: string): string {
  return Temporal.Instant.from(instant)
    .toZonedDateTimeISO(timezone)
    .toPlainDateTime()
    .toString({ smallestUnit: 'minute' })
}
export function currentMeasurements(versions: Measurement[]): Measurement[] {
  const latest = new Map<string, Measurement>()
  for (const version of versions)
    if ((latest.get(version.measurement_id)?.revision ?? 0) < version.revision)
      latest.set(version.measurement_id, version)
  return [...latest.values()]
    .filter((x) => !x.is_deleted)
    .sort(
      (a, b) =>
        b.measured_at.localeCompare(a.measured_at) ||
        a.measurement_id.localeCompare(b.measurement_id),
    )
}
export function bmi(measurement: Measurement | undefined, settings: BodySettings[]): number | null {
  if (!measurement) return null
  const height = [...settings]
    .sort((a, b) => b.revision - a.revision)
    .find((x) => Date.parse(x.height_valid_from) <= Date.parse(measurement.measured_at))?.height_cm
  const weight = measurement.body_measurement_values.find((x) => x.metric_code === 'weight')?.value
  return height && weight ? weight / (height / 100) ** 2 : null
}
export const formatNumber = (value: number) =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(value)
export function measuredDate(measurement: Measurement) {
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: measurement.timezone,
  }).format(new Date(measurement.measured_at))
}
