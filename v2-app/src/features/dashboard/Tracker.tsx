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
  multiple: boolean
  activity_marks: { executions: number; local_date: string }[]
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
  const [annual, yearView] = useState(false),
    [selected, selectDay] = useState('')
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
    year = month.slice(0, 4),
    next = shift(month, 1)
  const [result, set] = useState<{ year: string; rows: Row[] }>(),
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
          .select('id,name,archived,revision,multiple,activity_marks(local_date,executions)')
          .eq('user_id', owner)
          .gte('activity_marks.local_date', year + '-01-01')
          .lt('activity_marks.local_date', shift(year + '-01', 12) + '-01')
          .order('id')
          .range(rows.length, rows.length + 499)
        if (!active || key !== seq.current) return
        if (error) throw Error()
        rows.push(...data)
        if (data.length < 500) break
      }
      set({ year, rows })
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
  }, [client, year, owner, version])
  const rows = result?.year === year ? result.rows : undefined
  const row = rows?.find((r) => r.id === id) ?? rows?.find((r) => !r.archived) ?? rows?.[0]
  const marks = new Map(row?.activity_marks.map((m) => [m.local_date, m.executions]))
  const included = [...marks].filter(([d]) => annual || d.startsWith(month))
  const total = included.reduce((sum, [, n]) => sum + n, 0)
  const focusDay = selected.startsWith(month) ? selected : month === current ? today : month + '-01'
  const count = marks.get(focusDay) ?? 0
  const first = new Date(month + '-01T12:00Z')
  const days = new Date(Date.parse(next + '-01T12:00Z') - 86400000).getUTCDate()
  async function save(
    kind:
      | 'increment'
      | 'decrement'
      | 'mark'
      | 'clear'
      | 'create'
      | 'rename'
      | 'archive'
      | 'restore'
      | 'delete',
    day?: string,
    name?: string,
    multiple?: boolean,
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
        p_action:
          kind === 'create' && multiple
            ? 'create_many'
            : kind === 'rename'
              ? multiple
                ? 'many'
                : 'single'
              : kind,
        p_day: day,
        p_name: name,
      })
      if (error) throw Error()
      if (day && row && rows) {
        const amount = (marks.get(day) ?? 0) + (kind === 'increment' || kind === 'mark' ? 1 : -1)
        if (amount) marks.set(day, amount)
        else marks.delete(day)
        set({
          year,
          rows: rows.map((r) =>
            r.id === target
              ? {
                  ...r,
                  revision: r.revision + 1,
                  activity_marks: Array.from(marks, ([local_date, executions]) => ({
                    local_date,
                    executions,
                  })),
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
              onChange={(e) => {
                selectDay('')
                pick(e.target.value)
              }}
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
          <div className="flex justify-center gap-4 text-sm">
            {['Monat', 'Jahr'].map((label, i) => (
              <button
                key={label}
                aria-pressed={annual === !!i}
                className="px-3"
                onClick={() => yearView(!!i)}
              >
                {label}
              </button>
            ))}
          </div>
          {annual ? (
            <>
              <div className="dash-line">
                <button
                  aria-label="Vorheriges Jahr"
                  disabled={year === '0001'}
                  onClick={() => choose(shift(month, -12))}
                >
                  <ChevronLeft />
                </button>
                <button onClick={() => choose('')}>{year}</button>
                <button
                  disabled={year >= current.slice(0, 4)}
                  aria-label="Nächstes Jahr"
                  onClick={() => choose(shift(month, 12) > current ? '' : shift(month, 12))}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="tracker-year">
                {Array.from({ length: 12 }, (_, i) => {
                  const key = shift(year + '-01', i),
                    start = new Date(key + '-01T12:00Z'),
                    length = new Date(
                      Date.parse(shift(key, 1) + '-01T12:00Z') - 86400000,
                    ).getUTCDate()
                  return (
                    <button
                      key={key}
                      disabled={key > current}
                      onClick={() => {
                        choose(key)
                        yearView(false)
                      }}
                    >
                      <span>
                        {start.toLocaleDateString('de-DE', { month: 'short', timeZone: 'UTC' })} ·{' '}
                        {[...marks].reduce((n, [date, q]) => (date.startsWith(key) ? n + q : n), 0)}
                      </span>
                      <span className="grid grid-cols-7 gap-[2px]">
                        {Array.from({ length }, (_, d) => {
                          const date = key + '-' + String(d + 1).padStart(2, '0'),
                            amount = marks.get(date)
                          return (
                            <span
                              key={date}
                              style={
                                d
                                  ? undefined
                                  : { gridColumnStart: ((start.getUTCDay() + 6) % 7) + 1 }
                              }
                              className={amount ? 'bg-primary' : 'bg-line'}
                              title={String(d + 1) + (amount ? ' · ' + amount + '×' : '')}
                            >
                              {amount && (
                                <span className="sr-only">
                                  {d + 1}. Tag: {amount}×
                                </span>
                              )}
                            </span>
                          )
                        })}
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <>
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
                      aria-label={
                        date.split('-').reverse().join('.') +
                        (marked ? ' · ' + marks.get(date) + '×' : '')
                      }
                      aria-pressed={marked}
                      aria-current={date === today ? 'date' : undefined}
                      disabled={row.archived || date > today}
                      onClick={() => {
                        selectDay(date)
                        void save(row.multiple ? 'increment' : marked ? 'decrement' : 'mark', date)
                      }}
                    >
                      {i + 1}
                      {marked && (row.multiple || marks.get(date)! > 1) && (
                        <small className="block leading-none">{marks.get(date)}×</small>
                      )}
                    </button>
                  )
                })}
              </div>
              {row.multiple && !row.archived && (
                <div className="dash-line">
                  <button
                    aria-label="Durchführung entfernen"
                    disabled={!count}
                    onClick={() => void save('decrement', focusDay)}
                  >
                    −
                  </button>
                  <span>
                    {focusDay.split('-').reverse().join('.')} · {count}×
                  </span>
                  <button
                    aria-label="Durchführung hinzufügen"
                    disabled={focusDay > today}
                    onClick={() => void save('increment', focusDay)}
                  >
                    +
                  </button>
                </div>
              )}
            </>
          )}
          <div className="dash-line text-sm text-muted mt-2">
            <span aria-live="polite">
              {included.length} {included.length === 1 ? 'Tag' : 'Tage'} · {total}{' '}
              {total === 1 ? 'Durchführung' : 'Durchführungen'}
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
              void save(
                action,
                undefined,
                String(new FormData(e.currentTarget).get('name')).trim(),
                new FormData(e.currentTarget).has('multiple'),
              )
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
              <label className="flex gap-2 items-center">
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  name="multiple"
                  defaultChecked={action === 'rename' && row?.multiple}
                />
                Mehrfach täglich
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
