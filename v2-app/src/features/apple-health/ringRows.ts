import { dailyRows, type Report } from './model'
import type { Goals } from './useAppleReport'
export function ringRows(report: Report, day: string, goals?: Goals | null) {
  const rings = [
    {
      id: 'active_energy',
      label: 'Bewegen',
      unit: 'kcal',
      goal: goals?.move_kcal,
      color: 'var(--primary)',
    },
    {
      id: 'apple_exercise_time',
      label: 'Trainieren',
      unit: 'min',
      goal: goals?.exercise_minutes,
      color: 'var(--success)',
    },
    {
      id: 'apple_stand_hour',
      label: 'Stehen',
      unit: 'h',
      goal: goals?.stand_hours,
      color: '#6498c6',
    },
  ]
  return rings.map((row) => {
    const value = dailyRows(report, row.id).find((r) => r.day === day)?.total
    return { ...row, value, ratio: value != null && row.goal != null ? value / row.goal : null }
  })
}
