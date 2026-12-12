import { describe, it, expect } from 'vitest'
import {
  sleepAssociation,
  dailyRows,
  sleepDetails,
  nights,
  reference,
  wakeVariation,
  type Report,
  type Segment,
} from './model'
const empty: Report = { daily: [], segments: [], workouts: [], bytes: 0, synced: null }
const segment = (at: string, ends: string, stage: string): Segment => ({
  day: '2026-10-25',
  zone: 'Europe/Berlin',
  source: 'Synthetic Watch',
  at,
  ends,
  stage,
})
describe('Apple Health', () => {
  it('unions overlapping sleep, retains elapsed DST hours and excludes in-bed or awake intervals', () => {
    const segments = [
      segment('2026-10-24T23:00Z', '2026-10-25T02:00Z', 'Deep'),
      segment('2026-10-25T01:00Z', '2026-10-25T02:00Z', 'Asleep'),
      segment('2026-10-24T22:00Z', '2026-10-25T03:00Z', 'In Bed'),
      segment('2026-10-25T02:00Z', '2026-10-25T02:30Z', 'Awake'),
    ]
    const result = nights({ ...empty, segments })
    expect(result[0].minutes).toBe(180)
    expect(result[0].awakeMinutes).toBe(30)
    expect(wakeVariation(result)).toBeNull()
    expect(nights({ ...empty, segments: [segments[2]] })[0].minutes).toBeNull()
  })
  it('does not use coarse totals as daily values; preserves an observed zero', () => {
    const row = {
      day: '2026-12-10',
      source: 'Synthetic',
      kind: 'sample',
      metric: 'step_count',
      mean: 0,
      latest: 0,
      total: 0,
      at: '2026-12-10T00:00Z',
      unit: 'count',
    }
    expect(
      dailyRows(
        { ...empty, daily: [row, { ...row, kind: 'aggregate:week', total: 999 }] },
        row.metric,
      ),
    ).toEqual([row])
    expect(reference([1, 2])).toBeNull()
    expect(reference([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])).toEqual([2, 10])
  })
})
it('pairs only observed nights and vitals, requires variation and retains incomplete stage summaries', () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({
    day: '2026-03-0' + (i + 1),
    metric: 'sleep_analysis_totalsleep',
    kind: 'aggregate',
    unit: 'hr',
    source: 'Synthetic',
    mean: i,
    total: i,
    latest: i,
    at: '2026-03-01T10:00Z',
  }))
  const daily = [
    ...rows,
    ...rows.slice(0, 7).map((r) => ({ ...r, metric: 'resting_heart_rate', mean: 60 - r.total })),
  ]
  expect(sleepAssociation({ ...empty, daily }, 'resting_heart_rate')).toEqual({ count: 7, r: -1 })
  expect(sleepAssociation({ ...empty, daily }, 'heart_rate_variability')).toEqual({
    count: 0,
    r: null,
  })
  expect(
    nights({ ...empty, daily: [{ ...rows[1], metric: 'sleep_analysis_deep' }] })[0].minutes,
  ).toBeNull()
})
it('computes efficiency only from compatible observed bed intervals and handles phase overlaps', () => {
  const segments = [
    segment('2026-10-24T22:00Z', '2026-10-25T06:00Z', 'In Bed'),
    segment('2026-10-24T23:00Z', '2026-10-25T05:00Z', 'Core'),
    segment('2026-10-25T05:00Z', '2026-10-25T06:00Z', 'Awake'),
  ]
  const report = { ...empty, segments }
  expect(sleepDetails(report, '2026-10-25').efficiency).toBe(75)
  expect(sleepDetails(report, '2026-10-25').phases.map((p) => p.minutes)).toEqual([360, 60])
  expect(
    sleepDetails({ ...empty, segments: segments.slice(1) }, '2026-10-25').efficiency,
  ).toBeNull()
  const conflicting = {
    ...report,
    segments: [...segments, segment('2026-10-25T00:00Z', '2026-10-25T01:00Z', 'REM')],
  }
  expect(sleepDetails(conflicting, '2026-10-25').overlap).toBe(true)
  expect(sleepDetails(conflicting, '2026-10-25').efficiency).toBeNull()
  expect(sleepDetails(empty, '2026-10-25').phases).toEqual([])
})
