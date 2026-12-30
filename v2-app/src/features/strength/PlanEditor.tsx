import { useState } from 'react'
import { ChevronUp, ChevronDown, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import type { Tables } from '../../lib/database.types'
import { Sheet } from './TrainingParts'
type Line = Pick<
  Tables<'strength_template_sets'>,
  'exercise' | 'kg' | 'reps' | 'seconds' | 'kind' | 'side'
>
export type Plan = Tables<'strength_templates'> & {
  strength_template_sets: Tables<'strength_template_sets'>[]
}
export function PlanEditor({
  plan,
  library,
  close,
  refresh,
}: {
  plan?: Plan
  library: { name: string; modality: string }[]
  close: () => void
  refresh: () => void
}) {
  const { client } = useAuth()
  const [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const [rows, set] = useState(() =>
    (plan?.strength_template_sets ?? []).map(({ exercise, kg, reps, seconds, side, kind }) => ({
      exercise,
      kg,
      reps,
      seconds,
      side,
      kind,
      key: crypto.randomUUID(),
    })),
  )

  function add(name: string) {
    set([
      ...rows,
      {
        exercise: name,
        kind: 'normal',
        kg: null,
        reps: null,
        seconds: null,
        side: null,
        key: crypto.randomUUID(),
      },
    ])
  }
  function move(i: number, by: number) {
    const copy = [...rows]
    copy.splice(i + by, 0, ...copy.splice(i, 1))
    set(copy)
  }
  return (
    <Sheet title={plan ? 'Vorlage bearbeiten' : 'Neue Vorlage'} close={close}>
      <form
        className="lift-stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const name = String(fields.get('name')).trim()
          if (!name || !rows.length) return fail('Bitte Name und Übungen angeben.')
          const data = rows.map(({ key, ...row }) => {
            for (const field of ['kg', 'reps', 'seconds'] as const) {
              const raw = fields.get(key + field)
              if (typeof raw === 'string')
                row[field] = raw === '' ? null : Number(raw.replace(',', '.'))
            }
            return row
          })
          if (
            data.some((row) =>
              [row.kg, row.reps, row.seconds].some((v) => v != null && !Number.isFinite(v)),
            )
          )
            return fail('Ungültiger Satzwert.')
          setBusy(true)
          const r = await client.rpc('strength_save_plan', {
            p_name: name,
            p_previous: plan?.id,
            p_sets: data,
          })
          setBusy(false)
          if (r.error)
            fail(
              r.error.code === '40001'
                ? 'Vorlage wurde geändert. Bitte neu laden.'
                : 'Speichern fehlgeschlagen. Bitte Eingaben und Verbindung prüfen.',
            )
          else {
            close()
            refresh()
          }
        }}
      >
        <label>
          Vorlagenname
          <input name="name" required maxLength={150} defaultValue={plan?.name} />
        </label>
        {rows.map((r, i) => {
          const timed =
            library.find((e) => e.name === r.exercise)?.modality === 'timed' ||
            (r.seconds != null && r.reps == null && r.kg == null)
          const field = (
            key: keyof Pick<Line, 'kg' | 'reps' | 'seconds'>,
            label: string,
            max: number,
          ) => (
            <label>
              {label}
              <input
                type="number"
                step={key === 'kg' ? 'any' : 1}
                min={0}
                max={max}
                name={r.key + key}
                defaultValue={r[key] ?? ''}
                inputMode={key === 'kg' ? 'decimal' : 'numeric'}
              />
            </label>
          )
          return (
            <div key={r.key} className="lift-plan-line">
              <div>
                <strong>{r.exercise}</strong>
                <small>
                  Satz {rows.slice(0, i + 1).filter((x) => x.exercise === r.exercise).length}
                </small>
              </div>
              {timed ? (
                field('seconds', 'Sek.', 86400)
              ) : (
                <>
                  {field('kg', 'kg', 5000)}
                  {field('reps', 'Wdh.', 10000)}
                </>
              )}
              <div className="flex">
                <button
                  type="button"
                  aria-label="Satz hoch"
                  className="lift-icon"
                  disabled={!i}
                  onClick={() => move(i, -1)}
                >
                  <ChevronUp size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Satz runter"
                  className="lift-icon"
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ChevronDown size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Satz löschen"
                  className="lift-icon"
                  onClick={() => set(rows.filter((x) => x !== r))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          )
        })}
        <select aria-label="Übung für Vorlage" value="" onChange={(e) => add(e.target.value)}>
          <option value="" disabled>
            + Übung hinzufügen
          </option>
          {library.map((x) => (
            <option key={x.name}>{x.name}</option>
          ))}
        </select>
        {rows.length > 0 && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => add(rows[rows.length - 1].exercise)}
          >
            + Satz hinzufügen
          </Button>
        )}
        {error && <p role="alert">{error}</p>}
        <Button disabled={busy}>Vorlage speichern</Button>
      </form>
    </Sheet>
  )
}
