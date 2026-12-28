import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Settings2, Plus } from 'lucide-react'
import { Card, Button } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { dayInZone } from '../body/analytics/prepare'

type Row = {
  id: string
  name: string
  archived: boolean
  revision: number
  activity_marks: { local_date: string }[]
}
function shift(month: string, n: number) {
  const d = new Date(month + '-01T12:00Z')
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 7)
}
export function Tracker({
  owner,
  zone,
  standalone,
}: {
  standalone?: boolean
  owner: string
  zone?: string
}) {
  const Title = standalone ? 'h1' : 'h2'
  const { client } = useAuth()
  const [now, tick] = useState(() => new Date()),
    [chosen, choose] = useState(''),
    [id, pick] = useState(''),
    [version, reload] = useState(0)
  const today = dayInZone(
    now.toISOString(),
    zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  )
  const current = today.slice(0, 7),
    month = chosen || current,
    next = shift(month, 1)
  const [result, set] = useState<{ month: string; rows: Row[] }>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const [action, edit] = useState<'create' | 'rename' | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const seq = useRef(0)
  const refresh = () => reload((v) => v + 1)
  useEffect(() => {
    const update = () => tick(new Date())
    const timer = setInterval(update, 30000)
    const focus = () => {
      update()
      if (!busy && !dialog.current?.open) refresh()
    }
    window.addEventListener('focus', focus)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', focus)
    }
  }, [busy])
  useEffect(() => {
    let active = true
    const key = ++seq.current
    async function load() {
      const rows: Row[] = []
      for (;;) {
        const { data, error } = await client
          .from('activity_trackers')
          .select('id,name,archived,revision,activity_marks(local_date)')
          .eq('user_id', owner)
          .gte('activity_marks.local_date', month + '-01')
          .lt('activity_marks.local_date', next + '-01')
          .order('id')
          .range(rows.length, rows.length + 499)
        if (!active || key !== seq.current) return
        if (error) throw Error()
        rows.push(...data)
        if (data.length < 500) break
      }
      set({ month, rows })
    }
    void load().catch(() => {
      if (active && key === seq.current) {
        set(undefined)
        fail('Tracker konnten nicht geladen werden.')
      }
    })
    return () => {
      active = false
    }
  }, [client, month, next, owner, version])
  const rows = result?.month === month ? result.rows : undefined
  const row = rows?.find((r) => r.id === id) ?? rows?.find((r) => !r.archived) ?? rows?.[0]
  const marks = new Set(row?.activity_marks.map((m) => m.local_date))
  const first = new Date(month + '-01T12:00Z')
  const days = new Date(Date.parse(next + '-01T12:00Z') - 86400000).getUTCDate()
  async function save(
    kind: 'mark' | 'clear' | 'create' | 'rename' | 'archive' | 'restore' | 'delete',
    day?: string,
    name?: string,
  ) {
    if (busy || (!row && kind !== 'create')) return
    if (
      kind === 'delete' &&
      !window.confirm('„' + row?.name + '“ mit allen Markierungen endgültig löschen?')
    )
      return
    const target = kind === 'create' ? crypto.randomUUID() : row!.id
    seq.current++
    wait(true)
    fail('')
    try {
      const { error } = await client.rpc('edit_tracker', {
        p_owner: owner,
        p_id: target,
        p_revision: kind === 'create' ? 0 : row!.revision,
        p_action: kind,
        p_day: day,
        p_name: name,
      })
      if (error) throw Error()
      if (day && row && rows) {
        if (kind === 'mark') marks.add(day)
        else marks.delete(day)
        set({
          month,
          rows: rows.map((r) =>
            r.id === target
              ? {
                  ...r,
                  revision: r.revision + 1,
                  activity_marks: Array.from(marks, (local_date) => ({ local_date })),
                }
              : r,
          ),
        })
      } else {
        pick(kind === 'delete' || kind === 'archive' ? '' : target)
        set(undefined)
        dialog.current?.close()
        refresh()
      }
    } catch {
      dialog.current?.close()
      set(undefined)
      fail('Änderung nicht bestätigt. Bitte aktuellen Stand prüfen.')
      refresh()
    } finally {
      wait(false)
    }
  }
  function open(mode: 'create' | 'rename') {
    edit(mode)
    dialog.current?.showModal()
  }
  return (
    <Card className="dash-panel tracker">
      <Title className="dash-line mb-4">
        Aktivitätstracker
        {rows && (
          <button disabled={busy} aria-label="Tracker erstellen" onClick={() => open('create')}>
            <Plus size={20} />
          </button>
        )}
      </Title>
      {error && (
        <p role="alert">
          {error}{' '}
          <button
            onClick={() => {
              fail('')
              refresh()
            }}
          >
            Neu laden
          </button>
        </p>
      )}
      {!rows && !error && <p role="status">Wird geladen …</p>}
      {rows && !row && (
        <Button variant="secondary" onClick={() => open('create')}>
          Ersten Tracker erstellen
        </Button>
      )}
      {row && (
        <fieldset disabled={busy} className="min-w-0">
          <div className="dash-line">
            <select
              aria-label="Tracker"
              className="min-w-0 flex-1 truncate"
              value={row.id}
              onChange={(e) => pick(e.target.value)}
            >
              {rows?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.archived ? ' (Archiv)' : ''}
                </option>
              ))}
            </select>
            <button aria-label="Tracker verwalten" onClick={() => open('rename')}>
              <Settings2 size={18} />
            </button>
          </div>
          <div className="dash-line my-1">
            <button
              disabled={month <= '0001-01'}
              aria-label="Vorheriger Monat"
              onClick={() => choose(shift(month, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <button aria-label="Zum aktuellen Monat" onClick={() => choose('')}>
              {first.toLocaleDateString('de-DE', {
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
              })}
            </button>
            <button
              aria-label="Nächster Monat"
              disabled={month >= current}
              onClick={() => choose(next === current ? '' : next)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center">
            {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => (
              <span key={w} className="text-sm text-muted">
                {w}
              </span>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = month + '-' + String(i + 1).padStart(2, '0'),
                marked = marks.has(date)
              return (
                <button
                  key={date}
                  style={i ? undefined : { gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1 }}
                  aria-label={date.split('-').reverse().join('.')}
                  aria-pressed={marked}
                  aria-current={date === today ? 'date' : undefined}
                  disabled={row.archived || date > today}
                  onClick={() => void save(marked ? 'clear' : 'mark', date)}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          <div className="dash-line text-sm text-muted mt-2">
            <span aria-live="polite">
              {marks.size} {marks.size === 1 ? 'Tag' : 'Tage'} markiert
            </span>
            {chosen && <button onClick={() => choose('')}>Heute</button>}
          </div>
        </fieldset>
      )}
      <dialog
        ref={dialog}
        onClose={() => edit(null)}
        aria-label="Tracker bearbeiten"
        className="m-auto w-[min(94vw,420px)] rounded-2xl bg-card p-5 text-ink"
      >
        {action && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save(action, undefined, String(new FormData(e.currentTarget).get('name')).trim())
            }}
          >
            <fieldset disabled={busy} className="space-y-4 min-w-0">
              <h2>{action === 'create' ? 'Neuer Tracker' : 'Tracker verwalten'}</h2>
              <label className="block">
                Name
                <input
                  required
                  pattern=".*\S.*"
                  maxLength={80}
                  name="name"
                  className="block w-full"
                  defaultValue={action === 'rename' ? row?.name : ''}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit">Speichern</Button>
                <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
                  Abbrechen
                </Button>
              </div>
              {action === 'rename' && (
                <div className="dash-line border-t border-line">
                  <button
                    type="button"
                    onClick={() => void save(row?.archived ? 'restore' : 'archive')}
                  >
                    {row?.archived ? 'Reaktivieren' : 'Archivieren'}
                  </button>
                  <button type="button" onClick={() => void save('delete')}>
                    Löschen
                  </button>
                </div>
              )}
            </fieldset>
          </form>
        )}
      </dialog>
    </Card>
  )
}
