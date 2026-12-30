import { it, expect } from 'vitest'
import {
  dateTicks,
  sleepSeries,
  activityNumber,
  activityTicks,
  activitySeries,
  activityUnit,
} from './activitySeries'
import type { Daily, Report } from './model'
const daily = (day: string, total: number, kind = 'aggregate:day'): Daily => ({
  metric: 'step_count',
  day,
  kind,
  total,
  mean: total,
  latest: total,
  unit: 'count',
  source: 'Synthetic',
  at: day + 'T00:00:00Z',
})
const report: Report = {
  bytes: 0,
  synced: null,
  daily: [
    daily('2026-03-30', 0),
    daily('2026-03-28', 1234),
    daily('2026-03-29', 8000, 'aggregate:week'),
  ],
  workouts: [],
  segments: [],
}
it('belässt die Sommerzeitumstellung als Lücke und unterscheidet echte Nullwerte von fehlenden Tagen', () => {
  expect(activitySeries(report, 'step_count', '2026-03-28', '2026-03-30')).toEqual([
    { day: '2026-03-28', value: 1234 },
    { day: '2026-03-29', value: null },
    { day: '2026-03-30', value: 0 },
  ])
})
it('zeigt ganze Schritte, keine technischen Einheiten und genau eine Nachkommastelle für VO₂max', () => {
  expect(activityNumber('step_count', 12345.25)).toBe('12.345')
  expect(activityUnit('step_count', 'count')).toBe('Schritte')
  expect(activityNumber('vo2_max', 42)).toBe('42,0')
  expect(activityUnit('vo2_max')).toBe('ml/kg/min')
  expect(activityTicks('step_count', [252, 253]).every(Number.isInteger)).toBe(true)
  expect(activityTicks('vo2_max', [41.8, 42.4]).at(-1)).toBeGreaterThanOrEqual(42.4)
  expect(activityTicks('step_count', [])).toEqual([])
})
it('verwendet Tagesmittel für VO₂max und rechnet die Distanz erst für die Ansicht um', () => {
  const day = '2026-03-28'
  const data = {
    ...report,
    daily: [
      { ...daily(day, 84), metric: 'vo2_max', mean: 42, latest: 43 },
      { ...daily(day, 3570), metric: 'walking_running_distance', unit: 'm' },
    ],
  }
  expect(activitySeries(data, 'vo2_max', day, day)[0].value).toBe(42)
  expect(activitySeries(data, 'walking_running_distance', day, day)[0].value).toBe(3.57)
  expect(data.daily[1].total).toBe(3570)
})

it('setzt gleichmäßige Datumsabstände bis heute und reduziert die Beschriftung auf schmalen Geräten', () => {
  for (const days of [7, 30, 90, 365]) {
    const ticks = dateTicks(days, 700)
    expect(ticks.at(-1)).toBe(days - 1)
    expect(ticks.length).toBeLessThanOrEqual(5)
    expect(dateTicks(days, 240).length).toBeLessThan(ticks.length)
    expect(new Set(ticks.slice(1).map((t, i) => t - ticks[i])).size).toBe(1)
  }
})
it('ordnet Schlafziele historischen Kalendertagen zu und lässt fehlende Nächte frei', () => {
  expect(
    sleepSeries(
      '2026-03-28',
      3,
      [
        { day: '2026-03-28', minutes: 421 },
        { day: '2026-03-30', minutes: 440 },
      ],
      (d) => (d.endsWith('28') ? null : d.endsWith('29') ? 420 : 480),
    ),
  ).toEqual([
    { day: '2026-03-28', value: 421, goal: null },
    { day: '2026-03-29', value: null, goal: 420 },
    { day: '2026-03-30', value: 440, goal: 480 },
  ])
})
it('verwendet Tagesmittel der Vitalwerte statt Einzelwert oder Summe', () => {
  const day = '2026-03-28'
  expect(
    activitySeries(
      {
        ...report,
        daily: [{ ...daily(day, 150), metric: 'heart_rate_avg', mean: 75, latest: 80 }],
      },
      'heart_rate_avg',
      day,
      day,
    )[0].value,
  ).toBe(75)
})
