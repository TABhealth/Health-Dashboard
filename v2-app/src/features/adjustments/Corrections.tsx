import { duration } from '../../lib/duration'
import { useState } from 'react'
import { Button, Input, Select } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { stages } from '../apple-health/model'
import { valid, type Point } from './model'
export function Corrections({ points, reload }: { points: Point[]; reload: () => void }) {
  const { client, session } = useAuth()
  const days = [...new Set(points.map((x) => x.day))].sort().reverse()
  const [selected, select] = useState(''),
    [item, pick] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const day = days.includes(selected) ? selected : days[0]
  const rows = points.filter((p) => p.day === day)
  const p = rows.find((x) => x.item === item) ?? rows[0]
  if (!p || !session) return null
  const last = p.history[0]
  const active = last?.original === p.value ? last.replacement : null
  const display = (v: string) =>
    p.section === 'schlaf' && p.unit === 'hr'
      ? duration(Number(v) * 60)
      : p.unit === 'Phase'
        ? stages[v]
        : v.replace('.', ',') + ' ' + p.unit
  async function save(v: string | null) {
    if (!session || busy) return
    if (v !== null && !valid(p, v)) {
      fail('Bitte einen gültigen Wert in der angezeigten Einheit eingeben.')
      return
    }
    wait(true)
    fail('')
    try {
      const result = await client
        .from('measurement_adjustments')
        .insert({
          domain: p.domain,
          local_date: day,
          item: p.item,
          original: p.value,
          revision: (last?.revision ?? 0) + 1,
          replacement: v,
        })
        .setHeader('Authorization', 'Bearer ' + session.access_token)
      if (result.error) {
        if (['40001', '23505'].includes(result.error.code)) {
          window.alert('Inzwischen geändert. Aktueller Stand wird geladen.')
          reload()
          return
        }
        throw Error()
      }
      reload()
    } catch {
      fail('Korrektur nicht gespeichert. Bitte erneut versuchen.')
    } finally {
      wait(false)
    }
  }
  return (
    <details className="mt-2 border-t border-line">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-primary">
        Importwerte korrigieren
        {points.some((x) => x.history[0]?.replacement) ? ' · bearbeitet' : ''}
      </summary>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {days.length > 1 && (
          <label>
            Tag
            <Select
              value={day}
              onChange={(e) => {
                select(e.target.value)
                pick('')
                fail('')
              }}
            >
              {days.map((d) => (
                <option key={d} value={d}>
                  {d.split('-').reverse().join('.')}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label>
          Importmesswert
          <Select
            value={p.item}
            onChange={(e) => {
              pick(e.target.value)
              fail('')
            }}
          >
            {rows.map((x) => (
              <option key={x.item} value={x.item}>
                {x.label} · {x.source}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <p className="my-2 text-sm text-muted">
        Original · {display(p.value)} · {p.source}
      </p>
      {last?.replacement && last.original !== p.value && (
        <p role="status">Import geändert. Es gilt der neue Originalwert.</p>
      )}
      <form
        key={JSON.stringify([day, p.item, p.value, last?.revision])}
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save(String(new FormData(e.currentTarget).get('value')).trim().replace(',', '.'))
        }}
      >
        <label className="min-w-0">
          Korrektur ({p.unit})
          {p.unit === 'Phase' ? (
            <Select name="value" defaultValue={active ?? p.value}>
              {Object.entries(stages).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              name="value"
              required
              inputMode="decimal"
              defaultValue={(active ?? p.value).replace('.', ',')}
            />
          )}
        </label>
        <Button disabled={busy}>Korrektur speichern</Button>
        {last?.replacement && (
          <Button disabled={busy} type="button" variant="secondary" onClick={() => void save(null)}>
            Original wiederherstellen
          </Button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {p.history.map((r) => (
        <p className="mt-2 text-sm" key={r.revision}>
          {new Date(r.created_at).toLocaleString('de-DE')} · {display(r.original)} →{' '}
          {r.replacement ? display(r.replacement) : 'Original'}
        </p>
      ))}
    </details>
  )
}
