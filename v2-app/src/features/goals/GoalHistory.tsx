import { duration } from '../../lib/duration'
import type { useGoalHistory } from './history'
const labels: Record<string, string> = {
  kcal: 'Energie (kcal)',
  ml: 'Flüssigkeit (ml)',
  protein: 'Protein (g)',
  carbs: 'Kohlenhydrate (g)',
  sugar: 'Zucker (g)',
  fat: 'Fett (g)',
  fibre: 'Ballaststoffe (g)',
  daily_steps: 'Schritte',
  weekly_minutes: 'Training (min/Woche)',
  sleep_minutes: 'Schlaf',
  weekly: 'Einheiten/Woche',
  yearly: 'Einheiten/Jahr',
}
export function GoalHistory({ result }: { result: ReturnType<typeof useGoalHistory> }) {
  if (!result) return null
  if (result.failed) return <p role="alert">Zielverlauf nicht verfügbar.</p>
  if (!result.rows.length) return null
  return (
    <details className="mt-3 border-t border-line">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Zielverlauf</summary>
      {[...result.rows].reverse().map((r) => (
        <div key={r.changed_at} className="border-t border-line py-2 text-sm">
          <strong>{new Date(r.changed_at).toLocaleString('de-DE')}</strong>
          {Object.entries(r.current_values as Record<string, number | null>).map(([key, v]) => {
            const old = (r.previous as Record<string, number | null> | null)?.[key]
            return (
              (old ?? null) !== v && (
                <p key={key}>
                  {labels[key] ?? key} · {key === 'sleep_minutes' ? duration(old) : (old ?? '—')} →{' '}
                  {key === 'sleep_minutes' ? duration(v) : (v ?? '—')}
                </p>
              )
            )
          })}
        </div>
      ))}
    </details>
  )
}
