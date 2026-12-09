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
  const [kg, weight] = useState(row.kg?.toString() ?? '')
  const [reps, count] = useState(row.reps?.toString() ?? '')
  const [seconds, duration] = useState(row.seconds?.toString() ?? '')
  const [error, fail] = useState('')
  function field(value: string, set: (v: string) => void, key: 'kg' | 'reps' | 'seconds') {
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
        onChange={(e) => set(e.target.value)}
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
          if (number === row[key]) return
          fail('')
          await commit({ [key]: number })
        }}
      />
    )
  }
  return (
    <div className={'rounded-xl p-2 ' + (row.done ? 'bg-emerald-500/15' : 'bg-current/5')}>
      <div className="grid grid-cols-[2rem_1fr_1fr_1fr_2.75rem] items-center gap-2">
        <span className="text-center text-sm">{index + 1}</span>
        <button
          type="button"
          className="text-center text-xs opacity-65"
          aria-label="Vorherige Leistung übernehmen"
          disabled={!previous}
          onClick={() => {
            if (previous) {
              weight(previous.kg?.toString() ?? '')
              count(previous.reps?.toString() ?? '')
              duration(previous.seconds?.toString() ?? '')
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
            {field(seconds, duration, 'seconds')}
          </>
        ) : (
          <>
            {field(kg, weight, 'kg')}
            {field(reps, count, 'reps')}
          </>
        )}
        <input
          type="checkbox"
          aria-label="Satz abgeschlossen"
          checked={row.done}
          className="h-7 w-7 accent-emerald-600"
          onChange={() => void commit({ done: !row.done })}
        />
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
