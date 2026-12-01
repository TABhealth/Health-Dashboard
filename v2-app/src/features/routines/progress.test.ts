import { describe, expect, it } from 'vitest'
import { periodBounds, progressForPeriod, progressForWeeklyTarget } from './progress'
import type { Activity } from './engine'

const activity = (id: string, status: Activity['status'], date: string): Activity => ({
  id,
  routineId: 'r',
  versionId: 'v',
  date,
  title: 'Synthetisch',
  category: 'Test',
  durationMinutes: null,
  localTime: null,
  dayPeriod: null,
  status,
  movedTo: null,
  exception: null,
})

describe('Fortschritt', () => {
  it('bestimmt lokale Grenzen mit Jahreswechsel und Schaltjahr', () => {
    expect(periodBounds('2025-01-01', 'week', 1)).toEqual({
      start: '2024-12-30',
      end: '2025-01-05',
    })
    expect(periodBounds('2024-02-15', 'month', 1)).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
    })
    expect(periodBounds('2024-02-15', 'year', 1)).toEqual({
      start: '2024-01-01',
      end: '2024-12-31',
    })
  })
  it('zählt erledigt, übersprungen, offen und ausgesetzt ohne zukünftige Tage', () => {
    const data = [
      activity('1', 'completed', '2024-02-01'),
      activity('2', 'skipped', '2024-02-02'),
      activity('3', 'paused', '2024-02-03'),
      activity('4', 'planned', '2024-02-04'),
      activity('5', 'planned', '2024-02-10'),
    ]
    expect(
      progressForPeriod(data, {
        date: '2024-02-05',
        today: '2024-02-05',
        period: 'month',
        weekStartsOn: 1,
        category: 'Test',
      }),
    ).toEqual({ planned: 3, completed: 1, skipped: 1, paused: 1, open: 1, ratio: 1 / 3 })
    expect(
      progressForPeriod(data, {
        date: '2024-02-05',
        today: '2024-02-05',
        period: 'month',
        weekStartsOn: 1,
        routineId: 'other',
      }).ratio,
    ).toBeNull()
  })
  it('zählt eine verschobene Aktivität nur am Zieldatum und pausierte Wochen nicht', () => {
    const moved = { ...activity('1', 'moved', '2024-02-01'), movedTo: '2024-02-02' }
    expect(
      progressForPeriod([moved], {
        date: '2024-02-01',
        today: '2024-02-02',
        period: 'day',
        weekStartsOn: 1,
      }).ratio,
    ).toBeNull()
    expect(
      progressForPeriod([moved], {
        date: '2024-02-02',
        today: '2024-02-02',
        period: 'day',
        weekStartsOn: 1,
      }).open,
    ).toBe(1)
    expect(progressForWeeklyTarget(null, [], 1, '2024-02-02')).toBeNull()
  })
})
