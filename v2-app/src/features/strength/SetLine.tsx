import { useState } from 'react'
import type { Tables, TablesUpdate } from '../../lib/database.types'
type Row = Tables<'strength_sets'>
export function SetLine({
  row,
  previous,
  index,
  timed,
  commit,
}: {
  previous?: Row
  row: Row
  index: number
  timed: boolean
  commit: (patch: TablesUpdate<'strength_sets'>) => Promise<void>
}) {
  const [draft, setDraft] = useState<Partial<Record<'kg' | 'reps' | 'seconds', string>>>({})
  const [error, fail] = useState('')
  function field(key: 'kg' | 'reps' | 'seconds') {
    const value = draft[key] ?? row[key]?.toString() ?? ''
    return (
      <input
        aria-label={
          key === 'kg'
            ? 'Gewicht in kg'
            : key === 'reps'
              ? 'Wiederholungen'
              : 'Haltedauer in Sekunden'
        }
        inputMode={key === 'kg' ? 'decimal' : 'numeric'}
        value={value}
        className="w-full min-w-0 rounded-lg border border-current/20 bg-transparent px-2 py-3 text-center tabular-nums"
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
        onBlur={async () => {
          const normalized = value.trim().replace(',', '.')
          const number = normalized === '' ? null : Number(normalized)
          if (
            number !== null &&
            (!Number.isFinite(number) || number < 0 || (key !== 'kg' && !Number.isInteger(number)))
          ) {
            fail('Bitte eine gültige positive Zahl eingeben.')
            return
          }
          setDraft({ ...draft, [key]: undefined })
          if (number === row[key]) return
          fail('')
          await commit({ [key]: number })
        }}
      />
    )
  }
  return (
    <div className="lift-fields" data-done={row.done}>
      <div className="lift-columns">
        <span className="text-center text-sm">{index + 1}</span>
        <button
          type="button"
          className="text-center text-xs opacity-65"
          aria-label="Vorherige Leistung übernehmen"
          disabled={!previous}
          onClick={() => {
            if (previous) {
              setDraft({})
              void commit({ kg: previous.kg, reps: previous.reps, seconds: previous.seconds })
            }
          }}
        >
          {previous
            ? timed
              ? String(previous.seconds ?? '–') + ' s'
              : String(previous.kg ?? '–') + ' × ' + String(previous.reps ?? '–')
            : '–'}
        </button>
        {timed ? (
          <>
            <span className="text-center text-sm">Zeit</span>
            {field('seconds')}
          </>
        ) : (
          <>
            {field('kg')}
            {field('reps')}
          </>
        )}
        <label className="lift-check">
          <input
            type="checkbox"
            aria-label="Satz abgeschlossen"
            checked={row.done}
            onChange={() => void commit({ done: !row.done })}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
