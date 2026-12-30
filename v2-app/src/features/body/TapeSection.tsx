import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { BodyChart } from './analytics/BodyChart'
import { dayInZone, dayNumber, displayDay } from './analytics/prepare'
import { formatNumber } from './model'
import {
  createTapeService,
  parseCentimeters,
  tapePresets,
  type TapeEntry,
  type TapePoint,
} from './tapeService'

export function TapeSection({ owner, timezone }: { owner: string; timezone?: string }) {
  const { client } = useAuth()
  const service = useMemo(() => createTapeService(client, owner), [client, owner])
  const [point, setPoint] = useState('waist')
  const [points, setPoints] = useState<TapePoint[]>([])
  const [history, setHistory] = useState<{ point: string; rows: TapeEntry[] }>()
  const [routine, setRoutine] = useState<string | null>()
  const [editing, setEditing] = useState<TapeEntry>()
  const [form, setForm] = useState<'measurement' | 'point' | 'rename' | 'routine'>()
  const [entryId, setEntryId] = useState(() => crypto.randomUUID())
  const [visible, setVisible] = useState(12)
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const lock = useRef(false)
  const today = timezone ? dayInZone(new Date().toISOString(), timezone) : ''
  const custom = points.find((p) => p.id === point)
  const label = custom?.label ?? tapePresets[point as keyof typeof tapePresets] ?? 'Messpunkt'
  const rows = history?.point === point ? history.rows : undefined
  const first = rows?.[0],
    last = rows?.at(-1)
  useEffect(() => {
    let active = true
    void Promise.all([service.points(), service.routine()])
      .then(([list, id]) => {
        if (active) {
          setPoints(list)
          setRoutine(id)
        }
      })
      .catch(() => {
        if (active) setError('Messpunkte oder Routine konnten nicht geladen werden.')
      })
    return () => {
      active = false
    }
  }, [service, refresh])
  useEffect(() => {
    let active = true
    void service
      .history(point)
      .then((rows) => {
        if (active) setHistory({ point, rows })
      })
      .catch(() => {
        if (active) {
          setHistory(undefined)
          setError('Der Verlauf konnte nicht geladen werden.')
        }
      })
    return () => {
      active = false
    }
  }, [service, point, refresh])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const data = new FormData(event.currentTarget)
    lock.current = true
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      if (form === 'point' || form === 'rename') {
        const name = String(data.get('label') ?? '').trim()
        if (!name || name.length > 60)
          throw Error('Bitte einen Namen mit bis zu 60 Zeichen eingeben.')
        const item = await service.savePoint(name, form === 'rename' ? custom?.id : undefined)
        setPoint(item.id)
      } else if (form === 'routine') {
        await service.routine(Number(data.get('monthDay')))
      } else {
        const cm = parseCentimeters(String(data.get('cm') ?? ''))
        if (cm === null)
          throw Error('Bitte 0,1 bis 500 cm mit höchstens einer Nachkommastelle eingeben.')
        if (!timezone) throw Error('Die gespeicherte Zeitzone fehlt.')
        await service.save({
          id: editing?.id ?? entryId,
          revision: editing?.revision ?? 0,
          point,
          date: String(data.get('date')),
          cm,
          timezone,
        })
      }
      setForm(undefined)
      setSuccess('Gespeichert.')
      setRefresh((n) => n + 1)
    } catch (problem) {
      if (typeof problem === 'object' && problem && 'code' in problem && problem.code === '40001') {
        setForm(undefined)
        setHistory(undefined)
        setRefresh((n) => n + 1)
        setError('Die Messung wurde inzwischen geändert. Der Verlauf wird neu geladen.')
      } else
        setError(
          problem instanceof Error
            ? problem.message
            : 'Speichern fehlgeschlagen. Prüfe Eingabe und Verbindung.',
        )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function open(next: typeof form, entry?: TapeEntry) {
    setError('')
    setSuccess('')
    setEntryId(crypto.randomUUID())
    setEditing(entry)
    setForm(next)
  }
  return (
    <section aria-label="Körpermaße" className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          Messpunkt
          <select
            className="min-h-11 rounded border px-3"
            value={point}
            disabled={busy}
            onChange={(event) => {
              setPoint(event.target.value)
              setVisible(12)
              open(undefined)
            }}
          >
            <optgroup label="Standardmesspunkte">
              {Object.entries(tapePresets).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </optgroup>
            {points.length > 0 && (
              <optgroup label="Eigene Messpunkte">
                {points.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <Button disabled={!timezone || busy} onClick={() => open('measurement')}>
          Maß erfassen
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => open('point')}>
          Eigener Messpunkt
        </Button>
        {custom && (
          <Button variant="secondary" disabled={busy} onClick={() => open('rename')}>
            Umbenennen
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {routine ? (
          <Link to="/routinen" className="inline-flex min-h-11 items-center underline">
            Messroutine verwalten
          </Link>
        ) : (
          <Button
            variant="secondary"
            disabled={busy || routine === undefined}
            onClick={() => open('routine')}
          >
            Monatliche Messroutine anlegen
          </Button>
        )}
        {error && !form && (
          <Button
            variant="secondary"
            onClick={() => {
              setError('')
              setRefresh((n) => n + 1)
            }}
          >
            Neu laden
          </Button>
        )}
      </div>
      {form && (
        <form
          key={entryId}
          onSubmit={submit}
          className="flex flex-wrap items-end gap-3 border-y border-line py-3"
        >
          {form === 'measurement' && (
            <>
              <label className="grid gap-1">
                Messdatum
                <input
                  className="min-h-11 rounded border px-3"
                  type="date"
                  name="date"
                  min="1900-01-01"
                  max={today}
                  defaultValue={editing?.local_date ?? today}
                  required
                />
              </label>
              <label className="grid gap-1">
                Umfang (cm)
                <input
                  className="min-h-11 w-36 rounded border px-3"
                  name="cm"
                  inputMode="decimal"
                  defaultValue={editing?.cm}
                  required
                />
              </label>
            </>
          )}
          {(form === 'point' || form === 'rename') && (
            <label className="grid gap-1">
              Name des Messpunkts
              <input
                className="min-h-11 rounded border px-3"
                name="label"
                maxLength={60}
                defaultValue={form === 'rename' ? custom?.label : undefined}
                required
              />
            </label>
          )}
          {form === 'routine' && (
            <label className="grid gap-1">
              Tag im Monat (1–28)
              <input
                className="min-h-11 w-36 rounded border px-3"
                name="monthDay"
                type="number"
                min={1}
                max={28}
                defaultValue={1}
                required
              />
            </label>
          )}
          <Button disabled={busy}>{busy ? 'Speichern …' : 'Speichern'}</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => open(undefined)}>
            Abbrechen
          </Button>
        </form>
      )}
      {error && <ErrorState>{error}</ErrorState>}
      {success && <p role="status">{success}</p>}
      {!rows && !error && <LoadingState>Verlauf wird geladen …</LoadingState>}
      {rows?.length === 0 && <EmptyState>Noch kein Maß für {label} erfasst.</EmptyState>}
      {first && last && rows && (
        <>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <strong>{formatNumber(last.cm)} cm</strong>
            <span>Ausgangswert {formatNumber(first.cm)} cm</span>
            <span>
              {last.cm > first.cm ? '+' : ''}
              {formatNumber(last.cm - first.cm)} cm seit {displayDay(first.local_date)}
            </span>
          </p>
          <BodyChart
            floatingTooltip
            key={point}
            title={`${label} im Zeitverlauf`}
            unit="cm"
            compact
            compactCaption={null}
            collapseControls
            period={{ start: first.local_date, end: last.local_date }}
            series={[
              {
                id: point,
                label,
                color: 'var(--color-primary)',
                dots: true,
                connectPoints: true,
                points: rows.map((row) => ({
                  x: dayNumber(row.local_date),
                  day: row.local_date,
                  value: row.cm,
                  source: 'manual',
                })),
              },
            ]}
          />
          <ul className="divide-y divide-line">
            {rows
              .slice(-visible)
              .reverse()
              .map((row) => (
                <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={row.id}>
                  <span>
                    {displayDay(row.local_date)} · {formatNumber(row.cm)} cm
                    {row.revision > 1 ? ' · Bearbeitet' : ''}
                  </span>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => open('measurement', row)}
                  >
                    Bearbeiten
                  </Button>
                </li>
              ))}
          </ul>
          {rows.length > visible && (
            <Button variant="secondary" onClick={() => setVisible((n) => n + 12)}>
              Weitere Maße anzeigen
            </Button>
          )}
        </>
      )}
    </section>
  )
}
