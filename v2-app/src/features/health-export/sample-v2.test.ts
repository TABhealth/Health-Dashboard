import { expect, it } from 'vitest'
import { parseHealthExport } from './parser'
const config = { version: 2, kind: 'sample', timezone: 'Europe/Berlin' } as const
const source = 'Synthetic Watch'
const start = '2026-03-29 01:45:00 +0100',
  end = '2026-03-29 03:15:00 +0200'
const segment = {
  date: start,
  start,
  startDate: start,
  end,
  endDate: end,
  value: 'Core',
  qty: 0.5,
  source,
}
function sleep(changes: Record<string, unknown>) {
  return parseHealthExport(
    {
      data: {
        metrics: [{ name: 'sleep_analysis', units: 'hr', data: [{ ...segment, ...changes }] }],
      },
    },
    config,
  )[0]
}
it('resolves equivalent start and end keys across DST, including the full v2 shape', () => {
  expect(sleep({})).toMatchObject({
    at: '2026-03-29T00:45:00Z',
    end: '2026-03-29T01:15:00Z',
    value: 1800,
    stage: 'Core',
  })
  expect(sleep({ date: undefined, start: undefined, end: undefined })).toEqual(sleep({}))
  expect(sleep({ startDate: '2026-03-29 00:45:00 +0000' })).toEqual(sleep({}))
  for (const value of ['Awake', 'Asleep', 'In Bed', 'Core', 'REM', 'Deep', 'Unspecified'])
    expect(sleep({ value }).stage).toBe(value)
})
it('reports contradictory, incomplete or invalid sleep samples separately', () => {
  for (const [delta, reason] of [
    [{ startDate: end }, 'INCONSISTENT_INTERVAL'],
    [{ endDate: start }, 'INCONSISTENT_INTERVAL'],
    [{ end: undefined, endDate: undefined }, 'SLEEP_TIME'],
    [{ end: start, endDate: start }, 'INVALID_SLEEP'],
    [{ qty: 1 }, 'SLEEP_DURATION'],
    [{ value: 'unknown' }, 'SLEEP_STAGE'],
    [{ totalSleep: 1 }, 'UNSUPPORTED_SLEEP_SUMMARY'],
    [{ source: '' }, 'SOURCE_MISSING'],
  ] as const)
    expect(() => sleep(delta)).toThrow(reason)
})
it('skips empty series without fabricating readings and rejects malformed series', () => {
  const parse = (...metrics: unknown[]) => parseHealthExport({ data: { metrics } }, config)
  const lean = { name: 'lean_body_mass', units: 'lbs', data: [{ date: start, qty: 100, source }] }
  const empty = { name: 'vo2_max', data: [] }
  const result = parse(empty, lean)
  expect(result).toHaveLength(1)
  expect(result[0].unit).toBe('kg')
  expect(result[0].value).toBeCloseTo(45.359237)
  expect(() => parse(empty)).toThrow('EMPTY_EXPORT')
  expect(() => parse(lean, { ...empty, data: null })).toThrow('INVALID_METRIC')
  expect(() => parse({ ...lean, units: '%' })).toThrow('LEAN_MASS_UNIT')
  expect(() => parse({ ...lean, name: 'vo2_max' })).toThrow('VO2_UNIT')
  expect(() => parse({ ...lean, data: [null] })).toThrow('INVALID_SAMPLE')
})
it('keeps v2 workout source and ID checks, separates speed and optional series', () => {
  const workout = {
    start,
    end,
    id: '00000000-0000-4000-8000-000000000022',
    source: { name: source },
    duration: 1800,
    name: 'Running',
  }
  const parse = (overrides: Record<string, unknown>) =>
    parseHealthExport({ data: { workouts: [{ ...workout, ...overrides }] } }, config)
  expect(parse({ activeEnergy: [], distance: null })).toHaveLength(1)
  expect(parse({ speed: { qty: 36, units: 'km/hr' } })[1]).toMatchObject({ value: 10, unit: 'm/s' })
  expect(
    parse({ avgSpeed: { qty: 18, units: 'km/h' }, speed: { qty: 36, units: 'km/hr' } }),
  ).toHaveLength(2)
  expect(() => parse({ id: 'invalid' })).toThrow('INVALID_WORKOUT_ID')
  expect(() => parse({ source: undefined })).toThrow('SOURCE_MISSING')
  expect(() => parse({ duration: 2000 })).toThrow('INVALID_DURATION')
  expect(() => parse({ distance: { qty: 1, units: ['km'] } })).toThrow('INVALID_WORKOUT_QUANTITY')
  expect(() =>
    parse({ heartRateData: [{ source: 'Other', date: start, qty: 100, units: 'count/min' }] }),
  ).toThrow('SOURCE_NOT_SELECTED')
})
