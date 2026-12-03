import {
  bmi,
  currentMeasurements,
  decimal,
  localInput,
  localInstant,
  parseMetrics,
  type BodySettings,
  type Measurement,
} from './model'

const m = (revision = 1, deleted = false) =>
  ({
    measurement_id: 'synthetic',
    revision,
    is_deleted: deleted,
    measured_at: '2026-03-01T10:00:00Z',
    body_measurement_values: [{ metric_code: 'weight', value: 81 }],
  }) as Measurement
it('verarbeitet deutsche Dezimalwerte und unterscheidet fehlend von null', () => {
  expect(decimal('81,25')).toBe(81.25)
  expect(decimal('')).toBeNull()
  expect(parseMetrics({ weight: '81,25', body_fat_percent: '0' }, {})).toHaveLength(2)
  expect(parseMetrics({ weight: '81,25' }, {})).toHaveLength(1)
})
it.each(['1.000,5', 'NaN', 'Infinity', '-1', '1,12345', '1e2'])(
  'weist ungültige Zahl %s zurück',
  (v) => expect(() => decimal(v)).toThrow(),
)
it('weist fehlendes Gewicht und Prozentwerte außerhalb technischer Grenzen zurück', () => {
  expect(() => parseMetrics({}, {})).toThrow('Körpergewicht')
  expect(() => parseMetrics({ weight: '81', water_percent: '101' }, {})).toThrow()
  expect(() => parseMetrics({ weight: '0' }, {})).toThrow()
})
it('ordnet UTC dem tatsächlichen lokalen Tag zu und erhält mehrere Messungen pro Tag', () => {
  expect(localInstant('2026-07-02T00:15', 'Europe/Berlin')).toBe('2026-07-01T22:15:00Z')
  expect(localInput('2026-07-01T22:15:00Z', 'Europe/Berlin')).toBe('2026-07-02T00:15')
  expect(currentMeasurements([m(), { ...m(), measurement_id: 'second' }])).toHaveLength(2)
})
it('lehnt Zeitlücken und mehrdeutige lokale DST-Zeiten ab', () => {
  expect(() => localInstant('2026-03-29T02:30', 'Europe/Berlin')).toThrow()
  expect(() => localInstant('2026-10-25T02:30', 'Europe/Berlin')).toThrow()
})
it('berechnet BMI nur mit zum Messzeitpunkt gültiger Körpergröße', () => {
  const history = [
    { revision: 1, height_cm: 180, height_valid_from: '2026-01-01T00:00:00Z' },
    { revision: 2, height_cm: 190, height_valid_from: '2026-04-01T00:00:00Z' },
  ] as BodySettings[]
  expect(bmi(m(), history)).toBeCloseTo(25)
  expect(bmi(m(), [])).toBeNull()
  expect(bmi(m(), [history[1]])).toBeNull()
  expect(
    bmi(m(), [
      ...history,
      { revision: 3, height_cm: null, height_valid_from: '2026-02-01T00:00:00Z' } as BodySettings,
    ]),
  ).toBeNull()
})
it('zeigt nur letzte Revisionen und blendet gelöschte Messungen aus', () => {
  expect(currentMeasurements([m(), m(2)])[0].revision).toBe(2)
  expect(currentMeasurements([m(), m(2, true)])).toEqual([])
})
