// Explicit test fixture only. Never imported by application UI or production services.
import type { BodySettings, BodySnapshot, Measurement } from '../model.ts'
import { currentMeasurements } from '../model.ts'
import { addDays } from './prepare.ts'

export function syntheticMeasurement(
  day: string,
  index = 1,
  value = 80,
  time = '07:00',
  extra = true,
): Measurement {
  const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
  const measured_at = `${day}T${time}:00Z`
  return {
    id,
    measurement_id: id,
    user_id: '00000000-0000-4000-8000-000000000000',
    revision: 1,
    client_request_id: id,
    measured_at,
    local_date: day,
    timezone: 'UTC',
    source: 'manual',
    notes: null,
    device: null,
    external_id: null,
    imported_at: null,
    is_deleted: false,
    created_at: measured_at,
    updated_at: measured_at,
    body_measurement_values: [
      {
        version_id: id,
        user_id: '00000000-0000-4000-8000-000000000000',
        metric_code: 'weight',
        unit: 'kg',
        value: Math.round(value * 10000) / 10000,
        value_kind: 'measured',
      },
      ...(extra
        ? [
            {
              version_id: id,
              user_id: '00000000-0000-4000-8000-000000000000',
              metric_code: 'body_fat_percent',
              unit: '%',
              value: Math.round((18 + Math.sin(index / 6) * 0.2) * 10000) / 10000,
              value_kind: 'estimated',
            },
          ]
        : []),
    ],
  }
}
export function syntheticGoal(overrides: Partial<BodySettings> = {}): BodySettings {
  return {
    id: '10000000-0000-4000-8000-000000000000',
    user_id: '00000000-0000-4000-8000-000000000000',
    client_request_id: '10000000-0000-4000-8000-000000000001',
    revision: 1,
    height_cm: 180,
    height_valid_from: '2020-01-01T00:00:00Z',
    target_weight_kg: 88,
    baseline_weight_kg: 80,
    start_date: '2026-01-01',
    target_date: '2026-12-31',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}
export function syntheticHistory(start = '2026-01-01', days = 120, slope = 0.025): BodySnapshot {
  const versions: Measurement[] = []
  for (let i = 0; i < days; i++) {
    if (i % 11 === 5 || i % 11 === 6) continue
    const day = addDays(start, i)
    versions.push(
      syntheticMeasurement(
        day,
        i * 2 + 1,
        80 + slope * i + Math.sin(i / 3) * 0.1,
        '07:00',
        i % 4 !== 0,
      ),
    )
    if (i % 5 === 0)
      versions.push(syntheticMeasurement(day, i * 2 + 2, 80 + slope * i + 0.8, '18:00'))
  }
  return {
    versions,
    current: currentMeasurements(versions),
    settings: [syntheticGoal({ start_date: start, created_at: `${start}T00:00:00Z` })],
  }
}
