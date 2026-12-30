import { categoryAt } from '../features/routines/category'
import '../features/routines/management.css'
import { PageHeader, StatValue } from '../components/ui'
import { describe } from '../features/routines/rules'
import { Editor } from '../features/routines/Editor'
import { setActivity } from '../features/routines/actions'
import { DayCards, DayNavigation, DayProgress, WeekCards } from '../features/routines/Day'
import { stamp } from '../features/supplements/model'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, MoreHorizontal, Plus, Zap, ChevronDown, Pause } from 'lucide-react'
import { navigationGroups } from '../config/navigation'
import { Link } from 'react-router-dom'
import { Temporal } from '@js-temporal/polyfill'
import { useAuth } from '../features/auth/AuthContext'
import { createRoutineService, type ServiceResult } from '../features/routines/service'
import type { Activity } from '../features/routines/engine'
import {
  Button,
  Card,
  Input,
  Select,
  ErrorState,
  LoadingState,
  ProgressBar,
} from '../components/ui'

type Service = ReturnType<typeof createRoutineService>
type Plan = Extract<Awaited<ReturnType<Service['dayPlan']>>, { ok: true }>['data']
type Catalog = Extract<Awaited<ReturnType<Service['catalog']>>, { ok: true }>['data']
export function RoutinesPage({ mode = 'day' }: { mode?: 'day' | 'week' | 'manage' }) {
  const { session } = useAuth()
  return <RoutineWorkspace key={session?.user.id + mode} mode={mode} />
}
function RoutineWorkspace({ mode }: { mode: 'day' | 'week' | 'manage' }) {
  const { client } = useAuth(),
    service = useMemo(() => createRoutineService(client), [client])
  const [catalog, setCatalog] = useState<Catalog>(),
    [plan, setPlan] = useState<Plan>(),
    [date, setDate] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false)
  const lock = useRef(false),
    alive = useRef(true),
    generation = useRef(0)
  const [edit, setEdit] = useState<Catalog['routines'][number]>(),
    [statusFilter, setStatusFilter] = useState('all'),
    [category, setCategory] = useState('')
  const [showForm, setShowForm] = useState(false)
  const categories = Array.from(
    new Set([
      'Sonstiges',
      'Körperpflege & Hygiene',
      'Kognition & Lernen',
      'Koordination',
      'Mentales Wohlbefinden',
      'Organisation & Planung',
      ...navigationGroups[1].items.map((i) => i[0]),
      ...(catalog?.routines.flatMap((r) => r.routine_versions.map((v) => v.category)) ?? []),
    ]),
  )
  const pauseBox = useRef<HTMLDetailsElement>(null)
  const [selected, setSelected] = useState<string[]>([])
  const german: Record<string, string> = {
    daily: 'Täglich',
    weekdays: 'Bestimmte Wochentage',
    interval_days: 'Intervall in Tagen',
    interval_weeks: 'Intervall in Wochen',
    monthly: 'Monatlich',
    weekly_target: 'Flexibles Wochenziel',
    illness: 'Krankheit',
    holiday: 'Urlaub',
    pause: 'Individuelle Pause',
    rest: 'Ruhetag',
    custom: 'Individuelle Ausnahme',
  }
  const [exceptions, setExceptions] = useState<
    Extract<Awaited<ReturnType<Service['listExceptions']>>, { ok: true }>['data']
  >([])
  const load = useCallback(async () => {
    const g = ++generation.current
    setLoading(true)
    const c = await service.catalog()
    if (!alive.current || g !== generation.current) return
    if (!c.ok) {
      setNotice('')
      setCatalog(undefined)
      setPlan(undefined)
      setExceptions([])
      setError(c.error.message)
      setLoading(false)
      return
    }
    setCatalog(c.data)
    const day =
      date || Temporal.Now.instant().toZonedDateTimeISO(c.data.timezone).toPlainDate().toString()
    if (!date) setDate(day)
    const d = Temporal.PlainDate.from(day)
    const monday = d.subtract({ days: d.dayOfWeek - 1 })
    const result =
      mode === 'week'
        ? await service.loadPlan(monday.toString(), monday.add({ days: 6 }).toString())
        : await service.dayPlan(day)
    const pauses = await service.listExceptions(
      day,
      Temporal.PlainDate.from(day).add({ years: 1 }).toString(),
    )
    if (!alive.current || g !== generation.current) return
    if (result.ok) setPlan(result.data)
    else {
      setNotice('')
      setPlan(undefined)
      setError(result.error.message)
    }
    if (pauses.ok) setExceptions(pauses.data)
    else {
      setNotice('')
      setExceptions([])
      setError(pauses.error.message)
    }
    setLoading(false)
  }, [date, mode, service])
  useEffect(() => {
    alive.current = true
    const timer = window.setTimeout(() => void load(), 0)
    const refresh = () => void load()
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      alive.current = false
      window.removeEventListener('focus', refresh)
    }
  }, [load])
  async function perform<T>(work: () => Promise<ServiceResult<T>>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    setNotice('Wird gespeichert …')
    try {
      const r = await work()
      if (!alive.current) return
      if (!r.ok) {
        setError(r.error.message)
        if (r.error.code === 'conflict') setShowForm(false)
        setNotice('')
      } else {
        setNotice('Gespeichert.')
        setShowForm(false)
      }
      await load()
    } catch {
      if (alive.current) {
        setError('Verbindung fehlgeschlagen. Bitte erneut laden.')
        setNotice('')
      }
    } finally {
      lock.current = false
      if (alive.current) setBusy(false)
    }
  }
  async function saveRoutine(e: FormEvent<HTMLFormElement>, rule: string, categoryOnly: boolean) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const nullable = (name: string) => String(f.get(name) || '') || undefined
    if (edit && categoryOnly) {
      await perform(() =>
        service.manageRoutine(edit, { action: 'category', category: String(f.get('category')) }),
      )
      setCategory('')
      return
    }
    const dailyTarget = Number(f.get('dailyTarget') ?? 1)
    const args = {
      p_title: String(f.get('title')),
      p_category: String(f.get('category')),
      p_description: nullable('description'),
      p_effective_from: String(f.get('start')),
      p_local_time: nullable('time'),
      p_duration_minutes: f.get('duration') ? Number(f.get('duration')) : undefined,
      p_recurrence_kind: rule === 'once' ? 'daily' : rule,
      p_end_date: rule === 'once' ? String(f.get('start')) : undefined,
      p_weekdays: rule === 'weekdays' ? f.getAll('weekdays').map(Number) : undefined,
      p_interval_count: rule.startsWith('interval_') ? Number(f.get('interval')) : undefined,
      p_month_day: rule === 'monthly' ? Number(f.get('month')) : undefined,
      p_weekly_target: rule === 'weekly_target' ? Number(f.get('target')) : undefined,
    }
    if (rule === 'weekdays' && !args.p_weekdays?.length) {
      setError('Bitte mindestens einen Wochentag auswählen.')
      return
    }
    if (edit)
      await perform(() =>
        service.createVersion({
          routine_id: edit.id,
          daily_target: dailyTarget,
          title: args.p_title,
          category: args.p_category,
          description: args.p_description,
          effective_from: args.p_effective_from,
          local_time: args.p_local_time,
          duration_minutes: args.p_duration_minutes,
          recurrence_kind: args.p_recurrence_kind,
          end_date: args.p_end_date,
          module_path: nullable('module'),
          weekdays: args.p_weekdays,
          interval_count: args.p_interval_count,
          month_day: args.p_month_day,
          weekly_target: args.p_weekly_target,
        }),
      )
    else await perform(() => service.createRoutine(args, nullable('module'), dailyTarget))
  }
  async function change(a: Activity, status: Activity['status'], move?: string) {
    if (plan) await perform(() => setActivity(service, plan, a, status, move))
  }
  const editing = [...(edit?.routine_versions ?? [])]
    .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    .at(-1)
  const allRecords = (catalog?.routines ?? []).flatMap((r) => {
    const versions = r.routine_versions
      .map((v) => ({ ...v, category: categoryAt(v, date, r.routine_category_changes) }))
      .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    const v = versions.filter((v) => v.effective_from <= date).at(-1) ?? versions[0]
    if (!v) return []
    const pause = exceptions.find(
      (x) => x.routine_id === r.id && x.starts_on! <= date && x.ends_on! >= date,
    )
    const status = !r.is_active
      ? 'archived'
      : pause
        ? 'paused'
        : v.end_date && v.end_date < date
          ? 'ended'
          : 'active'
    return [{ r, v, pause, status, next: versions.find((x) => x.effective_from > date && x !== v) }]
  })
  const records = allRecords.filter(
    ({ v, status }) =>
      (!category || category === v.category) && (statusFilter === 'all' || statusFilter === status),
  )
  const automatic = [
    { title: 'Mobilität & Haltung', path: '/mobilitaet', enabled: plan?.mobilityScheduled },
    { title: 'Supplements', path: '/supplements', enabled: !!plan?.supplementDays?.size },
  ].filter((item) => item.enabled)
  const visibleAuto = automatic.filter(
    (item) => (!category || item.title === category) && ['active', 'all'].includes(statusFilter),
  )
  function pauses(id: string) {
    setSelected([id])
    if (pauseBox.current) {
      pauseBox.current.open = true
      pauseBox.current.scrollIntoView({ block: 'start' })
    }
  }
  const actions = (a: Activity) => (
    <div className="mt-2 flex flex-wrap gap-2">
      {(['planned', 'skipped', 'paused'] as const)
        .filter((s) => s !== a.status)
        .map((s) => (
          <Button
            className="!bg-surface !text-ink"
            key={s}
            disabled={busy}
            onClick={() => void change(a, s)}
          >
            {
              {
                completed: 'Erledigen',
                planned: 'Erledigung korrigieren',
                skipped: 'Überspringen',
                paused: 'Aussetzen',
              }[s]
            }
          </Button>
        ))}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void change(a, 'moved', String(new FormData(e.currentTarget).get('destination')))
        }}
      >
        <label>
          Verschieben auf
          <Input name="destination" type="date" required />
        </label>
        <Button disabled={busy}>Verschieben</Button>
      </form>
    </div>
  )
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  function createTask(day: string, title: string) {
    if (!plan) return
    const timezone = plan.timezone
    void perform(() => service.createTask({ title, local_date: day, timezone }))
  }
  const today = catalog ? Temporal.Now.plainDateISO(catalog.timezone).toString() : ''
  return (
    <section className="min-w-0 space-y-5 break-words">
      {mode === 'manage' ? (
        <div className="management-head">
          <PageHeader title="Routinen" />
          {catalog && (
            <Button
              type="button"
              onClick={() => {
                setEdit(undefined)
                setShowForm(true)
                setError('')
              }}
            >
              <Plus size={18} aria-hidden />
              Neue Routine
            </Button>
          )}
        </div>
      ) : (
        <PageHeader title={mode === 'week' ? 'Wochenplan' : 'Mein Tag'} />
      )}
      {error && !showForm && (
        <ErrorState>
          {error} <button onClick={() => void load()}>Neu laden</button>
        </ErrorState>
      )}
      {notice && (
        <p className={mode !== 'manage' ? 'sr-only' : undefined} role="status">
          {notice}
        </p>
      )}
      {loading && <LoadingState />}
      {date && catalog && mode !== 'manage' && (
        <div className="day-toolbar">
          <DayNavigation
            week={mode === 'week'}
            date={date}
            today={today}
            busy={busy}
            select={(value) => {
              setLoading(true)
              setNotice('')
              setError('')
              setDate(value)
            }}
          />
          {plan && !loading && <DayProgress week={mode === 'week'} progress={plan.progress} />}
        </div>
      )}
      {mode !== 'manage' && plan && !loading && (
        <>
          {mode === 'day' ? (
            <DayCards
              key={date}
              date={date}
              future={date > today}
              activities={plan.activities}
              entries={plan.supplementDays?.get(date) ?? []}
              busy={busy}
              change={change}
              refresh={(message) => {
                setNotice('')
                setError(message)
                void load()
              }}
              createTask={createTask}
              actions={actions}
            />
          ) : (
            <WeekCards
              days={plan.days}
              today={today}
              activities={plan.activities}
              busy={busy}
              change={change}
              createTask={createTask}
              actions={actions}
              expanded={expanded}
              toggle={(day, open) => setExpanded((current) => ({ ...current, [day]: open }))}
            />
          )}
          {plan.weeklyTargets.length > 0 && (
            <h2 className="text-xl font-semibold">Flexible Wochenziele</h2>
          )}
          {plan.weeklyTargets.map((t) => {
            const name = catalog?.routines
              .find((r) => r.id === t.routineId)
              ?.routine_versions.find((v) => v.id === t.versionId)?.title
            const existing = t.entries.find((a) => a.date === date)
            const inWeek =
              date >= t.weekStart &&
              date <= Temporal.PlainDate.from(t.weekStart).add({ days: 6 }).toString()
            const canMark =
              inWeek &&
              date <= Temporal.Now.plainDateISO(plan.timezone).toString() &&
              !existing?.automatic
            return (
              <Card key={t.routineId + ':' + t.weekStart} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{name}</h3>
                  {t.modulePath && (
                    <Link className="text-primary" to={t.modulePath} aria-label={name + ' öffnen'}>
                      <ArrowUpRight className="size-11 p-3" />
                    </Link>
                  )}
                </div>
                <ProgressBar
                  label={
                    'Woche ab ' +
                    stamp(t.weekStart) +
                    ': ' +
                    t.progress.completed +
                    ' von ' +
                    t.target
                  }
                  value={t.progress.completed}
                  max={t.target}
                />
                {canMark && (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      existing
                        ? void change(
                            existing,
                            existing.status === 'completed' ? 'planned' : 'completed',
                          )
                        : void perform(() =>
                            service.recordWeeklyCompletion(t.routineId, date, crypto.randomUUID()),
                          )
                    }
                  >
                    {existing?.status === 'completed'
                      ? 'Erfüllung für ' + stamp(date) + ' zurücknehmen'
                      : 'Erfüllung für ' + stamp(date) + ' erfassen'}
                  </Button>
                )}
              </Card>
            )
          })}
        </>
      )}
      {mode === 'manage' && catalog && (
        <>
          <div className="management-stats">
            {(
              [
                ['active', 'Aktiv'],
                ['paused', 'Pausiert'],
                ['archived', 'Archiviert'],
              ] as const
            ).map(([key, label]) => (
              <Card key={key}>
                <StatValue
                  label={label}
                  value={
                    allRecords.filter((r) => r.status === key).length +
                    (key === 'active' ? automatic.length : 0)
                  }
                />
              </Card>
            ))}
          </div>
          <div className="management-filters">
            <label>
              Status
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">Alle</option>
                <option value="active">Aktiv</option>
                <option value="paused">Pausiert</option>
                <option value="ended">Beendet</option>
                <option value="archived">Archiviert</option>
              </Select>
            </label>
            <label>
              Kategorie
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Alle Kategorien</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </label>
          </div>

          <div className="management-layout">
            {records.length > 0 ? (
              <Card className="management-list">
                {[...new Set(records.map((x) => x.v.category))]
                  .sort((a, b) => a.localeCompare(b, 'de'))
                  .map((group) => (
                    <section key={group} className="routine-group">
                      <h2>{group}</h2>
                      {records
                        .filter((x) => x.v.category === group)
                        .map(({ r, v, pause, status, next }) => (
                          <div key={r.id} className="management-entry">
                            <div className="management-row">
                              <div className="min-w-0 flex-1">
                                <h3>{v.title}</h3>
                                <p>
                                  {describe(v)}
                                  {v.daily_target > 1 ? ' · ' + v.daily_target + '× pro Tag' : ''}
                                  {v.local_time ? ' · ' + v.local_time.slice(0, 5) : ''}
                                  {v.duration_minutes ? ' · ' + v.duration_minutes + ' Min.' : ''}
                                  {v.effective_from > date && v.effective_from !== v.end_date
                                    ? ' · Ab ' + stamp(v.effective_from)
                                    : ''}
                                </p>
                                {status === 'paused' && pause && (
                                  <p className="routine-state">
                                    Pausiert bis {stamp(pause.ends_on!)}
                                  </p>
                                )}
                                {status === 'archived' && (
                                  <p className="routine-state">Archiviert</p>
                                )}
                                {next && (
                                  <p>
                                    Ab {stamp(next.effective_from)} · {next.title} ·{' '}
                                    {describe(next)} · {next.category}
                                  </p>
                                )}
                              </div>
                              {v.module_path && (
                                <Link
                                  className="day-icon"
                                  to={v.module_path}
                                  aria-label={v.title + ' öffnen'}
                                >
                                  <ArrowUpRight size={18} />
                                </Link>
                              )}
                            </div>
                            <details name="routine-management" className="management-actions">
                              <summary className="day-icon">
                                <MoreHorizontal size={19} />
                                <span className="sr-only">Aktionen für {v.title}</span>
                              </summary>
                              {v.description && (
                                <p className="text-sm text-muted">{v.description}</p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                {r.is_active && (
                                  <>
                                    <Button
                                      variant="secondary"
                                      disabled={busy}
                                      onClick={() => {
                                        setError('')
                                        setEdit(r)
                                        setShowForm(true)
                                      }}
                                    >
                                      Bearbeiten
                                    </Button>
                                    <Button variant="secondary" onClick={() => pauses(r.id)}>
                                      {pause ? 'Pause verwalten' : 'Pausieren'}
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      disabled={busy}
                                      onClick={() => {
                                        if (
                                          window.confirm(
                                            'Routine archivieren? Bisherige Einträge bleiben erhalten.',
                                          )
                                        )
                                          void perform(() => service.archiveRoutine(r.id))
                                      }}
                                    >
                                      Archivieren
                                    </Button>
                                  </>
                                )}
                                <Button
                                  variant="secondary"
                                  className="!text-[var(--error)]"
                                  disabled={busy}
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        '„' +
                                          v.title +
                                          '“ endgültig löschen? Alle Versionen, geplanten Tage, Durchführungen, Pausen und die zugehörige Historie werden gelöscht. Verknüpfungen werden gelöst. Trainings und Körpermessungen bleiben erhalten. Diese Aktion lässt sich nicht rückgängig machen.',
                                      )
                                    ) {
                                      setSelected((ids) => ids.filter((id) => id !== r.id))
                                      void perform(() =>
                                        service.manageRoutine(r, { action: 'delete' }),
                                      )
                                    }
                                  }}
                                >
                                  Endgültig löschen
                                </Button>
                              </div>
                            </details>
                          </div>
                        ))}
                    </section>
                  ))}
              </Card>
            ) : !visibleAuto.length ? (
              <Card>
                <p className="text-muted">
                  {allRecords.length || automatic.length
                    ? 'Keine passenden Routinen'
                    : 'Noch keine Routinen'}
                </p>
              </Card>
            ) : null}
            <div className="management-other">
              {visibleAuto.length > 0 && (
                <Card className="management-auto">
                  <h2>
                    <Zap size={17} aria-hidden />
                    Automatische Routinen
                  </h2>
                  {visibleAuto.map((item) => (
                    <Link key={item.path} to={item.path}>
                      {item.title}
                      <ArrowUpRight size={18} />
                    </Link>
                  ))}
                </Card>
              )}
              {showForm && (
                <Editor
                  v={
                    editing && edit
                      ? {
                          ...editing,
                          category: categoryAt(editing, date, edit.routine_category_changes),
                        }
                      : undefined
                  }
                  today={date}
                  first={!catalog.routines.length}
                  timezone={catalog.timezone}
                  week={catalog.weekStartsOn}
                  categories={categories}
                  save={saveRoutine}
                  close={() => {
                    setShowForm(false)
                    setError('')
                  }}
                  error={error}
                  busy={busy}
                />
              )}
              <details ref={pauseBox} className="management-pauses scroll-mt-24">
                <summary>
                  <Pause size={18} />
                  Pausen verwalten
                  <ChevronDown size={16} />
                </summary>
                <Card>
                  <h2>Zukünftige Pause</h2>
                  <p>Vergangene oder bereits fest eingeplante Termine bleiben geschützt.</p>
                  <form
                    className="grid gap-3"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const f = new FormData(e.currentTarget)
                      void perform(() =>
                        service.createPauses(
                          selected,
                          String(f.get('from')),
                          String(f.get('to')),
                          String(f.get('kind')),
                        ),
                      )
                    }}
                  >
                    <fieldset>
                      <legend>Betroffene Routinen</legend>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          setSelected(catalog.routines.filter((r) => r.is_active).map((r) => r.id))
                        }
                      >
                        Alle aktiven auswählen
                      </Button>
                      {catalog.routines
                        .filter((r) => r.is_active)
                        .map((r) => (
                          <label key={r.id} className="flex min-h-11 items-center gap-3">
                            <input
                              type="checkbox"
                              checked={selected.includes(r.id)}
                              onChange={(e) =>
                                setSelected(
                                  e.target.checked
                                    ? [...selected, r.id]
                                    : selected.filter((id) => id !== r.id),
                                )
                              }
                            />
                            {r.routine_versions.at(-1)?.title}
                          </label>
                        ))}
                    </fieldset>
                    <p>
                      Ausgewählt:{' '}
                      {catalog.routines
                        .filter((r) => selected.includes(r.id))
                        .map((r) => r.routine_versions.at(-1)?.title)
                        .join(', ') || 'Keine'}
                      .
                    </p>
                    <label>
                      Grund
                      <Select name="kind">
                        <option value="illness">Krankheit</option>
                        <option value="holiday">Urlaub</option>
                        <option value="pause">Individuelle Pause</option>
                      </Select>
                    </label>
                    <label>
                      Von
                      <Input name="from" type="date" required />
                    </label>
                    <label>
                      Bis
                      <Input name="to" type="date" required />
                    </label>
                    <Button disabled={busy || !selected.length}>Pause anlegen</Button>
                  </form>
                </Card>
                {exceptions.map((x) => (
                  <Card key={x.id}>
                    <p>
                      {german[x.kind ?? ''] ?? 'Pause'}: {stamp(x.starts_on!)} bis{' '}
                      {stamp(x.ends_on!)} ·{' '}
                      {
                        catalog.routines.find((r) => r.id === x.routine_id)?.routine_versions.at(-1)
                          ?.title
                      }
                    </p>
                    <form
                      className="flex flex-wrap gap-3"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const f = new FormData(e.currentTarget)
                        void perform(() =>
                          service.reviseException({
                            p_exception_id: x.id!,
                            p_expected_revision: x.revision!,
                            p_starts_on: String(f.get('from')),
                            p_ends_on: String(f.get('to')),
                            p_kind: x.kind!,
                            p_active: true,
                          }),
                        )
                      }}
                    >
                      <label>
                        Von
                        <Input type="date" name="from" defaultValue={x.starts_on!} required />
                      </label>
                      <label>
                        Bis
                        <Input type="date" name="to" defaultValue={x.ends_on!} required />
                      </label>
                      <Button disabled={busy}>Pause ändern</Button>
                      <Button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void perform(() =>
                            service.reviseException({
                              p_exception_id: x.id!,
                              p_expected_revision: x.revision!,
                              p_starts_on: x.starts_on!,
                              p_ends_on: x.ends_on!,
                              p_kind: x.kind!,
                              p_active: false,
                            }),
                          )
                        }
                      >
                        Aufheben
                      </Button>
                    </form>
                  </Card>
                ))}
              </details>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
