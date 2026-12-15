import type { Tables } from '../../lib/database.types'
import { stamp } from '../supplements/model'
type Version = Tables<'routine_versions'>
export const weekdays = [
  'Sonntag',
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
]
export function labelRule(rule: string, days: number[] = [], count = 1) {
  switch (rule) {
    case 'weekdays':
      return days.length
        ? 'Jeden ' + new Intl.ListFormat('de').format(days.map((d) => weekdays[d]))
        : 'Wochentage wählen'
    case 'interval_days':
      return count === 1 ? 'Täglich' : 'Alle ' + count + ' Tage'
    case 'interval_weeks':
      return count === 1 ? 'Wöchentlich' : 'Alle ' + count + ' Wochen'
    case 'weekly_target':
      return count + ' × pro Woche'
    case 'monthly':
      return 'Monatlich am ' + count + '.'
    case 'once':
      return 'Einmalig'
    default:
      return 'Täglich'
  }
}
export function describe(v: Version) {
  return v.effective_from === v.end_date
    ? 'Einmalig · ' + stamp(v.effective_from)
    : labelRule(
        v.recurrence_kind,
        v.weekdays ?? [],
        v.month_day ?? v.interval_count ?? v.weekly_target ?? 1,
      )
}
