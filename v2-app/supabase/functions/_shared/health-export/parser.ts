import { Temporal } from '@js-temporal/polyfill'
import { sleepStage, sampleUnit, workoutUnit } from './labels.ts'
const aliases: Record<string, string> = {
  weight_body_mass: 'weight',
  body_mass: 'weight',
  heart_rate_variability_sdnn: 'heart_rate_variability',
  blood_oxygen_saturation: 'oxygen_saturation',
  distance_cycling: 'cycling_distance',
  active_energy_burned: 'active_energy',
  resting_energy: 'basal_energy_burned',
}

export const metricKey = (name: string) => (Object.hasOwn(aliases, name) ? aliases[name] : name)
type ObjectValue = Record<string, unknown>
export const validWorkoutId = (id: unknown) =>
  typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)
function object(value: unknown, reason = 'INVALID_STRUCTURE'): ObjectValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(reason)
  return value as ObjectValue
}
export function exportInstant(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [+-]\d{4}$/.test(value))
    throw Error('INVALID_TIMESTAMP')
  try {
    return Temporal.Instant.from(
      value.slice(0, 10) + 'T' + value.slice(11, 19) + value.slice(20, 23) + ':' + value.slice(23),
    ).toString()
  } catch {
    throw Error('INVALID_TIMESTAMP')
  }
}
function sleepInstant(...aliases: unknown[]) {
  const present = aliases.filter((v) => v !== undefined)
  let times: string[]
  try {
    times = present.map(exportInstant)
  } catch {
    throw Error('SLEEP_TIME')
  }
  if (!times.length) throw Error('SLEEP_TIME')
  if (new Set(times).size !== 1) throw Error('INCONSISTENT_INTERVAL')
  return times[0]
}
const speeds = { 'm/s': 1, 'km/h': 1 / 3.6, 'km/hr': 1 / 3.6, mph: 0.44704, 'mi/hr': 0.44704 }
export const workoutSeries = [
  ['heartRateData', 'count/min', { 'count/min': 1, bpm: 1 }],
  ['heartRateRecovery', 'count/min', { 'count/min': 1, bpm: 1 }],
  ['stepCount', 'count', { count: 1 }],
  ['activeEnergy', 'kcal', { kcal: 1, kJ: 1 / 4.184 }],
  ['basalEnergy', 'kcal', { kcal: 1, kJ: 1 / 4.184 }],
  ['cyclingCadence', 'count/min', { 'count/min': 1 }],
  ['cyclingDistance', 'm', { m: 1, km: 1000, mi: 1609.344 }],
  ['cyclingPower', 'W', { W: 1 }],
  ['cyclingSpeed', 'm/s', speeds],
  ['swimDistance', 'm', { m: 1, km: 1000, yd: 0.9144 }],
  ['swimStroke', 'count', { count: 1 }],
  ['walkingAndRunningDistance', 'm', { m: 1, km: 1000, mi: 1609.344 }],
] as const
export const workoutQuantities = (version: 1 | 2) =>
  [
    [
      version === 1 ? 'activeEnergy' : 'activeEnergyBurned',
      'workout_active_energy',
      'kcal',
      { kcal: 1, kJ: 1 / 4.184 },
    ],
    ['totalEnergy', 'workout_total_energy', 'kcal', { kcal: 1, kJ: 1 / 4.184 }],
    ['elevationUp', 'workout_ascent', 'm', { m: 1, ft: 0.3048 }],
    ['elevationDown', 'workout_descent', 'm', { m: 1, ft: 0.3048 }],
    ['avgSpeed', 'workout_average_speed', 'm/s', speeds],
    ['maxSpeed', 'workout_max_speed', 'm/s', speeds],
    ['distance', 'workout_distance', 'm', { m: 1, km: 1000, mi: 1609.344, yd: 0.9144 }],
  ] as const
const units: Record<string, Record<string, number>> = {
  recovery_hrv: { ms: 1 },
  heart_rate_recovery_one_minute: { 'count/min': 1 },
  atrial_fibrillation_burden: { '%': 1 },
  apple_move_time: { min: 1 },
  apple_sleeping_wrist_temperature: { degC: 1 },
  basal_body_temperature: { degC: 1 },
  breathing_disturbances: { count: 1, 'count/hr': 1 },
  forced_expiratory_volume_1: { L: 1 },
  forced_vital_capacity: { L: 1 },
  peripheral_perfusion_index: { '%': 1 },
  peak_expiratory_flow_rate: { 'L/min': 1 },
  running_ground_contact_time: { ms: 1 },
  running_stride_length: { m: 1 },
  running_vertical_oscillation: { cm: 1 },
  stair_speed_up: { 'm/s': 1 },
  stair_speed_down: { 'm/s': 1 },
  six_minute_walking_test_distance: { m: 1 },
  distance_downhill_snow_sports: { km: 1000, m: 1 },
  wheelchair_distance: { km: 1000, m: 1 },
  push_count: { count: 1 },
  swimming_stroke_count: { count: 1 },
  cycling_cadence: { 'count/min': 1 },
  cycling_functional_threshold_power: { W: 1 },
  cycling_power: { W: 1 },
  running_power: { W: 1 },
  cycling_speed: { 'km/hr': 1 },
  running_speed: { 'km/hr': 1 },
  height: { cm: 1 },
  waist_circumference: { cm: 1 },
  physical_effort: { 'kcal/hr·kg': 1 },
  underwater_depth: { m: 1 },
  blood_glucose: { 'mg/dL': 1 },
  body_temperature: { degC: 1 },
  walking_speed: { 'km/hr': 1 },
  walking_step_length: { cm: 1 },
  walking_asymmetry_percentage: { '%': 1 },
  walking_double_support_percentage: { '%': 1 },
  apple_stand_time: { min: 1 },
  apple_stand_hour: { count: 1 },
  resting_energy: { kcal: 1 },
  distance_cycling: { km: 1000, m: 1, mi: 1609.344 },
  flights_climbed: { count: 1 },
  basal_energy_burned: { kcal: 1 },
  walking_heart_rate_average: { 'count/min': 1 },
  blood_oxygen_saturation: { '%': 1 },
  body_mass_index: { count: 1 },
  cycling_distance: { m: 1, km: 1000, mi: 1609.344 },
  swimming_distance: { m: 1, km: 1000 },
  apple_exercise_time: { min: 1 },
  vo2_max: {
    'mL/min·kg': 1,
    'mL/kg/min': 1,
    'ml/kg/min': 1,
    'mL/(kg·min)': 1,
    'mL/(kg*min)': 1,
    'mL/min/kg': 1,
  },
  weight: { kg: 1, lb: 0.45359237, lbs: 0.45359237 },
  body_fat_percentage: { '%': 1 },
  lean_body_mass: { kg: 1, lb: 0.45359237, lbs: 0.45359237 },
  resting_heart_rate: { 'count/min': 1 },
  respiratory_rate: { 'count/min': 1 },
  step_count: { count: 1 },
  active_energy: { kcal: 1, kJ: 1 / 4.184 },
  walking_running_distance: { km: 1000, m: 1, mi: 1609.344 },
  heart_rate_variability: { ms: 1 },
  oxygen_saturation: { '%': 1 },
}
export type HealthReading = {
  metric: string
  source: string
  at: string
  end: string | null
  value: number
  unit: string
  kind: 'sample' | 'aggregate'
  external_id?: string
  stage?: string
}
export const dailyFamilies = new Set([
  'step_count',
  'walking_running_distance',
  'active_energy',
  'apple_exercise_time',
  'apple_stand_hour',
  'apple_stand_time',
  'heart_rate',
  'resting_heart_rate',
  'heart_rate_variability',
  'respiratory_rate',
  'oxygen_saturation',
])
export const dailyFamily = (metric: string) =>
  /^heart_rate_(min|avg|max)$/.test(metric) ? 'heart_rate' : metric

export function parseHealthExport(
  payload: unknown,
  config: {
    version: 1 | 2
    kind: 'sample' | 'aggregate'
    sources?: Record<string, string>
    grouping?: 'minute' | 'hour' | 'day' | 'week' | 'month'
    timezone: string
  },
  dailyConflicts?: Map<string, Set<'SPLIT' | 'LABEL'>>,
): HealthReading[] {
  if (config.version !== 1 && config.version !== 2) throw Error('UNSUPPORTED_VERSION')
  Temporal.Now.instant().toZonedDateTimeISO(config.timezone)
  const data = object(object(payload).data)
  if (Object.keys(data).some((k) => k !== 'metrics' && k !== 'workouts'))
    throw Error('UNSUPPORTED_DATA_TYPE')
  const metrics = data.metrics === undefined ? [] : data.metrics
  if (!Array.isArray(metrics) || (!data.metrics && !data.workouts)) throw Error('INVALID_METRICS')
  const output: HealthReading[] = []
  const daily = config.kind === 'aggregate' && (config.grouping ?? 'day') === 'day'
  function conflict(family: string, reason: 'SPLIT' | 'LABEL') {
    if (!daily || !dailyConflicts || config.version !== 2 || !dailyFamilies.has(family))
      throw Error('MULTIPLE_SOURCES')
    const codes = dailyConflicts.get(family) ?? new Set<'SPLIT' | 'LABEL'>()
    codes.add(reason)
    dailyConflicts.set(family, codes)
  }
  // The token label is not a device identity. Optional pins are for explicit parser callers.
  const observed = new Map<string, string>()
  function sourceOf(value: unknown, family: string, key: string) {
    if (value == null || value === '') throw Error('SOURCE_MISSING')
    if (
      typeof value !== 'string' ||
      value.length > 200 ||
      !value.trim() ||
      /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value)
    )
      throw Error('INVALID_SOURCE')
    const labels = value.split('|').map((v) => v.trim())
    // A single v2 daily row already contains one total. Only normalize its
    // provenance. Other rows still go through the full identity/conflict check.
    const parts = daily && config.version === 2 ? [...new Set(labels.filter(Boolean))] : labels
    if (
      !parts.length ||
      parts.some((v) => !v) ||
      new Set(parts).size !== parts.length ||
      (!daily && (parts.length > 1 || (observed.has(family) && observed.get(family) !== value)))
    )
      conflict(family, 'LABEL')
    if (config.sources && config.sources[key] !== value) throw Error('SOURCE_NOT_SELECTED')
    observed.set(family, value)
    return parts.length > 1
      ? parts.sort().join('|')
      : daily && config.version === 2
        ? parts[0]
        : value
  }
  for (const raw of metrics) {
    const metric = object(raw, 'INVALID_METRIC')
    if (typeof metric.name !== 'string' || !metric.name.trim() || !Array.isArray(metric.data))
      throw Error('INVALID_METRIC')
    if (metric.data.length === 0) continue
    if (typeof metric.units !== 'string') throw Error('INVALID_UNIT')
    if (metric.data.length > 10000 || output.length + metric.data.length > 10000)
      throw Error('BATCH_LIMIT')
    const name = metricKey(metric.name)
    const unit = config.version === 2 ? sampleUnit(name, metric.units) : metric.units
    for (const value of metric.data) {
      const row = object(value, 'INVALID_SAMPLE')
      const source = sourceOf(row.source, name, metric.name)
      const segment = name === 'sleep_analysis' && config.kind === 'sample'
      if (segment && ('totalSleep' in row || 'sleepStart' in row))
        throw Error('UNSUPPORTED_SLEEP_SUMMARY')
      const at = segment
        ? sleepInstant(row.date, row.start, row.startDate)
        : exportInstant(row.date)
      if (config.kind === 'aggregate') {
        const local = Temporal.Instant.from(at).toZonedDateTimeISO(config.timezone)
        const group = config.grouping ?? 'day'
        if (
          local.second !== 0 ||
          (group !== 'minute' && local.minute !== 0) ||
          (['day', 'week', 'month'].includes(group) && local.hour !== 0) ||
          (group === 'month' && local.day !== 1)
        )
          throw Error('INVALID_AGGREGATE_BOUNDARY')
      }
      const fields =
        name === 'heart_rate' && unit === 'count/min'
          ? ['Min', 'Avg', 'Max']
          : name === 'blood_pressure' && unit === 'mmHg'
            ? ['systolic', 'diastolic']
            : name === 'sleep_analysis' && config.kind === 'aggregate' && unit === 'hr'
              ? ['totalSleep', 'asleep', 'core', 'deep', 'rem', 'inBed', 'awake'].filter(
                  (key) => row[key] !== undefined,
                )
              : null
      if (fields) {
        if (!fields.length) throw Error('EMPTY_SUMMARY')
        if (name === 'sleep_analysis') {
          const start = row.sleepStart === undefined ? undefined : exportInstant(row.sleepStart)
          const end = row.sleepEnd === undefined ? undefined : exportInstant(row.sleepEnd)
          if (start && end && Temporal.Instant.compare(start, end) > 0) throw Error('INVALID_SLEEP')
          for (const [suffix, instant] of [
            ['onset_clock', start],
            ['wake_clock', end],
          ] as const) {
            if (!instant) continue
            const time = Temporal.Instant.from(instant).toZonedDateTimeISO(config.timezone)
            output.push({
              metric: 'sleep_analysis_' + suffix,
              source,
              at,
              end: null,
              value: time.hour * 60 + time.minute,
              unit: 'min_since_midnight',
              kind: config.kind,
            })
          }
        }
        for (const field of fields) {
          const qty = row[field]
          if (typeof qty !== 'number' || !Number.isFinite(qty) || qty < 0)
            throw Error('INVALID_VALUE')
          output.push({
            metric: name + '_' + field.toLowerCase(),
            source,
            at,
            end: null,
            value: qty,
            unit,
            kind: config.kind,
          })
        }
        continue
      }
      if (name === 'sleep_analysis') {
        if (config.kind !== 'sample' || unit !== 'hr') throw Error('UNSUPPORTED_SLEEP_SUMMARY')
        const end = sleepInstant(row.end, row.endDate)
        if (Temporal.Instant.compare(end, at) <= 0) throw Error('INVALID_SLEEP')
        const seconds =
          Number(
            Temporal.Instant.from(end).epochMilliseconds -
              Temporal.Instant.from(at).epochMilliseconds,
          ) / 1000
        if (
          typeof row.qty !== 'number' ||
          !Number.isFinite(row.qty) ||
          row.qty < 0 ||
          Math.abs(row.qty * 3600 - seconds) > 1
        )
          throw Error('SLEEP_DURATION')
        const stage = sleepStage(row.value)
        if (!stage) throw Error('SLEEP_STAGE')
        output.push({
          metric: name,
          source,
          at,
          end,
          value: seconds,
          unit: 's',
          kind: 'sample',
          stage,
        })
        continue
      }
      if (!Object.hasOwn(units, name)) throw Error('UNSUPPORTED_METRIC')
      const factor = units[name][unit]
      if (typeof factor !== 'number') {
        if (name === 'lean_body_mass') throw Error('LEAN_MASS_UNIT')
        if (name === 'vo2_max') throw Error('VO2_UNIT')
        throw Error('INVALID_UNIT')
      }
      if (typeof row.qty !== 'number' || !Number.isFinite(row.qty) || row.qty < 0)
        throw Error('INVALID_VALUE')
      if (
        name === 'apple_stand_hour' &&
        config.kind === 'aggregate' &&
        (config.grouping ?? 'day') === 'day'
      ) {
        const day = Temporal.Instant.from(at).toZonedDateTimeISO(config.timezone)
        if (!Number.isInteger(row.qty) || row.qty > Math.ceil(day.hoursInDay))
          throw Error('INVALID_VALUE')
      }
      output.push({
        metric: name,
        source,
        at,
        end: null,
        value: row.qty * factor,
        unit:
          name === 'vo2_max'
            ? 'mL/min·kg'
            : name === 'weight' || name === 'lean_body_mass'
              ? 'kg'
              : name.endsWith('_distance') || name === 'distance_downhill_snow_sports'
                ? 'm'
                : name === 'active_energy'
                  ? 'kcal'
                  : unit,
        kind: config.kind,
      })
    }
  }
  if (data.workouts !== undefined) {
    if (!Array.isArray(data.workouts)) throw Error('INVALID_WORKOUTS')
    for (const entry of data.workouts) {
      const workout = object(entry, 'INVALID_WORKOUT')
      if (config.version === 2 && !validWorkoutId(workout.id)) throw Error('INVALID_WORKOUT_ID')
      const source = sourceOf(
        workout.source ? object(workout.source, 'INVALID_SOURCE').name : undefined,
        config.version === 2 ? 'workout:' + String(workout.id).toLowerCase() : 'workout',
        'workout',
      )
      if (config.kind !== 'sample') throw Error('WORKOUT_SOURCE_REQUIRED')
      const at = exportInstant(workout.start),
        end = exportInstant(workout.end)
      const span = (Date.parse(end) - Date.parse(at)) / 1000
      if (
        span < 0 ||
        typeof workout.name !== 'string' ||
        !workout.name.trim() ||
        workout.name.length > 100
      )
        throw Error('INVALID_WORKOUT')
      const base = {
        at,
        end,
        source,
        kind: config.kind,
        stage: workout.name,
        external_id: config.version === 2 ? String(workout.id).toLowerCase() : at,
      }
      for (const [field, unit, allowed] of workoutSeries) {
        const series = workout[field]
        if (series == null || (field === 'activeEnergy' && config.version === 1)) continue
        if (!Array.isArray(series) || series.length > 10000) throw Error('INVALID_SERIES')
        for (const item of series) {
          const sample = object(item, 'INVALID_SERIES'),
            time = exportInstant(sample.date)
          if (sample.source !== undefined && sample.source !== source)
            throw Error('SOURCE_NOT_SELECTED')
          const factor = (allowed as Record<string, number>)[workoutUnit(sample.units)]
          if (typeof factor !== 'number') throw Error('INVALID_SERIES_UNIT')
          const keys =
            field.startsWith('heartRate') && sample.qty === undefined
              ? ['Min', 'Avg', 'Max']
              : ['qty']
          for (const key of keys) {
            const qty = sample[key]
            if (typeof qty !== 'number' || !Number.isFinite(qty) || qty < 0)
              throw Error('INVALID_SERIES_VALUE')
            output.push({
              ...base,
              at: time,
              end: null,
              metric: 'workout_series_' + field + '_' + key,
              unit,
              value: qty * factor,
              external_id: base.external_id + '/' + time,
            })
          }
        }
      }
      const duration = workout.duration
      if (config.version === 2 && typeof duration !== 'number') throw Error('MISSING_DURATION')
      if (
        duration !== undefined &&
        (typeof duration !== 'number' ||
          !Number.isFinite(duration) ||
          duration < 0 ||
          duration > span + 1)
      )
        throw Error('INVALID_DURATION')
      output.push({
        ...base,
        metric: duration === undefined ? 'workout_elapsed' : 'workout_duration',
        unit: 's',
        value: typeof duration === 'number' ? duration : span,
      })
      for (const [key, metric, unit, factors] of workoutQuantities(config.version)) {
        const raw =
          key === 'avgSpeed' && config.version === 2
            ? (workout.avgSpeed ?? workout.speed)
            : workout[key]
        if (raw == null) continue
        const part = object(raw, 'INVALID_WORKOUT_QUANTITY'),
          factor = (factors as Record<string, number>)[workoutUnit(part.units)]
        if (
          typeof factor !== 'number' ||
          typeof part.qty !== 'number' ||
          !Number.isFinite(part.qty) ||
          part.qty < 0
        )
          throw Error('INVALID_WORKOUT_QUANTITY')
        output.push({ ...base, metric, unit, value: part.qty * factor })
      }
    }
  }
  if (!output.length) throw Error('EMPTY_EXPORT')
  if (output.length > 10000) throw Error('BATCH_LIMIT')
  const seen = new Map<string, string>()
  for (const row of output) {
    const id = JSON.stringify([row.metric, row.external_id ?? row.at])
    if (seen.has(id)) {
      if (seen.get(id) === row.source) throw Error('AMBIGUOUS_IDENTITY')
      conflict(dailyFamily(row.metric), 'SPLIT')
    }
    seen.set(id, row.source)
    if (
      (row.metric === 'weight' && (row.value <= 0 || row.value > 1000)) ||
      (row.unit === '%' && row.value > 100) ||
      (row.metric === 'lean_body_mass' && row.value > 1000)
    )
      throw Error('INVALID_RANGE')
  }
  // Never return any part of an ambiguous series, including heart-rate min/avg/max.
  return dailyConflicts?.size
    ? output.filter((r) => !dailyConflicts.has(dailyFamily(r.metric)))
    : output
}
