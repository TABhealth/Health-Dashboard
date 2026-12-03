import type { BodySettings } from '../model.ts'
import { addDays, dayInZone, dayNumber, type Observation } from './prepare.ts'
import { regression } from './statistics.ts'

export function goalAt(
  settings: BodySettings[],
  day: string,
  zone: string,
): BodySettings | undefined {
  return [...settings]
    .filter((s) => dayInZone(s.created_at, zone) <= day)
    .sort((a, b) => b.revision - a.revision)[0]
}
export function goalPath(goal: BodySettings | undefined, day: string): number | null {
  if (
    !goal ||
    goal.target_weight_kg === null ||
    goal.baseline_weight_kg === null ||
    !goal.start_date ||
    day < goal.start_date
  )
    return null
  if (!goal.target_date) return null
  const duration = dayNumber(goal.target_date) - dayNumber(goal.start_date)
  if (duration === 0) return goal.target_weight_kg
  const progress = Math.min(
    1,
    Math.max(0, (dayNumber(day) - dayNumber(goal.start_date)) / duration),
  )
  return goal.baseline_weight_kg + (goal.target_weight_kg - goal.baseline_weight_kg) * progress
}
export function goalProgress(
  goal: BodySettings | undefined,
  day: string,
  current: number | null,
  trend: boolean,
) {
  if (
    !goal ||
    goal.target_weight_kg === null ||
    goal.baseline_weight_kg === null ||
    !goal.start_date
  )
    return null
  const total = goal.target_weight_kg - goal.baseline_weight_kg,
    maintenance = Math.abs(total) < 1e-9
  const started = day >= goal.start_date
  const changed = current === null ? null : current - goal.baseline_weight_kg
  const reached =
    started &&
    current !== null &&
    !maintenance &&
    (total > 0 ? current >= goal.target_weight_kg : current <= goal.target_weight_kg)
  const remaining = goal.target_date ? dayNumber(goal.target_date) - dayNumber(day) : null
  const path = goalPath(goal, day)
  return {
    goal,
    current,
    trend,
    maintenance,
    started,
    reached,
    changed,
    remaining,
    remainingWeight: current === null ? null : goal.target_weight_kg - current,
    percent:
      !started || changed === null || maintenance
        ? null
        : Math.min(100, Math.max(0, (changed / total) * 100)),
    requiredWeekly:
      remaining !== null && remaining > 0 && current !== null && started && !reached
        ? ((goal.target_weight_kg - current) / remaining) * 7
        : null,
    deviation: path !== null && current !== null ? current - path : null,
    path,
  }
}
export function forecast(
  points: Observation[],
  goal: BodySettings | undefined,
  day: string,
  current: number | null,
) {
  const recent = points.filter(
    (p) =>
      p.day >= addDays(day, -89) && p.day <= day && (!goal?.start_date || p.day >= goal.start_date),
  )
  const fit = regression(recent)
  const fail = (reason: string) => ({ date: null as string | null, reason, fit })
  if (!goal || goal.target_weight_kg === null || goal.baseline_weight_kg === null)
    return fail('Bitte zuerst ein individuelles Gewichtsziel einrichten.')
  if (goal.target_weight_kg === goal.baseline_weight_kg)
    return fail('Bei Gewichtserhaltung wird kein Zieldatum prognostiziert.')
  if (current === null) return fail('Es fehlt ein aktueller Gewichtswert.')
  const direction = Math.sign(goal.target_weight_kg - goal.baseline_weight_kg)
  if (direction * (current - goal.target_weight_kg) >= 0)
    return fail('Das konfigurierte Gewichtsziel ist bereits erreicht.')
  if (recent.length < 14 || !fit || fit.span < 28)
    return fail('Mindestens 14 Messtage über mindestens 28 Kalendertage erforderlich.')
  if (dayNumber(day) - dayNumber(recent[recent.length - 1].day) > 7)
    return fail('Die letzte Tagesmessung ist älter als sieben Tage.')
  if (direction * fit.slope <= 0)
    return fail('Die beobachtete Entwicklung zeigt derzeit nicht in Richtung des Ziels.')
  if (
    Math.abs(fit.slope) < 0.002 ||
    Math.abs(fit.slope) > 0.5 ||
    fit.r2 < 0.2 ||
    Math.abs(fit.slope) < 2 * fit.slopeError
  )
    return fail(
      'Die beobachtete Entwicklung ist für eine stabile Prognose zu schwach oder zu unregelmäßig.',
    )
  const split = Math.floor(recent.length / 2),
    first = regression(recent.slice(0, split)),
    last = regression(recent.slice(split))
  if (
    !first ||
    !last ||
    direction * first.slope <= 0 ||
    direction * last.slope <= 0 ||
    Math.max(Math.abs(first.slope), Math.abs(last.slope)) >
      3 * Math.min(Math.abs(first.slope), Math.abs(last.slope))
  )
    return fail(
      'Die Entwicklung unterscheidet sich zu stark zwischen den beiden Beobachtungshälften.',
    )
  const days = (goal.target_weight_kg - current) / fit.slope
  if (!Number.isFinite(days) || days <= 0 || days > 730)
    return fail('Eine sinnvolle Schätzung innerhalb von zwei Jahren ist nicht möglich.')
  const date = addDays(day, Math.ceil(days))
  return {
    date,
    fit,
    reason:
      'Bedingte lineare Schätzung bei Fortsetzung der beobachteten Entwicklung; keine Zusage und keine medizinische Empfehlung.',
  }
}
