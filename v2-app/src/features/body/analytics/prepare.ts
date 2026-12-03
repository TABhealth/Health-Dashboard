import { Temporal } from '@js-temporal/polyfill'
import {
  bmi,
  currentMeasurements,
  type BodySettings,
  type Measurement,
  type MetricCode,
} from '../model.ts'

export type AnalysisMetric = MetricCode | 'bmi'
export type MeasurementWindow = { start: string; end: string }
export const defaultWindow: MeasurementWindow = { start: '04:00', end: '10:00' }
export type Observation = {
  id: string
  day: string
  x: number
  value: number
  measuredAt: string
  source: string
  kind: 'measured' | 'estimated' | 'calculated'
}
export type Period = { start: string; end: string }
export type PeriodChoice = '7' | '30' | '90' | '180' | '365' | 'all' | 'custom'
export const sourceLabel = (source: string) =>
  ({
    manual: 'Manuell',
    withings: 'Withings',
    apple_health: 'Apple Health',
    file_import: 'Dateiimport',
    other: 'Weitere Quelle',
    aggregate: 'Tagesauswahl',
    trend: 'Berechneter Trend',
    goal: 'Konfiguriertes Ziel',
  })[source] ?? 'Weitere Quelle'
export function dayNumber(day: string): number {
  return Temporal.PlainDate.from('1970-01-01').until(Temporal.PlainDate.from(day), {
    largestUnit: 'day',
  }).days
}
export const addDays = (day: string, n: number) =>
  Temporal.PlainDate.from(day).add({ days: n }).toString()
export const dayInZone = (instant: string, zone: string) =>
  Temporal.Instant.from(instant).toZonedDateTimeISO(zone).toPlainDate().toString()
export function validWindow(window: MeasurementWindow) {
  return (
    /^([01]\d|2[0-3]):[0-5]\d$/.test(window.start) &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(window.end) &&
    window.start < window.end
  )
}
export function representativeMeasurements(
  versions: Measurement[],
  zone: string,
  window = defaultWindow,
): Measurement[] {
  if (!validWindow(window))
    throw Error('Das Messfenster benötigt eine gültige Startzeit vor der Endzeit.')
  const grouped = new Map<string, { m: Measurement; preferred: boolean }>()
  const sorted = currentMeasurements(versions)
    .filter((m) =>
      m.body_measurement_values.some(
        (v) => v.metric_code === 'weight' && Number.isFinite(v.value) && v.value > 0,
      ),
    )
    .sort(
      (a, b) =>
        Date.parse(a.measured_at) - Date.parse(b.measured_at) ||
        a.measurement_id.localeCompare(b.measurement_id),
    )
  for (const m of sorted) {
    const local = Temporal.Instant.from(m.measured_at).toZonedDateTimeISO(zone)
    const day = local.toPlainDate().toString(),
      time = local.toPlainTime().toString({ smallestUnit: 'minute' })
    const preferred = time >= window.start && time < window.end
    const previous = grouped.get(day)
    if (!previous || (!previous.preferred && preferred)) grouped.set(day, { m, preferred })
  }
  return [...grouped.values()].map((x) => x.m)
}
export function observations(
  measurements: Measurement[],
  metric: AnalysisMetric,
  settings: BodySettings[],
  zone: string,
): Observation[] {
  return measurements
    .flatMap((m) => {
      const v = m.body_measurement_values.find((v) => v.metric_code === metric)
      const value = metric === 'bmi' ? bmi(m, settings) : v?.value
      if (value === undefined || value === null || !Number.isFinite(value)) return []
      const local = Temporal.Instant.from(m.measured_at).toZonedDateTimeISO(zone)
      const day = local.toPlainDate().toString()
      return [
        {
          id: m.measurement_id,
          day,
          x: dayNumber(day) + (local.hour * 3600 + local.minute * 60 + local.second) / 86400,
          value,
          measuredAt: m.measured_at,
          source: m.source,
          kind:
            metric === 'bmi'
              ? ('calculated' as const)
              : (v!.value_kind as 'estimated' | 'measured'),
        },
      ]
    })
    .sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt) || a.id.localeCompare(b.id))
}
export function resolvePeriod(
  choice: PeriodChoice,
  today: string,
  first?: string,
  custom?: Period,
): Period {
  let period: Period
  if (choice === 'custom') period = custom ?? { start: today, end: today }
  else
    period = {
      start:
        choice === 'all'
          ? first && first < today
            ? first
            : today
          : addDays(today, 1 - Number(choice)),
      end: today,
    }
  const length = dayNumber(period.end) - dayNumber(period.start)
  if (length < 0 || period.end > today || period.start < '1900-01-01')
    throw Error('Bitte einen gültigen Zeitraum ab 1900 bis heute wählen.')
  return period
}
export const inPeriod = (points: Observation[], period: Period) =>
  points.filter((p) => p.day >= period.start && p.day <= period.end)
export const displayDay = (day: string) =>
  Temporal.PlainDate.from(day).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
