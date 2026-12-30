import { Fragment, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Settings2, Plus, MoreHorizontal } from 'lucide-react'
import './tracker-page.css'
import { Card, Button, ModuleTabs, PageHeader, StatValue } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { dayInZone } from '../body/analytics/prepare'

const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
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
  const Calendar = standalone ? 'div' : Fragment
  const Container = standalone ? 'section' : Card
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

  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (!standalone) return
    function dismiss(event: PointerEvent) {
      if (
        menu.current?.open &&
        event.target instanceof Node &&
        !menu.current.contains(event.target)
      )
        menu.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [standalone])
  const selectedMonth = first.toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const atCurrent = annual ? year === current.slice(0, 4) : month === current
  const switchTracker = (value: string) => {
    selectDay('')
    pick(value)
    if (menu.current) menu.current.open = false
  }
  const periodButtons = (
    <div className={standalone ? 'track-period' : 'flex justify-center gap-4 text-sm'}>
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
  )
  return (
    <Container className={standalone ? 'tracker tracker-page module-page' : 'dash-panel tracker'}>
      {standalone ? (
        <div className="track-head">
          <PageHeader title="Aktivitätstracker" />
          <Button disabled={!rows || busy} onClick={() => open('create')}>
            <Plus size={18} />
            Neuer Tracker
          </Button>
        </div>
      ) : (
        <h2 className="dash-line mb-4">
          Aktivitätstracker
          {rows && (
            <button disabled={busy} aria-label="Tracker erstellen" onClick={() => open('create')}>
              <Plus size={20} />
            </button>
          )}
        </h2>
      )}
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
      {rows && !row && standalone && (
        <Card>
          <p className="text-muted">Noch keine Tracker</p>
        </Card>
      )}
      {rows && !row && !standalone && (
        <Button variant="secondary" onClick={() => open('create')}>
          Ersten Tracker erstellen
        </Button>
      )}
      {row && (
        <fieldset disabled={busy} className="min-w-0">
          {standalone ? (
            <>
              <div className="track-switch">
                <ModuleTabs label="Tracker auswählen">
                  {rows?.map((r) => (
                    <button
                      key={r.id}
                      aria-current={row.id === r.id ? 'page' : undefined}
                      onClick={() => switchTracker(r.id)}
                    >
                      {r.name}
                      {r.archived ? ' (Archiv)' : ''}
                    </button>
                  ))}
                </ModuleTabs>
                <details
                  ref={menu}
                  className="track-menu"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.currentTarget.open = false
                      e.currentTarget.querySelector('summary')?.focus()
                    }
                  }}
                  onBlur={(e) => {
                    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
                      e.currentTarget.open = false
                  }}
                >
                  <summary aria-label="Tracker verwalten">
                    <MoreHorizontal size={21} />
                  </summary>
                  <div
                    onClick={() => {
                      if (menu.current) menu.current.open = false
                    }}
                  >
                    <button onClick={() => open('rename')}>Bearbeiten</button>
                    <button onClick={() => void save(row.archived ? 'restore' : 'archive')}>
                      {row.archived ? 'Reaktivieren' : 'Archivieren'}
                    </button>
                    <button className="track-delete" onClick={() => void save('delete')}>
                      Löschen
                    </button>
                  </div>
                </details>
              </div>
              <div className="track-stats" aria-live="polite">
                <Card>
                  <StatValue label="Aktive Tage" value={included.length} />
                </Card>
                <Card>
                  <StatValue label="Durchführungen" value={total} />
                </Card>
              </div>
            </>
          ) : (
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
          )}
          <Calendar {...(standalone ? { className: 'track-calendar' } : {})}>
            {standalone ? (
              <div className="track-toolbar">
                {periodButtons}
                <div className="track-date">
                  <button
                    aria-label={annual ? 'Vorheriges Jahr' : 'Vorheriger Monat'}
                    disabled={annual ? year === '0001' : month <= '0001-01'}
                    onClick={() => choose(shift(month, annual ? -12 : -1))}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <h2 aria-live="polite">{annual ? year : selectedMonth}</h2>
                  <button
                    aria-label={annual ? 'Nächstes Jahr' : 'Nächster Monat'}
                    disabled={annual ? year >= current.slice(0, 4) : month >= current}
                    onClick={() => {
                      const target = shift(month, annual ? 12 : 1)
                      choose(target >= current ? '' : target)
                    }}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
                {!atCurrent && (
                  <button className="track-reset" onClick={() => choose('')}>
                    Heute
                  </button>
                )}
              </div>
            ) : (
              periodButtons
            )}
            {annual ? (
              <>
                {!standalone && (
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
                )}
                {standalone && (
                  <div className="heat-key" aria-label="Durchführungen pro Tag">
                    Pro Tag
                    {['0', '1', '2', '3', '4+'].map((label, i) => (
                      <span key={label}>
                        <i data-heat={i} />
                        {label}
                      </span>
                    ))}
                  </div>
                )}
                <div className="tracker-year">
                  {Array.from({ length: 12 }, (_, i) => {
                    const key = shift(year + '-01', i),
                      start = new Date(key + '-01T12:00Z'),
                      length = new Date(
                        Date.parse(shift(key, 1) + '-01T12:00Z') - 86400000,
                      ).getUTCDate()
                    const monthLabel = start.toLocaleDateString('de-DE', {
                      month: standalone ? 'long' : 'short',
                      timeZone: 'UTC',
                    })
                    const executions = [...marks].reduce(
                      (n, [date, q]) => (date.startsWith(key) ? n + q : n),
                      0,
                    )
                    return (
                      <button
                        aria-label={
                          standalone
                            ? monthLabel +
                              ' ' +
                              year +
                              ' · ' +
                              executions +
                              (executions === 1 ? ' Durchführung' : ' Durchführungen')
                            : undefined
                        }
                        key={key}
                        disabled={!standalone && key > current}
                        onClick={() => {
                          choose(key)
                          yearView(false)
                        }}
                      >
                        <span>
                          {standalone ? (
                            <>
                              {monthLabel}
                              <span className="month-count">{executions}</span>
                            </>
                          ) : (
                            <>
                              {monthLabel} · {executions}
                            </>
                          )}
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
                                className={
                                  standalone ? 'heat-cell' : amount ? 'bg-primary' : 'bg-line'
                                }
                                data-heat={standalone ? Math.min(4, amount ?? 0) : undefined}
                                data-today={standalone && date === today ? true : undefined}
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
                {!standalone && (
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
                )}
                <div className="grid grid-cols-7 text-center">
                  {weekdays.map((w) => (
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
                        style={
                          i ? undefined : { gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1 }
                        }
                        aria-label={
                          date.split('-').reverse().join('.') +
                          (marked ? ' · ' + marks.get(date) + '×' : '')
                        }
                        aria-pressed={marked}
                        aria-current={date === today ? 'date' : undefined}
                        disabled={row.archived || date > today}
                        onClick={() => {
                          selectDay(date)
                          void save(
                            row.multiple ? 'increment' : marked ? 'decrement' : 'mark',
                            date,
                          )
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
          </Calendar>
          {!standalone && (
            <div className="dash-line text-sm text-muted mt-2">
              <span aria-live="polite">
                {included.length} {included.length === 1 ? 'Tag' : 'Tage'} · {total}{' '}
                {total === 1 ? 'Durchführung' : 'Durchführungen'}
              </span>
              {chosen && <button onClick={() => choose('')}>Heute</button>}
            </div>
          )}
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
              {!standalone && action === 'rename' && (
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
    </Container>
  )
}
