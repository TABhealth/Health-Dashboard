import { it, expect } from 'vitest'
import { appleProjection, bodyProjection, valid, type Point, type Entry } from './model'
import { goalsOn, type Change } from '../goals/history'
import type { Measurement } from '../body/model'
const day = '2026-12-10',
  at = day + 'T05:30:00Z',
  source = 'Test'
function entry(p: Point, replacement: string | null): Entry {
  return {
    item: p.item,
    local_date: p.day,
    original: p.value,
    domain: p.domain,
    created_at: at,
    user_id: 'A',
    revision: 1,
    replacement,
  }
}
it('separates correction, source, replacement import and undo', () => {
  const d = {
    day,
    metric: 'step_count',
    source,
    unit: 'count',
    kind: 'aggregate:day',
    mean: 12,
    latest: 12,
    total: 12,
    at,
  }
  const raw = {
    daily: [d, { ...d, source: 'B' }],
    segments: [],
    workouts: [],
    bytes: 0,
    synced: null,
  }
  const [p] = appleProjection(raw, []).points
  expect(valid(p, '3.5')).toBe(false)
  const h = [entry(p, '0')]
  expect(appleProjection(raw, h).report.daily.map((r) => r.total)).toEqual([0, 12])
  expect(appleProjection(raw, [entry(p, null), ...h]).report.daily[0].total).toBe(12)
  d.total = 15
  expect(appleProjection(raw, h).report.daily[0].total).toBe(15)
})
it('keeps sleep intervals and workout identity intact', () => {
  const s = { day, at, source, zone: 'UTC', ends: day + 'T06:00:00Z', stage: 'Core' }
  const raw = {
    daily: [],
    segments: [s],
    workouts: [{ ...s, value: 1800, metric: 'workout_duration', identity: 'test' }],
    bytes: 0,
    synced: null,
  }
  const [p, w] = appleProjection(raw, []).points
  expect(valid(p, 'invalid')).toBe(false)
  const { report } = appleProjection(raw, [entry(p, 'REM'), entry(w, '1200')])
  expect(report.segments[0]).toEqual({ ...s, stage: 'REM' })
  expect(report.workouts[0]).toEqual({ ...raw.workouts[0], value: 1200 })
})
it('leaves manual and original body measurements intact', () => {
  const m = {
    id: 'a',
    source: 'apple',
    local_date: day,
    body_measurement_values: [{ metric_code: 'weight', unit: 'kg', value: 70 }],
  } as unknown as Measurement
  const [p] = bodyProjection([m], []).points
  expect(valid(p, '0')).toBe(false)
  const result = bodyProjection([m, { ...m, source: 'manual' }], [entry(p, '71.5')])
  expect(result.versions.map((v) => v.body_measurement_values[0].value)).toEqual([71.5, 70])
  expect(m.body_measurement_values[0].value).toBe(70)
})
it('resolves previous targets by local calendar day without inventing initial goals', () => {
  const log = [
    { changed_at: day + 'T23:05:00Z', previous: null },
    { changed_at: '2026-12-12T03:00:00Z', previous: { ml: 1500 } },
  ] as Change[]
  expect(goalsOn({ ml: 1700 }, log, day, 'Europe/Berlin')).toBeNull()
  expect(goalsOn({ ml: 1700 }, log, '2026-12-11', 'Europe/Berlin')).toEqual({ ml: 1500 })
})

it('corrects the displayed sleep clock without changing interval timestamps', () => {
  const raw = {
    daily: [
      {
        day,
        at,
        source,
        metric: 'sleep_analysis_wake_clock',
        unit: 'min_since_midnight',
        kind: 'aggregate:day',
        mean: 400,
        total: 400,
        latest: 400,
      },
    ],
    segments: [],
    workouts: [],
    bytes: 0,
    synced: null,
  }
  const [p] = appleProjection(raw, []).points
  expect(p.label).toContain('Aufwachzeit')
  expect(valid(p, '1440')).toBe(false)
  expect(appleProjection(raw, [entry(p, '430')]).report.daily[0]).toMatchObject({
    at,
    latest: 430,
    total: 400,
  })
})
