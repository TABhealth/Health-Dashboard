import { useState, type ReactNode } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Zap,
  Check,
  Repeat2,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, ErrorState, Button, Input } from '../../components/ui'
import { DailyCounter } from './DailyCounter'
import { Checklist } from '../supplements/Checklist'
import { fmt, type Entry } from '../supplements/model'
import type { Activity, Progress } from './engine'
import '../dashboard/dashboard.css'
import './day.css'

export function DayNavigation({
  date,
  today,
  busy,
  select,
  week = false,
}: {
  date: string
  today: string
  busy: boolean
  week?: boolean
  select: (value: string) => void
}) {
  const d = Temporal.PlainDate.from(date)
  const start = d.subtract({ days: d.dayOfWeek - 1 })
  const end = start.add({ days: 6 })
  const short = (day: Temporal.PlainDate) =>
    day.toLocaleString('de-DE', { day: '2-digit', month: '2-digit' })
  return (
    <div className={week ? 'day-nav week-nav' : 'day-nav'}>
      <button
        disabled={busy}
        aria-label={week ? 'Vorherige Woche' : 'Vorheriger Tag'}
        onClick={() => select(d.subtract({ days: week ? 7 : 1 }).toString())}
      >
        <ChevronLeft size={20} />
      </button>
      <label className="day-picker">
        <CalendarDays size={17} aria-hidden />
        {week ? (
          <span className="week-range">
            <span>
              KW {start.weekOfYear} · {start.yearOfWeek}
            </span>
            <span>
              {short(start)} – {short(end)}
            </span>
          </span>
        ) : (
          d.toLocaleString('de-DE', {
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })
        )}
        <input
          aria-label="Datum"
          type="date"
          disabled={busy}
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.value !== date) select(e.target.value)
          }}
        />
      </label>
      <button
        disabled={busy}
        aria-label={week ? 'Nächste Woche' : 'Nächster Tag'}
        onClick={() => select(d.add({ days: week ? 7 : 1 }).toString())}
      >
        <ChevronRight size={20} />
      </button>
      {date !== today && (
        <button disabled={busy} onClick={() => select(today)}>
          Heute
        </button>
      )}
    </div>
  )
}

export function DayProgress({ progress: p, week = false }: { progress: Progress; week?: boolean }) {
  const percent = p.ratio === null ? null : Math.round(p.ratio * 100)
  return (
    <div className="day-progress">
      <div
        className="day-ring"
        role="progressbar"
        aria-label={week ? 'Wochenfortschritt' : 'Tagesfortschritt'}
        aria-valuenow={percent ?? undefined}
        aria-valuetext={percent === null ? 'Keine bewertbaren Verpflichtungen' : percent + ' %'}
      >
        <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" strokeWidth="4">
          <circle cx="24" cy="24" r="21" stroke="var(--line)" />
          {!!p.ratio && (
            <circle
              cx="24"
              cy="24"
              r="21"
              pathLength="100"
              stroke="var(--primary)"
              strokeLinecap="round"
              strokeDasharray={p.ratio * 100 + ' 100'}
              transform="rotate(-90 24 24)"
            />
          )}
        </svg>
        {percent === null ? '–' : percent + '%'}
      </div>
      <div>
        {percent === null ? (
          <span>Keine bewertbaren Verpflichtungen</span>
        ) : (
          <p>
            {p.completed} erledigt · {p.open} offen
          </p>
        )}
        {(p.skipped > 0 || p.paused > 0) && (
          <small className="text-muted">
            {[p.skipped && p.skipped + ' übersprungen', p.paused && p.paused + ' ausgesetzt']
              .filter(Boolean)
              .join(' · ')}
          </small>
        )}
      </div>
    </div>
  )
}

export function DayCards({
  activities,
  date,
  future,
  entries,
  busy,
  change,
  refresh,
  createTask,
  actions,
}: {
  activities: Activity[]
  date: string
  future: boolean
  entries: Entry[]
  busy: boolean
  change: (a: Activity, s: 'planned' | 'completed') => void
  refresh: (message: string) => void
  createTask: CreateTask
  actions: (a: Activity) => ReactNode
}) {
  const [adding, setAdding] = useState(false)
  const rows = activities.filter((a) => a.automatic !== 'supplements')

  return (
    <div className="day-cards">
      <Card role="region" aria-label="Routinen">
        <header>
          <h2>Routinen</h2>
          <TaskToggle open={adding} toggle={() => setAdding(!adding)} />
        </header>
        {adding && <TaskForm day={date} submit={createTask} busy={busy} />}
        {!rows.length && !adding && (
          <p className="text-muted">
            Keine Aktivitäten für diesen Zeitraum.{' '}
            <Link className="text-primary" to="/routinen">
              Routine erstellen
            </Link>
          </p>
        )}
        <RoutineRows activities={rows} busy={busy} change={change} actions={actions} />
      </Card>
      <Card role="region" aria-label="Supplements">
        <header>
          <h2>Supplements</h2>
          <Link
            className="day-icon"
            aria-label="Supplements öffnen"
            to="/supplements"
            state={{ day: date }}
          >
            <ArrowUpRight size={18} />
          </Link>
        </header>
        {!entries.length ? (
          <p className="text-muted">Keine Einnahmen geplant</p>
        ) : future ? (
          entries.map(({ plan: p }) => (
            <p key={p.supplement_id} className="py-2">
              {p.name}
              <small className="block text-muted">
                {fmt(p.amount)} {p.form}
              </small>
            </p>
          ))
        ) : (
          <div className="dash-checks">
            <Checklist entries={entries} date={date} compact stacked refresh={refresh} />
          </div>
        )}
      </Card>
    </div>
  )
}

type ListProps = {
  activities: Activity[]
  busy: boolean
  change: (a: Activity, s: 'planned' | 'completed') => void
  actions: (a: Activity) => ReactNode
}

type CreateTask = (day: string, title: string) => void
function TaskForm({ day, submit, busy }: { day: string; submit: CreateTask; busy: boolean }) {
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit(day, String(new FormData(e.currentTarget).get('task')))
      }}
    >
      <label>
        Aufgabenname
        <Input name="task" required maxLength={160} />
      </label>
      <Button disabled={busy}>Aufgabe erstellen</Button>
    </form>
  )
}
function TaskToggle({ open, toggle, day }: { open: boolean; toggle: () => void; day?: string }) {
  return (
    <button
      className="day-icon"
      aria-label={(open ? 'Aufgabe schließen' : 'Aufgabe hinzufügen') + (day ? ' · ' + day : '')}
      aria-expanded={open}
      onClick={toggle}
    >
      {open ? <X size={20} /> : <Plus size={21} />}
    </button>
  )
}

export function WeekCards({
  days,
  today,
  expanded,
  toggle,
  createTask,
  ...list
}: ListProps & {
  days: { date: string; progress: Progress }[]
  today: string
  expanded: Record<string, boolean>
  toggle: (day: string, open: boolean) => void
  createTask: CreateTask
}) {
  const [adding, setAdding] = useState('')
  return (
    <div className="day-cards planner-week">
      {days.map(({ date, progress }) => {
        const d = Temporal.PlainDate.from(date)
        const heading = d.toLocaleString('de-DE', {
          weekday: 'short',
          day: '2-digit',
          month: '2-digit',
        })
        const current = date === today
        const open = expanded[date] ?? current
        const rows = list.activities.filter((a) => a.date === date)
        const status = progress.planned
          ? progress.completed + '/' + progress.planned
          : date > today && rows.length
            ? rows.length + ' geplant'
            : progress.paused
              ? 'Ausgesetzt'
              : '–'
        const label = (
          <>
            <span>{heading}</span>
            <small className="text-muted">{status}</small>
          </>
        )
        return (
          <Card
            key={date}
            role="region"
            aria-label={heading}
            aria-current={current ? 'date' : undefined}
            className="week-day"
          >
            <header>
              <h2>
                <span className="week-heading">{label}</span>
                <button
                  className="week-expand"
                  aria-expanded={open}
                  aria-controls={'entries-' + date}
                  onClick={() => {
                    toggle(date, !open)
                    if (adding === date) setAdding('')
                  }}
                >
                  {label}
                  <ChevronDown size={16} />
                </button>
              </h2>
              <TaskToggle
                day={heading}
                open={adding === date}
                toggle={() => {
                  toggle(date, true)
                  setAdding(adding === date ? '' : date)
                }}
              />
            </header>
            <div id={'entries-' + date} className="week-entries" data-expanded={open}>
              {adding === date && <TaskForm day={date} submit={createTask} busy={list.busy} />}
              {!rows.length && adding !== date && (
                <p className="text-muted text-sm">Nichts geplant</p>
              )}
              <RoutineRows {...list} activities={rows} />
            </div>
          </Card>
        )
      })}
    </div>
  )
}

function RoutineRows({ activities, busy, change, actions }: ListProps) {
  const rows = [...activities].sort(
    (a, b) =>
      Number(a.status === 'completed') - Number(b.status === 'completed') ||
      (a.localTime ?? '99').localeCompare(b.localTime ?? '99'),
  )
  return rows.map((a) => {
    const done = a.status === 'completed'
    const invalid = a.timeResolution?.state === 'invalid_local_time'
    const manual = !a.automatic && !a.exception && !invalid
    const menu = manual && !(a.dailyTarget && a.executions)
    const state = {
      completed: 'Erledigt',
      planned: '',
      skipped: 'Übersprungen',
      paused: 'Ausgesetzt',
      moved: 'Verschoben',
    }[a.status]
    return (
      <article key={a.id} className="day-item">
        <div className="day-line">
          {a.dailyTarget ? (
            <span className="day-marker" aria-hidden>
              {done ? <Check size={16} /> : <Repeat2 size={16} />}
            </span>
          ) : (
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              id={'check-' + a.id}
              checked={done}
              disabled={busy || !manual}
              onChange={() => change(a, done ? 'planned' : 'completed')}
            />
          )}
          <div className="day-title">
            <h3 className={done ? 'text-muted line-through' : ''}>
              {a.dailyTarget ? a.title : <label htmlFor={'check-' + a.id}>{a.title}</label>}
            </h3>
            <div className="text-muted">
              <span>{a.category === 'tasks' ? 'Aufgabe' : a.category}</span>
              {a.localTime && ' · ' + a.localTime.slice(0, 5)}
              {a.automatic && (
                <details className="day-auto">
                  <summary
                    aria-label="Automatische Bestätigung erklären"
                    title="Automatische Bestätigung"
                  >
                    <Zap size={14} />
                  </summary>
                  <p>
                    {a.automatic === 'supplements'
                      ? 'Alle vorgesehenen Einnahmen im Supplementmodul bestätigen.'
                      : 'Ein abgeschlossenes, zugeordnetes Training bestätigt diesen Eintrag.'}
                  </p>
                </details>
              )}
              {state && (
                <span className={done ? 'sr-only' : ''}>
                  {!done && ' · '}
                  {state}
                </span>
              )}
            </div>
          </div>
          {a.dailyTarget && !a.exception && !invalid && (
            <DailyCounter a={a} busy={busy} change={(s) => change(a, s)} />
          )}
          {a.modulePath && (
            <Link
              className="day-icon"
              aria-label={a.title + ' öffnen'}
              to={a.modulePath}
              state={a.automatic === 'supplements' ? { day: a.date } : undefined}
            >
              <ArrowUpRight size={18} />
            </Link>
          )}
        </div>
        {menu && (
          <details className="day-actions" name="day-actions">
            <summary className="day-icon" aria-label={'Weitere Aktionen für ' + a.title}>
              <MoreHorizontal size={20} />
            </summary>
            {actions(a)}
          </details>
        )}
        {a.timeResolution?.state === 'invalid_local_time' && (
          <ErrorState>{a.timeResolution.message}</ErrorState>
        )}
      </article>
    )
  })
}
