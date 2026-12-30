import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Button, ProgressBar } from '../../components/ui'
import { fmt, doseLabel, summary, type Entry } from './model'
export function Checklist({
  entries,
  date,
  compact = false,
  stacked = false,
  refresh,
}: {
  entries: Entry[]
  date: string
  compact?: boolean
  stacked?: boolean
  refresh: (message: string) => void
}) {
  const { client } = useAuth()
  const [busy, wait] = useState(false)
  const { taken } = summary(entries)
  async function mark({ plan, event }: Entry, status: string) {
    if (busy) return
    wait(true)

    try {
      const result = await client.from('supplement_intakes').insert({
        supplement_id: plan.supplement_id,
        version: plan.revision,
        revision: (event?.revision ?? 0) + 1,
        local_date: date,
        status,
      })
      refresh(result.error ? 'Eintrag nicht bestätigt. Bitte aktuellen Stand prüfen.' : '')
    } catch {
      refresh('Verbindung fehlgeschlagen. Bitte aktuellen Stand prüfen.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="space-y-2">
      <ProgressBar
        label={taken + ' von ' + entries.length + ' eingenommen'}
        value={taken}
        max={entries.length}
      />

      {entries.map((item) => {
        const { plan: p, event } = item
        const skipped = event?.status === 'skipped'
        return (
          <div
            key={p.supplement_id}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"
          >
            <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                aria-label={p.name + ' eingenommen'}
                disabled={busy}
                checked={event?.status === 'taken'}
                onChange={(e) => void mark(item, e.target.checked ? 'taken' : 'open')}
              />
              <span className="min-w-0 break-words">
                {stacked ? (
                  <>
                    <span className="block font-normal">{p.name}</span>
                    <span className="block text-muted dash-dose">
                      {compact ? fmt(p.amount) + ' ' + p.form : doseLabel(p)}
                    </span>
                  </>
                ) : (
                  <>
                    <strong>{p.name}</strong> · {fmt(p.amount)} {p.form}
                  </>
                )}
                {!compact && (
                  <span className="block text-sm text-muted">
                    {p.ingredients
                      .map((i) => i.name + ' ' + fmt(i.dose) + ' ' + i.unit)
                      .join(' · ')}
                  </span>
                )}
                {skipped && <span className="block text-sm">Ausgelassen</span>}
              </span>
            </label>
            {!compact && event?.status !== 'taken' && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void mark(item, skipped ? 'open' : 'skipped')}
              >
                {skipped ? 'Zurücksetzen' : 'Auslassen'}
              </Button>
            )}
          </div>
        )
      })}
    </div>
  )
}
