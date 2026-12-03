import {
  defaultWindow,
  observations,
  representativeMeasurements,
  resolvePeriod,
  dayNumber,
  addDays,
} from './prepare'
import { rollingAverage, statistics, monthlyComparisons, regression } from './statistics'
import { goalAt, goalPath, goalProgress, forecast } from './goals'
import { analyzeBody } from './analyze'
import { syntheticGoal, syntheticHistory, syntheticMeasurement as m } from './synthetic'
import { currentMeasurements } from '../model'
import { metrics } from '../model'

it('wählt erste Fenstermessung statt frühester Tagesmessung und ergänzt keine anderen Messwerte', () => {
  const records = [
    m('2026-01-01', 3, 81, '03:00'),
    m('2026-01-01', 2, 82, '09:00'),
    m('2026-01-01', 1, 80, '05:00', false),
  ]
  const daily = representativeMeasurements(records, 'UTC')
  expect(daily.map((x) => x.measurement_id)).toEqual([records[2].measurement_id])
  expect(observations(daily, 'body_fat_percent', [], 'UTC')).toEqual([])
})
it('beachtet Fenstergrenzen, Ersatzregel, stabile ID und geändertes Fenster', () => {
  const records = [
    m('2026-01-01', 2, 81, '10:00'),
    m('2026-01-01', 1, 80, '10:00'),
    m('2026-01-01', 3, 82, '18:00'),
  ]
  expect(representativeMeasurements(records, 'UTC')[0].measurement_id).toBe(
    records[1].measurement_id,
  )
  expect(
    representativeMeasurements(records, 'UTC', { start: '17:00', end: '19:00' })[0].measurement_id,
  ).toBe(records[2].measurement_id)
  expect(
    representativeMeasurements(
      [m('2026-01-01', 1, 80, '04:00'), m('2026-01-01', 2, 81, '10:00')],
      'UTC',
    )[0].body_measurement_values[0].value,
  ).toBe(80)
  expect(() =>
    representativeMeasurements(records, 'UTC', { start: '10:00', end: '04:00' }),
  ).toThrow()
})
it('ordnet Sommer-/Winterzeit und Mitternacht nach Nutzerzeitzone zu', () => {
  const summer = m('2026-07-01', 1, 80, '02:00'),
    winter = m('2026-01-01', 2, 80, '03:00'),
    late = m('2026-07-01', 3, 80, '23:30')
  const chosen = representativeMeasurements([summer, winter, late], 'Europe/Berlin')
  expect(observations(chosen, 'weight', [], 'Europe/Berlin').map((p) => p.day)).toEqual([
    '2026-01-01',
    '2026-07-01',
    '2026-07-02',
  ])
  const dst = [m('2026-10-25', 1, 80, '00:30'), m('2026-10-25', 2, 81, '01:30')]
  expect(representativeMeasurements(dst, 'Europe/Berlin')).toHaveLength(1)
  expect(dayNumber('2026-03-30') - dayNumber('2026-03-29')).toBe(1)
})
it('verwendet letzte Korrekturen und schließt gelöschte Messungen aus', () => {
  const old = m('2026-01-01'),
    corrected = { ...old, id: 'correction', revision: 2, measured_at: '2026-01-02T07:00:00Z' },
    deleted = {
      ...corrected,
      id: 'deletion',
      revision: 3,
      is_deleted: true,
      body_measurement_values: [],
    }
  expect(representativeMeasurements([old, corrected], 'UTC')[0].measured_at).toBe(
    corrected.measured_at,
  )
  expect(representativeMeasurements([old, corrected, deleted], 'UTC')).toEqual([])
})
const points = (days: number, start = '2026-01-01', slope = 0.1) =>
  observations(
    Array.from({ length: days }, (_, i) => m(addDays(start, i), i + 1, 80 + i * slope)),
    'weight',
    [],
    'UTC',
  )
it('berechnet Kalenderfenster mit Lookback vor Anzeige und Mindestbasis 4/15', () => {
  const all = points(40)
  expect(rollingAverage(all, { start: '2026-01-10', end: '2026-01-10' }, 7)[0].value).toBeCloseTo(
    80.6,
  )
  expect(
    rollingAverage(all.slice(0, 3), { start: '2026-01-03', end: '2026-01-03' }, 7)[0].value,
  ).toBeNull()
  expect(
    rollingAverage(all.slice(0, 4), { start: '2026-01-04', end: '2026-01-04' }, 7)[0].value,
  ).not.toBeNull()
  expect(
    rollingAverage(all.slice(0, 14), { start: '2026-01-14', end: '2026-01-14' }, 30)[0].value,
  ).toBeNull()
  expect(
    rollingAverage(all.slice(0, 15), { start: '2026-01-15', end: '2026-01-15' }, 30)[0].value,
  ).toBeCloseTo(80.7)
  expect(
    rollingAverage(all.slice(0, 7), { start: '2026-02-09', end: '2026-02-09' }, 7)[0],
  ).toMatchObject({ value: null, count: 0 })
})
it('füllt Datenlücken weder mit null noch durch letzte vorhandene sieben Messungen', () => {
  const sparse = points(7).map((p, i) => ({ ...p, day: addDays('2026-01-01', i * 3) }))
  expect(rollingAverage(sparse, { start: '2026-01-19', end: '2026-01-19' }, 7)[0]).toMatchObject({
    value: null,
    count: 3,
  })
})
it('berechnet Mittel, Median, Extrema, Veränderung und Abdeckung aus Tageswerten', () => {
  const daily = points(4),
    raw = [...daily, daily[0]]
  expect(statistics(raw, daily, { start: '2026-01-01', end: '2026-01-07' })).toMatchObject({
    measurements: 5,
    days: 4,
    missingDays: 3,
    mean: 80.15,
    median: 80.15,
    min: 80,
    max: 80.3,
  })
  expect(statistics([], [], { start: '2026-01-01', end: '2026-01-01' }).mean).toBeNull()
})
it.each(['7', '30', '90', '180', '365'] as const)(
  'wählt Zeitraum %s einschließlich heute',
  (choice) => {
    const range = resolvePeriod(choice, '2026-12-02')
    expect(dayNumber(range.end) - dayNumber(range.start) + 1).toBe(Number(choice))
  },
)
it('behandelt Gesamthistorie, eigene Zeiträume und ungültige Daten', () => {
  expect(resolvePeriod('all', '2026-12-02', '2025-12-01').start).toBe('2025-12-01')
  expect(
    resolvePeriod('custom', '2026-12-02', undefined, { start: '2026-01-01', end: '2026-02-01' })
      .end,
  ).toBe('2026-02-01')
  expect(() =>
    resolvePeriod('custom', '2026-12-02', undefined, { start: '2026-12-03', end: '2026-12-03' }),
  ).toThrow()
})
it('kennzeichnet Monats-/Jahresgrenzen und unterdrückt unvollständige Monatsvergleiche', () => {
  const daily = points(75, '2025-12-01')
  const months = monthlyComparisons(
    daily,
    daily,
    { start: '2025-12-01', end: '2026-02-13' },
    '2026-02-13',
  )
  expect(months.map((m) => m.month)).toEqual(['2025-12', '2026-01', '2026-02'])
  expect(months[1].delta).not.toBeNull()
  expect(months[2]).toMatchObject({ isFull: false, delta: null })
  const sparse = points(3, '2025-12-01')
  expect(
    monthlyComparisons(sparse, sparse, { start: '2025-12-01', end: '2026-01-31' }, '2026-01-31')[1]
      .delta,
  ).toBeNull()
})
it.each([1, -1])('berechnet Zielfortschritt und Zielpfad in Richtung %s', (direction) => {
  const goal = syntheticGoal({ target_weight_kg: 80 + 10 * direction, target_date: '2026-01-11' })
  expect(goalPath(goal, '2026-01-06')).toBe(80 + 5 * direction)
  const result = goalProgress(goal, '2026-01-06', 80 + 5 * direction, true)!
  expect(result.percent).toBe(50)
  expect(result.requiredWeekly).toBe(7 * direction)
  expect(result.deviation).toBe(0)
  expect(goalProgress(goal, '2026-01-06', 80 + 12 * direction, true)?.reached).toBe(true)
})
it('behandelt Erhaltung, fehlenden Termin, vergangenen Termin und Startdatum gleich Zieltermin', () => {
  const goal = syntheticGoal()
  expect(goalProgress({ ...goal, target_weight_kg: 80 }, '2026-01-03', 80, true)).toMatchObject({
    maintenance: true,
    percent: null,
  })
  expect(goalProgress({ ...goal, target_date: null }, '2026-01-03', 81, false)).toMatchObject({
    remaining: null,
    requiredWeekly: null,
    deviation: null,
  })
  expect(
    goalProgress({ ...goal, target_date: '2026-01-02' }, '2026-01-03', 81, true)?.remaining,
  ).toBe(-1)
  expect(goalPath({ ...goal, target_date: goal.start_date }, '2026-01-01')).toBe(
    goal.target_weight_kg,
  )
  expect(goalProgress(goal, '2025-12-31', 81, true)).toMatchObject({
    started: false,
    percent: null,
  })
})
it('schützt historische Ziele gegen spätere Änderungen einschließlich Löschung', () => {
  const first = syntheticGoal(),
    second = syntheticGoal({
      id: 'new',
      revision: 2,
      target_weight_kg: 92,
      created_at: '2026-02-01T00:00:00Z',
    }),
    removed = { ...second, revision: 3, target_weight_kg: null, created_at: '2026-03-01T00:00:00Z' }
  expect(goalAt([first, second, removed], '2026-01-31', 'UTC')?.target_weight_kg).toBe(88)
  expect(goalAt([first, second, removed], '2026-02-01', 'UTC')?.target_weight_kg).toBe(92)
  expect(goalAt([first, second, removed], '2026-03-01', 'UTC')?.target_weight_kg).toBeNull()
})
it('berechnet Raten über tatsächliche Zeitabstände statt Messungsnummern', () => {
  const sparse = points(8).map((p, i) => ({ ...p, day: addDays('2026-01-01', i * 2) }))
  expect(regression(sparse)?.weekly).toBeCloseTo(0.35)
  expect(regression(sparse)?.monthly).toBeCloseTo(0.05 * 30.4375)
})
it.each([0.025, -0.025])(
  'prognostiziert stabile synthetische Entwicklung %s unter Bedingungen',
  (slope) => {
    const daily = points(40, '2026-01-01', slope),
      goal = syntheticGoal({ target_weight_kg: slope > 0 ? 85 : 75 })
    expect(forecast(daily, goal, '2026-02-09', daily.at(-1)!.value).date).not.toBeNull()
  },
)
it('unterdrückt fehlende, veraltete, flache, falsche oder instabile Prognosen', () => {
  const goal = syntheticGoal(),
    daily = points(40)
  expect(forecast(daily.slice(0, 10), goal, '2026-01-10', 81).reason).toContain('14 Messtage')
  expect(forecast(daily, goal, '2026-03-01', 81).reason).toContain('älter')
  expect(forecast(points(40, '2026-01-01', 0), goal, '2026-02-09', 80).date).toBeNull()
  expect(forecast(points(40, '2026-01-01', -0.1), goal, '2026-02-09', 76).reason).toContain(
    'nicht in Richtung',
  )
  expect(forecast(daily, goal, '2026-02-09', 90).reason).toContain('bereits erreicht')
  expect(forecast(daily, { ...goal, target_weight_kg: 80 }, '2026-02-09', 80).reason).toContain(
    'Gewichtserhaltung',
  )
  const unstable = daily.map((p, i) => ({ ...p, value: 80 + Math.sin(i) * 4 + i * 0.01 }))
  expect(forecast(unstable, goal, '2026-02-09', 81).date).toBeNull()
})
it('analysiert synthetische Mehrmonatshistorien mit Lücken und Mehrfachmessungen', () => {
  const snapshot = syntheticHistory()
  const result = analyzeBody(snapshot, 'UTC', defaultWindow, {
    start: '2026-03-01',
    end: '2026-04-30',
  })
  expect(result.all.length).toBeGreaterThan(result.daily.length)
  expect(result.stats.missingDays).toBeGreaterThan(0)
  expect(result.seven[0].value).not.toBeNull()
  expect(result.forecast.date).not.toBeNull()
  expect(currentMeasurements(snapshot.versions)).toHaveLength(snapshot.current.length)
})
it('verarbeitet jeden unterstützten Messwert mit eigener Einheit und Wertart', () => {
  const record = m('2026-01-01')
  record.body_measurement_values = metrics.map((metric) => ({
    user_id: record.user_id,
    version_id: record.id,
    metric_code: metric.code,
    unit: metric.unit === 'Index' ? 'index' : metric.unit === 'kcal/Tag' ? 'kcal/day' : metric.unit,
    value: metric.code === 'weight' ? 80 : 20,
    value_kind: metric.kind,
  }))
  const snapshot = { versions: [record], current: [record], settings: [syntheticGoal()] }
  for (const metric of [...metrics.map((m) => m.code), 'bmi' as const]) {
    const result = analyzeBody(
      snapshot,
      'UTC',
      defaultWindow,
      { start: '2026-01-01', end: '2026-01-01' },
      metric,
    )
    expect(result.stats.measurements).toBe(1)
    expect(result.daily).toHaveLength(1)
    if (metric !== 'weight') expect(result.series.some((s) => s.id === 'target')).toBe(false)
  }
})
it('unterdrückt zu kurze, zu langsame, zu schnelle und zu weit entfernte Prognosen', () => {
  const goal = syntheticGoal()
  expect(forecast(points(14), goal, '2026-01-14', 81).date).toBeNull()
  expect(forecast(points(40, '2026-01-01', 0.001), goal, '2026-02-09', 80.039).date).toBeNull()
  expect(
    forecast(points(40, '2026-01-01', 1), { ...goal, target_weight_kg: 150 }, '2026-02-09', 119)
      .date,
  ).toBeNull()
  expect(
    forecast(
      points(40, '2026-01-01', 0.01),
      { ...goal, target_weight_kg: 150 },
      '2026-02-09',
      80.39,
    ).date,
  ).toBeNull()
})
it('behält beim Zielpfad ältere Ziele und markiert Versionswechsel ohne Rückrechnung', () => {
  const snapshot = syntheticHistory('2026-01-01', 70)
  snapshot.settings.push(
    syntheticGoal({
      id: 'goal-2',
      revision: 2,
      created_at: '2026-02-01T10:00:00Z',
      target_weight_kg: 92,
    }),
  )
  const analysis = analyzeBody(snapshot, 'UTC', defaultWindow, {
    start: '2026-01-30',
    end: '2026-02-02',
  })
  const target = analysis.series.find((s) => s.id === 'target')!
  expect(target.points.map((p) => p.value)).toEqual([88, 88, 92, 92])
  expect(analysis.progress?.goal.target_weight_kg).toBe(92)
})
