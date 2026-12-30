import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Ellipsis, X, ChevronDown, Pencil } from 'lucide-react'
import type { Tables } from '../../lib/database.types'
import { Card } from '../../components/ui'

export function Actions({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const outside = (e: Event) => {
      const el = ref.current
      if (el?.open && !el.contains(e.target as Node)) el.open = false
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [])
  return (
    <details
      ref={ref}
      className="lift-menu"

      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.currentTarget.open = false
          e.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      <summary aria-label={label}>
        <Ellipsis size={20} />
      </summary>
      <div
        onClick={() => {
          if (ref.current) ref.current.open = false
        }}
      >
        {children}
      </div>
    </details>
  )
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog className="lift-sheet" aria-label={title} ref={dialog} onCancel={close}>
      <div className="lift-row">
        <h2>{title}</h2>
        <button aria-label="Schließen" className="lift-icon" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
type Session = Tables<'strength_sessions'>
type Row = Tables<'strength_sets'>
export function History({
  sessions,
  rows,
  open,
  edit,
  latest,
}: {
  sessions: Session[]
  rows: Row[]
  open: (s: Session) => void
  edit: (s: Session) => void
  latest: boolean
}) {
  const [expanded, toggle] = useState('')
  return (
    <Card className="lift-list">
      <h2>{latest ? 'Letztes Training' : 'Abgeschlossene Trainings'}</h2>
      {!sessions.length && <p>Noch kein Training abgeschlossen.</p>}
      {sessions.map((s) => {
        const sets = rows.filter((r) => r.session_id === s.id && r.done)
        const weighted = sets.filter((r) => r.kg !== null && r.reps !== null)
        return (
          <div key={s.id}>
            <div className="lift-row">
              <button
                className="lift-history"
                aria-expanded={expanded === s.id}
                onClick={() => toggle(expanded === s.id ? '' : s.id)}
              >
                <ChevronDown size={17} />
                <span>
                  <strong>{s.title}</strong>
                  <small>
                    {new Date(s.started_at).toLocaleDateString('de-DE', { timeZone: s.timezone })} ·{' '}
                    {Math.floor(s.elapsed_seconds / 60)} min{' '}
                    {s.elapsed_seconds % 60 ? (s.elapsed_seconds % 60) + ' s' : ''}
                    {s.calories_kcal != null &&
                      ' · ' + s.calories_kcal.toLocaleString('de-DE') + ' kcal'}
                  </small>
                </span>
                <span>
                  {sets.length} Sätze ·{' '}
                  {weighted.length
                    ? weighted.reduce((a, r) => a + r.kg! * r.reps!, 0).toLocaleString('de-DE') +
                      ' kg'
                    : '—'}
                </span>
              </button>
              <button
                className="lift-icon"
                aria-label={s.title + ' bearbeiten'}
                onClick={() => edit(s)}
              >
                <Pencil size={17} />
              </button>
            </div>
            {expanded === s.id && (
              <div className="lift-stack">
                {[...new Set(sets.map((r) => r.exercise))].map((name) => (
                  <div key={name}>
                    <strong>{name}</strong>
                    <small>
                      {sets
                        .filter((r) => r.exercise === name)
                        .map((r) =>
                          r.seconds != null
                            ? r.seconds + ' s'
                            : (r.kg != null ? r.kg.toLocaleString('de-DE') + ' kg × ' : '') +
                              (r.reps ?? '—') +
                              ' Wdh.',
                        )
                        .join(' · ')}
                    </small>
                  </div>
                ))}
                <button className="lift-link" onClick={() => open(s)}>
                  Training öffnen
                </button>
              </div>
            )}
          </div>
        )
      })}
    </Card>
  )
}
