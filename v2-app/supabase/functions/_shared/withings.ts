import { Temporal } from '@js-temporal/polyfill'
import {
  ImportFailure,
  type ImportPage,
  type ImportRecord,
  type ImportedValue,
} from './contracts.ts'

export type WithingsMeasure = { type: number; value: number; unit: number }
export type WithingsGroup = {
  grpid: string | number
  date: number
  created: number
  modified: number
  category: number
  attrib: number
  measures: WithingsMeasure[]
  model?: string
  deviceid?: string
}
export type WithingsResponse = {
  status: number
  body: {
    updatetime: number | string
    timezone: string
    more: 0 | 1
    offset?: number
    measuregrps: WithingsGroup[]
  }
}
const mapping: Record<
  number,
  { code: string; max: number; zero: boolean; kind: ImportedValue['value_kind'] }
> = {
  1: { code: 'weight', max: 1000, zero: false, kind: 'measured' },
  5: { code: 'fat_free_mass', max: 1000, zero: true, kind: 'estimated' },
  6: { code: 'body_fat_percent', max: 100, zero: true, kind: 'estimated' },
  8: { code: 'fat_mass', max: 1000, zero: true, kind: 'estimated' },
  11: { code: 'scale_heart_rate', max: 400, zero: false, kind: 'measured' },
  76: { code: 'muscle_mass', max: 1000, zero: true, kind: 'estimated' },
  77: { code: 'water_mass', max: 1000, zero: true, kind: 'estimated' },
  88: { code: 'bone_mass', max: 1000, zero: true, kind: 'estimated' },
}
const scales = new Set([
  'Body Smart',
  'Body',
  'Body+',
  'Body Cardio',
  'Body Comp',
  'Body Scan',
  'Smart Body Analyzer',
  'Withings WBS01',
  'WS30',
])
export function decode(value: unknown, exponent: unknown): number {
  if (
    !Number.isSafeInteger(value) ||
    !Number.isInteger(exponent) ||
    (exponent as number) < -12 ||
    (exponent as number) > 6
  )
    throw new ImportFailure('invalid')
  // Exact integer arithmetic at the database's four-decimal precision. Never silently round.
  const shift = (exponent as number) + 4
  const integer = BigInt(value as number)
  const divisor = 10n ** BigInt(Math.abs(shift))
  if (shift < 0 && integer % divisor !== 0n) throw new ImportFailure('invalid')
  const scaled = shift >= 0 ? integer * divisor : integer / divisor
  if (scaled > BigInt(Number.MAX_SAFE_INTEGER) || scaled < BigInt(Number.MIN_SAFE_INTEGER))
    throw new ImportFailure('invalid')
  return Number(scaled) / 10000
}
function epoch(x: unknown): x is number {
  return Number.isSafeInteger(x) && (x as number) >= 0 && (x as number) <= 253402300799
}
function identity(x: unknown): string {
  if (typeof x === 'number' && !Number.isSafeInteger(x)) throw new ImportFailure('invalid')
  const id = String(x)
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)
    throw new ImportFailure('invalid')
  return id
}
export function mapWithings(input: unknown, offset = 0, now = Date.now()): ImportPage {
  if (!input || typeof input !== 'object') throw new ImportFailure('invalid')
  const response = input as WithingsResponse
  if (response.status !== 0) throw new ImportFailure('api')
  const body = response.body
  const watermark =
    typeof body?.updatetime === 'string' && /^\d+$/.test(body.updatetime)
      ? Number(body.updatetime)
      : body?.updatetime
  if (
    !body ||
    !epoch(watermark) ||
    watermark * 1000 > now + 300000 ||
    !Array.isArray(body.measuregrps) ||
    body.measuregrps.length > 100 ||
    ![0, 1].includes(body.more)
  )
    throw new ImportFailure('invalid')
  if (typeof body.timezone !== 'string' || !body.timezone) throw new ImportFailure('invalid')
  try {
    Temporal.Now.zonedDateTimeISO(body.timezone)
  } catch {
    throw new ImportFailure('invalid')
  }
  if (
    body.more === 1 &&
    (!Number.isSafeInteger(body.offset) || body.offset! <= offset || body.offset! > 1000000)
  )
    throw new ImportFailure('invalid')
  const ids = new Set<string>()
  const records = body.measuregrps.map((group): ImportRecord => {
    if (
      !group ||
      !epoch(group.date) ||
      !epoch(group.created) ||
      !epoch(group.modified) ||
      group.modified < group.created ||
      group.modified > watermark ||
      group.date * 1000 > now + 300000 ||
      !Number.isInteger(group.attrib) ||
      !Array.isArray(group.measures) ||
      group.measures.length > 100
    )
      throw new ImportFailure('invalid')
    const external_id = identity(group.grpid)
    if (ids.has(external_id)) throw new ImportFailure('invalid')
    ids.add(external_id)
    const issues: string[] = [],
      values: ImportedValue[] = [],
      types = new Set<number>()
    const device = group.model && scales.has(group.model) ? group.model : null
    if (group.category !== 1) issues.push('not_measurement')
    if (![0, 8].includes(group.attrib)) issues.push('ambiguous_source')
    let invalid = false
    for (const measure of group.measures) {
      if (!measure || !Number.isSafeInteger(measure.type) || types.has(measure.type)) {
        invalid = true
        break
      }
      types.add(measure.type)
      const def = mapping[measure.type]
      if (!def) {
        issues.push(
          measure.type === 170 || measure.type === 226 ? 'unconfirmed_metric' : 'unknown_metric',
        )
        continue
      }
      if (measure.type === 11 && !device) {
        issues.push('unknown_device')
        continue
      }
      try {
        const value = decode(measure.value, measure.unit)
        if (value > def.max || value < 0 || (!def.zero && value === 0))
          throw new ImportFailure('invalid')
        values.push({ metric_code: def.code, value, value_kind: def.kind })
      } catch {
        invalid = true
      }
    }
    if (invalid) issues.push('invalid_value')
    if (!values.some((v) => v.metric_code === 'weight')) issues.push('missing_weight')
    const disposition =
      invalid ||
      group.category !== 1 ||
      ![0, 8].includes(group.attrib) ||
      !values.some((v) => v.metric_code === 'weight')
        ? 'quarantined'
        : 'accepted'
    if (
      group.deviceid !== undefined &&
      (typeof group.deviceid !== 'string' || group.deviceid.length > 200 || !group.deviceid.length)
    )
      throw new ImportFailure('invalid')
    return {
      external_id,
      source_modified: group.modified,
      source_created: group.created,
      measured_at: new Date(group.date * 1000).toISOString(),
      timezone: body.timezone,
      device,
      device_id: group.deviceid ?? null,
      attribution: group.attrib,
      values:
        disposition === 'accepted'
          ? values.sort((a, b) => a.metric_code.localeCompare(b.metric_code))
          : [],
      issues: [...new Set(issues)].sort(),
      disposition,
    }
  })
  return { records, nextOffset: body.more === 1 ? body.offset! : null, watermark }
}
