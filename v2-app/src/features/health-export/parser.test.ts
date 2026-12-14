import { it, expect } from 'vitest'
import { parseHealthExport } from './parser'
const config = {
  version: 2 as const,
  kind: 'sample' as const,
  sources: { weight: 'Synthetic Watch', sleep_analysis: 'Synthetic Watch' },
  timezone: 'Europe/Berlin',
}
const wrap = (name: string, units: string, data: unknown[]) => ({
  data: { metrics: [{ name, units, data }] },
})
it('separates standing minutes and qualifying hours, respecting the local day length', () => {
  const read = (name: string, units: string, qty: number, date = '2026-03-29 00:00:00 +0100') =>
    parseHealthExport(wrap(name, units, [{ date, qty, source: 'Watch' }]), {
      version: 2,
      kind: 'aggregate',
      grouping: 'day',
      timezone: 'Europe/Berlin',
    })
  expect(read('apple_stand_time', 'min', 110)[0]).toMatchObject({
    metric: 'apple_stand_time',
    value: 110,
  })
  expect(read('apple_stand_hour', 'count', 0)[0]).toMatchObject({
    metric: 'apple_stand_hour',
    value: 0,
  })
  expect(() => read('apple_stand_hour', 'min', 12)).toThrow('INVALID_UNIT')
  expect(() => read('apple_stand_hour', 'count', 12.1)).toThrow('INVALID_VALUE')
  expect(() => read('apple_stand_hour', 'count', 24)).toThrow('INVALID_VALUE')
  expect(read('apple_stand_hour', 'count', 25, '2026-10-25 00:00:00 +0200')[0].value).toBe(25)
})
it('rejects 10,001 steps rows independently of the payload byte limit', () => {
  const payload = wrap(
    'step_count',
    'count',
    Array(10001).fill({ qty: 1, source: 'Watch', date: '2026-01-05 00:00:00 +0100' }),
  )
  expect(JSON.stringify(payload).length).toBeLessThan(1048576)
  expect(() => parseHealthExport(payload, { ...config, sources: { step_count: 'Watch' } })).toThrow(
    'BATCH_LIMIT',
  )
})
it('keeps large daily step totals as one row per Berlin day across the spring clock change', () => {
  const source = 'Synthetic Watch'
  const rows = parseHealthExport(
    wrap('step_count', 'count', [
      { date: '2026-03-29 00:00:00 +0100', qty: 20000, source },
      { date: '2026-03-30 00:00:00 +0200', qty: 12345, source },
    ]),
    { ...config, kind: 'aggregate', grouping: 'day', sources: { step_count: source } },
  )
  expect(rows.map(({ at, value, kind }) => [at, value, kind])).toEqual([
    ['2026-03-28T23:00:00Z', 20000, 'aggregate'],
    ['2026-03-29T22:00:00Z', 12345, 'aggregate'],
  ])
})
it('converts source-bound weight with explicit offset', () => {
  const rows = parseHealthExport(
    wrap('weight', 'lb', [
      { date: '2026-01-05 12:00:00 +0100', qty: 200, source: 'Synthetic Watch' },
    ]),
    config,
  )
  expect(rows[0].value).toBeCloseTo(90.718474)
  expect(rows[0].at).toBe('2026-01-05T11:00:00Z')
})
it('handles sleep over midnight without adding stages to in-bed', () => {
  const rows = parseHealthExport(
    wrap('sleep_analysis', 'hr', [
      {
        date: '2026-01-05 23:00:00 +0100',
        end: '2026-01-06 01:00:00 +0100',
        qty: 2,
        value: 'Core',
        source: 'Synthetic Watch',
      },
    ]),
    config,
  )
  expect(rows[0].value).toBe(7200)
})
it('rejects unknown sources and malformed dates', () => {
  expect(() =>
    parseHealthExport(
      wrap('weight', 'kg', [{ date: 'invalid', qty: 80, source: 'Synthetic Watch' }]),
      config,
    ),
  ).toThrow()
  expect(() =>
    parseHealthExport(
      wrap('weight', 'kg', [{ date: '2026-01-05 12:00:00 +0100', qty: 80, source: 'Other' }]),
      config,
    ),
  ).toThrow('SOURCE_NOT_SELECTED')
})
it('preserves separate cardiovascular readings and daily sleep summaries', () => {
  const date = '2026-03-29 00:00:00 +0100',
    source = 'Synthetic Watch'
  const result = parseHealthExport(
    {
      data: {
        metrics: [
          {
            name: 'heart_rate',
            units: 'count/min',
            data: [{ date, source, Min: 60, Avg: 70, Max: 80 }],
          },
          {
            name: 'blood_pressure',
            units: 'mmHg',
            data: [{ date, source, systolic: 120, diastolic: 80 }],
          },
          { name: 'sleep_analysis', units: 'hr', data: [{ date, source, totalSleep: 6, deep: 1 }] },
        ],
      },
    },
    {
      ...config,
      kind: 'aggregate',
      sources: { heart_rate: source, blood_pressure: source, sleep_analysis: source },
    },
  )
  expect(result.map((r) => r.value)).toEqual([60, 70, 80, 120, 80, 6, 1])
  expect(result.every((r) => r.kind === 'aggregate')).toBe(true)
})
it('keeps workout and recovery series distinct and normalizes legacy distance', () => {
  const start = '2026-01-05 12:00:00 +0100',
    end = '2026-01-05 12:30:00 +0100',
    source = 'Synthetic Watch'
  const workout = {
    start,
    end,
    name: 'Synthetic Run',
    source: { name: source },
    distance: { units: 'mi', qty: 1 },
    heartRateData: [{ date: start, units: 'bpm', qty: 100 }],
  }
  const parse = (w: object, version: 1 | 2) =>
    parseHealthExport(
      { data: { workouts: [w] } },
      { ...config, version, sources: { workout: source } },
    )
  expect(parse(workout, 1).map((r) => r.value)).toEqual([100, 1800, 1609.344])
  const v2 = {
    ...workout,
    id: '00000000-0000-4000-8000-000000000001',
    duration: 1700,
    heartRateRecovery: [{ date: end, units: 'count/min', Min: 90, Avg: 100, Max: 110 }],
  }
  expect(parse(v2, 2).map((r) => r.value)).toEqual([100, 90, 100, 110, 1700, 1609.344])
  expect(() => parse({ ...v2, source: { name: 'Foreign' } }, 2)).toThrow()
})
it('preserves local onset and wake clock from a daily summary across the DST jump', () => {
  const source = 'Synthetic Watch'
  const rows = parseHealthExport(
    wrap('sleep_analysis', 'hr', [
      {
        source,
        date: '2026-03-29 00:00:00 +0100',
        totalSleep: 6,
        sleepStart: '2026-03-28 23:30:00 +0100',
        sleepEnd: '2026-03-29 06:30:00 +0200',
      },
    ]),
    { ...config, kind: 'aggregate' },
  )
  expect(rows.map((r) => r.value)).toEqual([1410, 390, 6])
})
it('preserves independent daily sources without using an access label', () => {
  const date = '2026-12-12 00:00:00 +0100'
  const options = { kind: 'aggregate' as const, version: 2 as const, timezone: 'Europe/Berlin' }
  const metrics = [
    { name: 'step_count', units: 'count', data: [{ date, qty: 12345, source: 'Apple Watch' }] },
    { name: 'active_energy', units: 'kcal', data: [{ date, qty: 300, source: 'Health' }] },
  ]
  expect(parseHealthExport({ data: { metrics } }, options).map((r) => r.source)).toEqual([
    'Apple Watch',
    'Health',
  ])
  for (const source of ['', '  ', 'Watch\nPhone', 'A'.repeat(201), '|| ', null, 42]) {
    expect(() =>
      parseHealthExport(wrap('step_count', 'count', [{ date, qty: 20, source }]), options),
    ).toThrow()
  }
  const other = {
    name: 'active_energy_burned',
    units: 'kcal',
    data: [{ date: '2026-12-12 00:00:00 +0100', qty: 50, source: 'Other' }],
  }
  expect(() => parseHealthExport({ data: { metrics: [...metrics, other] } }, options)).toThrow(
    'MULTIPLE_SOURCES',
  )
})
it('accepts one combined daily result, never sums two device rows', () => {
  const date = '2026-01-03 00:00:00 +0100',
    options = { version: 2 as const, kind: 'aggregate' as const, timezone: 'Europe/Berlin' }
  const daily = (...sources: string[]) =>
    wrap(
      'step_count',
      'count',
      sources.map((source) => ({ date, source, qty: 7100 })),
    )
  expect(parseHealthExport(daily('Watch | Phone'), options)).toMatchObject([
    { source: 'Phone|Watch', value: 7100 },
  ])
  expect(parseHealthExport(daily('Watch||Phone'), options)).toEqual(
    parseHealthExport(daily('Phone | Watch | Watch | '), options),
  )
  expect(() => parseHealthExport(daily('Phone||', 'Watch|Watch'), options)).toThrow(
    'MULTIPLE_SOURCES',
  )
  expect(() => parseHealthExport(daily('Watch|Watch'), { ...options, kind: 'sample' })).toThrow(
    'MULTIPLE_SOURCES',
  )
  expect(() => parseHealthExport(daily('Watch', 'Phone'), options)).toThrow('MULTIPLE_SOURCES')
  expect(() => parseHealthExport(daily('Watch|Phone'), { ...options, kind: 'sample' })).toThrow(
    'MULTIPLE_SOURCES',
  )
  expect(() => parseHealthExport(daily('Watch|Phone'), { ...options, grouping: 'hour' })).toThrow(
    'MULTIPLE_SOURCES',
  )
})
