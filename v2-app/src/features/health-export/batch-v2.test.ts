import { it, expect } from 'vitest'
import { inspectBatch } from '../../../supabase/functions/_shared/health-export/batch'
import { parseHealthExport } from './parser'
const cfg = { version: 2, kind: 'sample', timezone: 'Europe/Berlin' } as const
const source = 'Synthetic Watch',
  date = '2026-12-01 23:30:00 +0100',
  end = '2026-12-02 00:30:00 +0100'
const make = (name: string, units: string, qty: number) => ({
  name,
  units,
  data: [{ date, qty, source }],
})
const nap = (value: string) => ({
  name: 'sleep_analysis',
  units: 'Std.',
  data: [{ startDate: date, endDate: end, value, qty: 1, source }],
})
const read = (...metrics: unknown[]) => inspectBatch({ data: { metrics } }, cfg)
const daily = (...metrics: unknown[]) =>
  inspectBatch({ data: { metrics } }, { ...cfg, kind: 'aggregate', grouping: 'day' })
const day = '2026-12-01 00:00:00 +0100'
const counter = (name: string, source: string, qty: number, units = 'count', date = day) => ({
  name,
  units,
  data: [{ date, source, qty }],
})
it('isolates overlapping daily aliases across blocks and excludes all three pulse components', () => {
  const pulse = (source: string) => ({
    name: 'heart_rate',
    units: 'count/min',
    data: [{ date: day, source, Min: 60, Avg: 78, Max: 124 }],
  })
  const result = daily(
    counter('active_energy', 'Watch', 240, 'kcal'),
    pulse('Phone'),
    counter('active_energy_burned', 'Phone', 90, 'kcal'),
    pulse('Watch'),
    counter('step_count', 'Watch | Phone', 5200),
  )
  expect(result.rows).toMatchObject([{ metric: 'step_count', source: 'Phone|Watch', value: 5200 }])
  expect(result.issues).toEqual(['MULTIPLE_SOURCES', 'SPLIT:active_energy', 'SPLIT:heart_rate'])
  expect(JSON.stringify(result.issues)).not.toContain('Watch')
})
it('keeps changing daily origins across days and refuses malformed data behind a conflict', () => {
  const steps = counter('step_count', 'Phone', 5000)
  expect(
    daily(steps, counter('step_count', 'Watch', 6000, 'count', '2026-12-02 00:00:00 +0100')).rows,
  ).toHaveLength(2)
  expect(daily(steps, counter('apple_stand_hour', 'A||B', 5)).rows[1]).toMatchObject({
    source: 'A|B',
    value: 5,
  })
  const malformed = counter('apple_stand_hour', ' | | ', 5)
  expect(daily(steps, malformed).issues).toEqual(['MULTIPLE_SOURCES', 'LABEL:apple_stand_hour'])
  expect(daily(steps, counter('apple_stand_hour', 'A||B', 31)).rows).toEqual([])
  expect(daily(steps, malformed, counter('step_count', 'Watch', 45, 'km')).rows).toEqual([])
  expect(daily(steps, steps).issues).toContain('AMBIGUOUS_IDENTITY')
})
it('keeps German stages and HealthKit spellings distinct across midnight', () => {
  for (const [label, stage] of Object.entries({
    Wach: 'Awake',
    Schlafend: 'Asleep',
    'Im Bett': 'In Bed',
    Kernschlaf: 'Core',
    'REM-Schlaf': 'REM',
    'REM‑Schlaf': 'REM',
    'Schlafend (Kern)': 'Core',
    'Schlafend (Tief)': 'Deep',
    Tiefschlaf: 'Deep',
    Unbestimmt: 'Unspecified',
    asleepCore: 'Core',
    asleepREM: 'REM',
    asleepDeep: 'Deep',
    asleepUnspecified: 'Asleep',
  })) {
    expect(read(nap(label)).rows[0]).toMatchObject({ stage, value: 3600, unit: 's' })
  }
})
it('only accepts specific oxygen uptake in equivalent units without rescaling', () => {
  for (const unit of [
    'ml / (kg ⋅ Min.)',
    'ml/(kg Min.)',
    'Milliliter pro Kilogramm und Minute',
    'mL kg⁻¹ min⁻¹',
    'mL/kg/min',
    'mL·kg⁻¹·min⁻¹',
    'mL/min·kg',
    'ml/(kg*min)',
    'ml/kg/min',
    'ml/min/kg',
  ]) {
    expect(read(make('vo2_max', unit, 42)).rows[0]).toMatchObject({ unit: 'mL/min·kg', value: 42 })
  }
  for (const unit of ['L/min', 'ml/min', 'ml/kg', 'ML/kg/min', 'ml/kg/h', 'mL/min·kg extra']) {
    expect(read(make('vo2_max', unit, 42)).issues).toEqual(['VO2_UNIT'])
  }
})
it('omits a complete series across blocks and all unsafe values, never echoes input', () => {
  const second = nap('Core')
  second.data[0].startDate = '2026-12-01 22:30:00 +0100'
  second.data[0].endDate = date
  const result = read(
    second,
    nap('private unknown'),
    make('vo2_max', 'private unit', 40),
    make('lean_body_mass', 'Kilogramm', 55),
    make('body_fat_percentage', 'Prozent', 21),
    make('weight_body_mass', 'kg', 75),
  )
  expect(result.issues).toEqual(['SLEEP_STAGE', 'VO2_UNIT'])
  expect(result.omitted).toEqual(['sleep_analysis', 'vo2_max'])
  expect(result.rows.map((r) => r.metric)).toEqual([
    'lean_body_mass',
    'body_fat_percentage',
    'weight',
  ])
  expect(JSON.stringify(result)).not.toContain('private')
})
it('rejects unknown shapes, contradictory durations, missing sources and duplicates atomically', () => {
  const weight = make('weight', 'kg', 70),
    bad = nap('unknown')
  bad.data[0].qty = 2
  const result = read(weight, bad, make('vo2_max', 'L/min', 1))
  expect(result.rows).toEqual([])
  expect(result.issues.sort()).toEqual(['SLEEP_DURATION', 'SLEEP_STAGE', 'VO2_UNIT'])
  for (const m of [
    weight,
    make('unknown', 'kg', 1),
    { name: 'lean_body_mass', data: [{ date, qty: 1 }], units: 'kg' },
    null,
  ]) {
    expect(read(weight, m, nap('unknown')).rows).toEqual([])
  }
  expect(
    read(make('weight', 'kg', 72), make('weight_body_mass', 'foo', 75), nap('Core')).rows.map(
      (r) => r.metric,
    ),
  ).toEqual(['sleep_analysis'])
})
it('retains the independent workout identity, energy, elevation and recorded series', () => {
  const workout = {
    id: '01234567-aaaa-4444-8888-0123456789ab',
    name: 'Cycling',
    source: { name: source },
    start: date,
    end,
    duration: 3500,
    activeEnergyBurned: { qty: 418.4, units: 'kJ' },
    distance: { qty: 5, units: 'Kilometer' },
    elevationUp: { qty: 20, units: 'Meter' },
    avgSpeed: { qty: 18, units: 'km/Std.' },
    heartRateData: [{ date, source, Min: 100, Avg: 115, Max: 130, units: 'Schläge/min' }],
    cyclingSpeed: [{ date, source, qty: 18, units: 'km/h' }],
    route: [],
  }
  const rows = parseHealthExport({ data: { workouts: [workout] } }, cfg)
  expect(rows.every((r) => r.external_id?.startsWith(workout.id))).toBe(true)
  expect(rows.find((r) => r.metric === 'workout_distance')?.value).toBe(5000)
  expect(rows.find((r) => r.metric === 'workout_active_energy')?.value).toBeCloseTo(100)
  expect(rows.find((r) => r.metric === 'workout_average_speed')?.value).toBe(5)
  const bad = inspectBatch(
    {
      data: {
        workouts: [
          { ...workout, id: 'bad', duration: null },
          { ...workout, duration: 5000 },
        ],
      },
    },
    cfg,
  )
  expect(bad.rows).toEqual([])
  expect(bad.issues.sort()).toEqual(['INVALID_DURATION', 'INVALID_WORKOUT_ID', 'MISSING_DURATION'])
  const broken = {
    ...workout,
    id: 'bad',
    duration: 5000,
    distance: { qty: 5, units: 'invalid' },
    cyclingPower: [{ date, units: 'invalid', qty: -1 }],
  }
  expect(inspectBatch({ data: { workouts: [broken] } }, cfg).issues.sort()).toEqual([
    'INVALID_DURATION',
    'INVALID_SERIES_UNIT',
    'INVALID_SERIES_VALUE',
    'INVALID_WORKOUT_ID',
    'INVALID_WORKOUT_QUANTITY',
  ])
})
