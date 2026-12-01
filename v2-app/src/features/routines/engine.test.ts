import { describe, expect, it } from 'vitest'
import {
  calculatePlan,
  calculateProgress,
  calculateWeeklyTargetProgress,
  resolveLocalTime,
  type RoutineVersion,
} from './engine'

const version = (
  recurrence: RoutineVersion['recurrence'],
  overrides: Partial<RoutineVersion> = {},
): RoutineVersion => ({
  id: 'synthetic-v1',
  routineId: 'synthetic-r1',
  effectiveFrom: '2024-01-31',
  endDate: null,
  title: 'Synthetische Routine',
  category: 'Test',
  durationMinutes: 10,
  localTime: null,
  dayPeriod: null,
  recurrence,
  ...overrides,
})
const plan = (versions: RoutineVersion[], start: string, end: string) =>
  calculatePlan({ start, end, weekStartsOn: 1, versions, exceptions: [], tasks: [] })

it('bewertet Wochenziele anhand tatsächlicher eindeutiger Erfüllungen', () => {
  const target = {
    routineId: 'r',
    versionId: 'v',
    weekStart: '2026-12-28',
    target: 3,
    category: 'Test',
  }
  const completions = [
    { id: 'a', routineId: 'r', date: '2026-12-29' },
    { id: 'b', routineId: 'r', date: '2027-01-01' },
    { id: 'future', routineId: 'r', date: '2027-01-03' },
  ]
  expect(calculateWeeklyTargetProgress(target, completions, 1, '2027-01-01')).toMatchObject({
    planned: 3,
    completed: 2,
    open: 1,
    ratio: 2 / 3,
  })
  expect(() =>
    calculateWeeklyTargetProgress(target, [completions[0], completions[0]], 1, '2027-01-01'),
  ).toThrow()
})

describe('deterministische lokale Routineplanung', () => {
  it('begrenzt Zeiträume und prüft Versionen', () => {
    expect(() => plan([version({ kind: 'daily' })], '2024-02-02', '2024-02-01')).toThrow()
    expect(() =>
      plan([version({ kind: 'daily' }), version({ kind: 'daily' })], '2024-01-01', '2024-02-01'),
    ).toThrow()
  })
  it('berechnet tägliche und Wochentagsregeln inklusive Beginn und Ende', () => {
    expect(
      plan(
        [version({ kind: 'daily' }, { endDate: '2024-02-02' })],
        '2024-01-30',
        '2024-02-03',
      ).activities.map((x) => x.date),
    ).toEqual(['2024-01-31', '2024-02-01', '2024-02-02'])
    expect(
      plan(
        [version({ kind: 'weekdays', weekdays: [1, 5] })],
        '2024-02-01',
        '2024-02-07',
      ).activities.map((x) => x.date),
    ).toEqual(['2024-02-02', '2024-02-05'])
  })
  it('berechnet Tages- und Wochenintervalle', () => {
    expect(
      plan(
        [version({ kind: 'interval_days', interval: 3 })],
        '2024-01-31',
        '2024-02-07',
      ).activities.map((x) => x.date),
    ).toEqual(['2024-01-31', '2024-02-03', '2024-02-06'])
    expect(
      plan(
        [version({ kind: 'interval_weeks', interval: 2 })],
        '2024-01-31',
        '2024-02-28',
      ).activities.map((x) => x.date),
    ).toEqual(['2024-01-31', '2024-02-14', '2024-02-28'])
  })
  it('verwendet Monatsende und stellt den ursprünglichen Tag wieder her', () => {
    expect(
      plan([version({ kind: 'monthly', day: 31 })], '2024-01-31', '2024-04-30').activities.map(
        (x) => x.date,
      ),
    ).toEqual(['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30'])
    expect(
      plan([version({ kind: 'monthly', day: 31 })], '2025-02-01', '2025-03-31').activities.map(
        (x) => x.date,
      ),
    ).toEqual(['2025-02-28', '2025-03-31'])
  })
  it('erzeugt flexible Wochenziele ohne tägliche Verpflichtungen', () => {
    const result = plan([version({ kind: 'weekly_target', target: 3 })], '2024-02-05', '2024-02-11')
    expect(result.activities).toHaveLength(0)
    expect(result.weeklyTargets).toEqual([
      {
        routineId: 'synthetic-r1',
        versionId: 'synthetic-v1',
        weekStart: '2024-02-05',
        target: 3,
        category: 'Test',
      },
    ])
  })
  it('wertet vollständig pausierte Wochen nicht und behält bei Teilpausen das Wochenziel', () => {
    const base = {
      start: '2024-02-05',
      end: '2024-02-11',
      weekStartsOn: 1 as const,
      versions: [version({ kind: 'weekly_target', target: 3 })],
      tasks: [],
    }
    const pause = {
      routineId: 'synthetic-r1',
      startsOn: '2024-02-05',
      endsOn: '2024-02-11',
      kind: 'illness' as const,
    }
    expect(calculatePlan({ ...base, exceptions: [pause] }).weeklyTargets).toEqual([])
    expect(
      calculatePlan({ ...base, exceptions: [{ ...pause, endsOn: '2024-02-07' }] }).weeklyTargets[0]
        .target,
    ).toBe(3)
  })
  it('respektiert Versionen, Pausen, Ruhetage und einmalige Aufgaben', () => {
    const result = calculatePlan({
      start: '2024-02-01',
      end: '2024-02-04',
      weekStartsOn: 1,
      versions: [
        version({ kind: 'daily' }),
        version(
          { kind: 'daily' },
          { id: 'synthetic-v2', effectiveFrom: '2024-02-03', title: 'Neue Version' },
        ),
      ],
      exceptions: [
        { routineId: 'synthetic-r1', startsOn: '2024-02-01', endsOn: '2024-02-01', kind: 'rest' },
        {
          routineId: 'synthetic-r1',
          startsOn: '2024-02-02',
          endsOn: '2024-02-02',
          kind: 'illness',
        },
      ],
      tasks: [
        {
          id: 'synthetic-t1',
          title: 'Synthetische Aufgabe',
          category: 'Test',
          localDate: '2024-02-04',
        },
      ],
    })
    expect(result.activities.map((x) => [x.date, x.status, x.title])).toEqual([
      ['2024-02-02', 'paused', 'Synthetische Routine'],
      ['2024-02-03', 'planned', 'Neue Version'],
      ['2024-02-04', 'planned', 'Neue Version'],
      ['2024-02-04', 'planned', 'Synthetische Aufgabe'],
    ])
  })
  it('weist nicht existente und mehrdeutige Berliner Uhrzeiten zurück', () => {
    expect(() => resolveLocalTime('2024-03-31', '02:30', 'Europe/Berlin')).toThrow()
    expect(() => resolveLocalTime('2024-10-27', '02:30', 'Europe/Berlin')).toThrow()
    expect(resolveLocalTime('2024-03-31', '03:30', 'Europe/Berlin')).toBe('2024-03-31T01:30:00Z')
  })
  it('meldet DST-Probleme je Aktivität, ohne den gesamten Tagesplan abzubrechen', () => {
    for (const date of ['2024-03-31', '2024-10-27']) {
      const result = calculatePlan({
        start: date,
        end: date,
        weekStartsOn: 1,
        timezone: 'Europe/Berlin',
        versions: [
          version({ kind: 'daily' }, { localTime: '02:30' }),
          version({ kind: 'daily' }, { routineId: 'other', id: 'other-v', localTime: '04:00' }),
        ],
        exceptions: [],
        tasks: [],
      })
      expect(result.activities).toHaveLength(2)
      expect(
        result.activities.find((item) => item.routineId === 'synthetic-r1')?.timeResolution?.state,
      ).toBe('invalid_local_time')
      expect(
        result.activities.find((item) => item.routineId === 'other')?.timeResolution?.state,
      ).toBe('resolved')
    }
  })
  it.each([29, 30, 31])('kehrt nach Februar zum Monatstag %i zurück', (day) => {
    const dates = plan(
      [version({ kind: 'monthly', day })],
      '2025-02-01',
      '2025-03-31',
    ).activities.map((item) => item.date)
    expect(dates).toEqual(['2025-02-28', `2025-03-${day}`])
  })
  it('fasst ein Wochenziel über den Jahreswechsel zusammen', () => {
    const result = plan([version({ kind: 'weekly_target', target: 2 })], '2024-12-30', '2025-01-05')
    expect(result.weeklyTargets.map((item) => item.weekStart)).toEqual(['2024-12-30'])
  })
  it('unterscheidet pausierte, offene und zukünftige Aktivitäten', () => {
    const items = plan([version({ kind: 'daily' })], '2024-02-01', '2024-02-03').activities
    items[0].status = 'completed'
    items[1].status = 'paused'
    expect(
      calculateProgress(items, { start: '2024-02-01', end: '2024-02-03', today: '2024-02-02' }),
    ).toEqual({ planned: 1, completed: 1, skipped: 0, paused: 1, open: 0, ratio: 1 })
    expect(
      calculateProgress([], { start: '2024-02-01', end: '2024-02-03', today: '2024-02-02' }).ratio,
    ).toBeNull()
  })
})
