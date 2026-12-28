import { DailyCounter } from '../features/routines/DailyCounter'
import { PageHeader } from '../components/ui'
import { describe } from '../features/routines/rules'
import { Editor } from '../features/routines/Editor'
import { setActivity } from '../features/routines/actions'
import { Checklist } from '../features/supplements/Checklist'
import { stamp } from '../features/supplements/model'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, MoreHorizontal, Plus } from 'lucide-react'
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
  const [edit, setEdit] = useState<string>(),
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
  async function saveRoutine(e: FormEvent<HTMLFormElement>, rule: string) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const nullable = (name: string) => String(f.get(name) || '') || undefined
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
          routine_id: edit,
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
  const editing = [...(catalog?.routines.find((r) => r.id === edit)?.routine_versions ?? [])]
    .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    .at(-1)
  const records = (catalog?.routines ?? []).flatMap((r) => {
    const versions = [...r.routine_versions].sort((a, b) =>
      a.effective_from.localeCompare(b.effective_from),
    )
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
    if (
      (category && category !== v.category) ||
      (statusFilter !== 'all' && statusFilter !== status)
    )
      return []
    return [{ r, v, pause, status, next: versions.find((x) => x.effective_from > date && x !== v) }]
  })
  function pauses(id: string) {
    setSelected([id])
    if (pauseBox.current) {
      pauseBox.current.open = true
      pauseBox.current.scrollIntoView({ block: 'start' })
    }
  }
  return (
    <section className="min-w-0 space-y-5 break-words">
      <PageHeader
        title={
          mode === 'manage' ? 'Routinen verwalten' : mode === 'week' ? 'Wochenplan' : 'Mein Tag'
        }
      />
      {error && !showForm && (
        <ErrorState>
          {error} <button onClick={() => void load()}>Neu laden</button>
        </ErrorState>
      )}
      {notice && <p role="status">{notice}</p>}
      {loading && <LoadingState />}
      {date && catalog && mode !== 'manage' && (
        <div className="flex flex-wrap items-end gap-3">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              setDate(
                Temporal.PlainDate.from(date)
                  .subtract({ days: mode === 'week' ? 7 : 1 })
                  .toString(),
              )
            }
          >
            Zurück
          </Button>
          <label>
            Datum
            <Input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </label>
          <Button
            variant="secondary"
            onClick={() =>
              setDate(
                Temporal.Now.instant()
                  .toZonedDateTimeISO(catalog!.timezone)
                  .toPlainDate()
                  .toString(),
              )
            }
          >
            Heute
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              setDate(
                Temporal.PlainDate.from(date)
                  .add({ days: mode === 'week' ? 7 : 1 })
                  .toString(),
              )
            }
          >
            Weiter
          </Button>
        </div>
      )}
      {mode !== 'manage' && plan && !loading && (
        <>
          <Card>
            <h2 className="text-xl font-semibold">
              <CalendarDays className="mr-2 inline" size={20} />
              {mode === 'week'
                ? `${stamp(plan.start)} – ${stamp(plan.end)}`
                : new Intl.DateTimeFormat('de-DE', { dateStyle: 'full', timeZone: 'UTC' }).format(
                    new Date(`${date}T12:00:00Z`),
                  )}
            </h2>
            {plan.progress.ratio !== null && (
              <ProgressBar
                label="Fortschritt"
                hideLabel
                value={plan.progress.completed}
                max={plan.progress.planned}
              />
            )}
            <p>
              {plan.progress.completed} erledigt · {plan.progress.open} offen
              {plan.progress.skipped ? ' · ' + plan.progress.skipped + ' übersprungen' : ''}
              {plan.progress.paused ? ' · ' + plan.progress.paused + ' ausgesetzt' : ''}
            </p>
            {plan.progress.ratio === null && (
              <span className="sr-only">Keine bewertbaren Verpflichtungen</span>
            )}
          </Card>
          {!plan.activities.length && !plan.weeklyTargets.length && mode === 'day' && (
            <Card>
              Keine Aktivitäten für diesen Zeitraum. <Link to="/routinen">Routine erstellen</Link>
            </Card>
          )}
          <div
            className={
              mode === 'week'
                ? 'grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3'
                : 'divide-y divide-line rounded-xl bg-card px-4'
            }
          >
            {plan.days.map((day) => {
              const rows = plan.activities
                .filter((a) => a.date === day.date)
                .sort(
                  (a, b) =>
                    Number(a.status === 'completed') - Number(b.status === 'completed') ||
                    (a.localTime ?? '99').localeCompare(b.localTime ?? '99'),
                )
              return (
                <div
                  key={day.date}
                  className={
                    mode === 'week' ? 'min-w-0 rounded-xl border border-line bg-card px-4 py-3' : ''
                  }
                >
                  {mode === 'week' && (
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-semibold">
                        {Temporal.PlainDate.from(day.date).toLocaleString('de-DE', {
                          weekday: 'long',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </h2>
                      <span className="text-sm text-muted">
                        {rows.filter((a) => a.status === 'completed').length}/{rows.length}
                      </span>
                    </div>
                  )}
                  {!rows.length && mode === 'week' && (
                    <p className="py-2 text-sm text-muted">Nichts geplant</p>
                  )}
                  {rows.map((a) => (
                    <article key={a.id} className="border-b border-line py-3 last:border-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div
                          className={
                            'min-w-0 flex-1 ' + (a.status === 'completed' ? 'text-muted' : '')
                          }
                        >
                          <h3 className="font-semibold">{a.title}</h3>
                          <p className="text-sm text-muted">
                            {a.localTime && a.localTime.slice(0, 5) + ' · '}
                            {a.category === 'tasks'
                              ? 'Aufgabe'
                              : a.category === 'Supplements' && a.automatic
                                ? 'Automatisch'
                                : a.category}
                            {a.automatic === 'strength' || a.automatic === 'mobility'
                              ? ' · Automatisch'
                              : ''}
                          </p>
                        </div>
                        {a.modulePath && (
                          <Link
                            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary"
                            to={a.modulePath}
                            state={a.automatic === 'supplements' ? { day: a.date } : undefined}
                          >
                            Öffnen
                          </Link>
                        )}
                        {a.status !== 'planned' && (
                          <span className="text-sm text-muted">
                            {
                              {
                                completed: 'Erledigt',
                                skipped: 'Übersprungen',
                                paused: 'Ausgesetzt',
                                moved: 'Verschoben',
                              }[a.status]
                            }
                          </span>
                        )}
                        {a.dailyTarget &&
                          !a.exception &&
                          a.timeResolution?.state !== 'invalid_local_time' && (
                            <DailyCounter a={a} busy={busy} change={(s) => void change(a, s)} />
                          )}
                        {!a.dailyTarget &&
                          !a.automatic &&
                          !a.exception &&
                          a.timeResolution?.state !== 'invalid_local_time' &&
                          a.status !== 'completed' && (
                            <Button
                              variant="secondary"
                              disabled={busy}
                              onClick={() => void change(a, 'completed')}
                            >
                              Erledigen
                            </Button>
                          )}
                      </div>
                      {a.automatic === 'supplements' &&
                        mode === 'day' &&
                        day.date <= Temporal.Now.plainDateISO(plan.timezone).toString() && (
                          <Checklist
                            entries={plan.supplementDays.get(day.date)!}
                            date={day.date}
                            compact
                            refresh={(message) => {
                              setNotice('')
                              setError(message)
                              void load()
                            }}
                          />
                        )}
                      {a.timeResolution?.state === 'invalid_local_time' ? (
                        <ErrorState>{a.timeResolution.message}</ErrorState>
                      ) : (
                        !a.automatic &&
                        !(a.dailyTarget && a.executions) &&
                        !a.exception && (
                          <details>
                            <summary className="cursor-pointer py-2 text-sm text-muted">
                              Weitere Aktionen
                            </summary>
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
                                  void change(
                                    a,
                                    'moved',
                                    String(new FormData(e.currentTarget).get('destination')),
                                  )
                                }}
                              >
                                <label>
                                  Verschieben auf
                                  <Input name="destination" type="date" required />
                                </label>
                                <Button disabled={busy}>Verschieben</Button>
                              </form>
                            </div>
                          </details>
                        )
                      )}
                    </article>
                  ))}
                </div>
              )
            })}
          </div>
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
                    <Link className="text-primary" to={t.modulePath}>
                      Öffnen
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
          <details className="rounded-xl border border-line p-4">
            <summary className="min-h-11 cursor-pointer font-semibold">Aufgabe hinzufügen</summary>
            <Card>
              <h2 className="text-xl font-semibold">Einmalige Aufgabe</h2>
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  void perform(() =>
                    service.createTask({
                      title: String(f.get('task')),
                      local_date: date,
                      timezone: plan.timezone,
                    }),
                  )
                }}
              >
                <label>
                  Aufgabenname
                  <Input name="task" required maxLength={160} />
                </label>
                <Button disabled={busy}>Aufgabe erstellen</Button>
              </form>
            </Card>
          </details>
        </>
      )}
      {mode === 'manage' && catalog && (
        <>
          <Button
            type="button"
            onClick={() => {
              setEdit(undefined)
              setShowForm(true)
              setError('')
            }}
          >
            <Plus size={18} className="mr-2 inline" />
            Neue Routine
          </Button>
          {!catalog.routines.length && (
            <Card>
              <h2 className="font-semibold">Deine erste Routine</h2>
              <p>Beginne mit einem kleinen, passenden Schritt für deinen Alltag.</p>
            </Card>
          )}
          <div className="flex flex-wrap gap-4">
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
              Gesundheitsbereich
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Alle Bereiche</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </label>
          </div>
          {plan?.mobilityScheduled &&
            (!category || category === 'Mobilität & Haltung') &&
            ['active', 'all'].includes(statusFilter) && (
              <Link
                className="block rounded-xl border border-line bg-card p-4 font-semibold text-primary"
                to="/mobilitaet"
              >
                Mobilität & Haltung · Automatisch →
              </Link>
            )}
          {plan?.supplementDays?.size &&
          (!category || category === 'Supplements') &&
          ['active', 'all'].includes(statusFilter) ? (
            <Link
              className="block rounded-xl border border-line bg-card p-4 font-semibold text-primary"
              to="/supplements"
            >
              Supplements · Automatisch →
            </Link>
          ) : null}
          {[...new Set(records.map((x) => x.v.category))].sort().map((group) => (
            <Card key={group} className="space-y-2">
              <h2 className="text-sm font-semibold text-primary">{group}</h2>
              {records
                .filter((x) => x.v.category === group)
                .map(({ r, v, pause, status, next }) => (
                  <div key={r.id} className="border-t border-line py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-semibold">{v.title}</h3>
                        <p className="text-sm text-muted">
                          {describe(v)}
                          {v.daily_target > 1 ? ' · ' + v.daily_target + '× pro Tag' : ''}
                          {v.local_time ? ' · ' + v.local_time.slice(0, 5) : ''}
                          {v.duration_minutes ? ' · ' + v.duration_minutes + ' Min.' : ''}
                        </p>
                        {v.description && <p>{v.description}</p>}
                        {next && (
                          <p>
                            Ab {stamp(next.effective_from)} · {next.title} · {describe(next)}
                          </p>
                        )}
                        {v.module_path && (
                          <Link to={v.module_path} className="text-primary">
                            Modul öffnen
                          </Link>
                        )}
                      </div>
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-sm">
                        {pause && r.is_active
                          ? 'Pausiert bis ' + stamp(pause.ends_on!)
                          : status === 'ended'
                            ? 'Beendet'
                            : r.is_active
                              ? v.effective_from > date
                                ? 'Ab ' + stamp(v.effective_from)
                                : 'Aktiv'
                              : 'Archiviert'}
                      </span>
                    </div>
                    {r.is_active && (
                      <details>
                        <summary className="min-h-11 cursor-pointer py-2 text-sm text-muted">
                          <MoreHorizontal size={18} className="inline" /> Aktionen für {v.title}
                        </summary>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              setError('')
                              setEdit(r.id)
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
                              if (window.confirm('Routine dauerhaft deaktivieren und archivieren?'))
                                void perform(() => service.archiveRoutine(r.id))
                            }}
                          >
                            Archivieren
                          </Button>
                        </div>
                      </details>
                    )}
                  </div>
                ))}
            </Card>
          ))}
          {showForm && (
            <Editor
              v={editing}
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
          <details ref={pauseBox} className="scroll-mt-24 rounded-xl border border-line p-4">
            <summary className="min-h-11 cursor-pointer font-semibold">Pausen verwalten</summary>
            <Card>
              <h2 className="text-xl font-semibold">Zukünftige Pause</h2>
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
                  {german[x.kind ?? ''] ?? 'Pause'}: {stamp(x.starts_on!)} bis {stamp(x.ends_on!)} ·{' '}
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
        </>
      )}
    </section>
  )
}
