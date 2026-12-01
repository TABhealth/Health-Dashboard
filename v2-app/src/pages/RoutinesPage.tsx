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
  return <RoutineWorkspace key={session?.user.id} mode={mode} />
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
      ...navigationGroups.slice(1, 5).flatMap((g) => g.items.map((i) => i[0])),
      ...(catalog?.routines.flatMap((r) => r.routine_versions.map((v) => v.category)) ?? []),
    ]),
  )
  const [rule, setRule] = useState('daily')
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
    const result = mode === 'week' ? await service.weekPlan(day) : await service.dayPlan(day)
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
      } else setNotice('Gespeichert.')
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
  async function saveRoutine(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const nullable = (name: string) => String(f.get(name) || '') || undefined
    const args = {
      p_title: String(f.get('title')),
      p_category: String(f.get('category')),
      p_description: nullable('description'),
      p_effective_from: String(f.get('start')),
      p_local_time: nullable('time'),
      p_duration_minutes: f.get('duration') ? Number(f.get('duration')) : undefined,
      p_recurrence_kind: rule,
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
          title: args.p_title,
          category: args.p_category,
          description: args.p_description,
          effective_from: args.p_effective_from,
          local_time: args.p_local_time,
          duration_minutes: args.p_duration_minutes,
          recurrence_kind: rule,
          weekdays: args.p_weekdays,
          interval_count: args.p_interval_count,
          month_day: args.p_month_day,
          weekly_target: args.p_weekly_target,
        }),
      )
    else await perform(() => service.createRoutine(args))
  }
  async function change(a: Activity, status: Activity['status'], move?: string) {
    await perform(async () => {
      let id = a.instanceId
      if (!id && !a.taskId) {
        const m = await service.materialize({
          p_routine_id: a.routineId!,
          p_version_id: a.versionId!,
          p_local_date: a.date,
          p_timezone: plan!.timezone,
          p_week_starts_on: plan!.weekStartsOn,
        })
        if (!m.ok) return m
        id = m.data.id
      }
      return service.changeStatus({
        p_instance_id: id ?? null,
        p_task_id: a.taskId ?? null,
        p_status: status,
        p_moved_to_date: move ?? null,
        p_expected_revision: a.revision ?? 0,
        p_client_request_id: crypto.randomUUID(),
      })
    })
  }
  const editing = [...(catalog?.routines.find((r) => r.id === edit)?.routine_versions ?? [])]
    .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    .at(-1)
  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-semibold">
        {mode === 'manage' ? 'Routinen verwalten' : mode === 'week' ? 'Wochenplan' : 'Mein Tag'}
      </h1>
      {error && (
        <ErrorState>
          {error} <button onClick={() => void load()}>Neu laden</button>
        </ErrorState>
      )}
      <p role="status">{notice}</p>
      {loading && <LoadingState />}
      {date && mode !== 'manage' && (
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
                ? `${plan.start} bis ${plan.end}`
                : new Intl.DateTimeFormat('de-DE', { dateStyle: 'full', timeZone: 'UTC' }).format(
                    new Date(`${date}T12:00:00Z`),
                  )}
            </h2>
            {plan.progress.ratio !== null && (
              <ProgressBar
                label="Erfüllte Verpflichtungen"
                value={plan.progress.completed}
                max={plan.progress.planned}
              />
            )}
            <p>
              {plan.progress.completed} erledigt · {plan.progress.open} offen ·{' '}
              {plan.progress.skipped} übersprungen · {plan.progress.paused} ausgesetzt
            </p>
            <p>
              {plan.progress.ratio === null
                ? 'Keine bewertbaren Verpflichtungen'
                : `${Math.round(plan.progress.ratio * 100)} %`}
            </p>
          </Card>
          {!plan.activities.length && (
            <Card>
              Keine Aktivitäten für diesen Zeitraum. <Link to="/routinen">Routine erstellen</Link>
            </Card>
          )}
          {plan.days.flatMap((day) => [
            ...(mode === 'week'
              ? [
                  <h2 key={day.date} className="mt-4 font-semibold">
                    {new Intl.DateTimeFormat('de-DE', {
                      dateStyle: 'full',
                      timeZone: 'UTC',
                    }).format(new Date(`${day.date}T12:00:00Z`))}
                    {!plan.activities.some((a) => a.date === day.date) && ' · Keine Aktivitäten'}
                  </h2>,
                ]
              : []),
            ...plan.activities
              .filter((a) => a.date === day.date)
              .sort((a, b) => (a.localTime ?? '99').localeCompare(b.localTime ?? '99'))
              .map((a) => (
                <Card key={a.id}>
                  <p className="text-sm text-muted">
                    {a.date} · {a.localTime || 'Ohne Uhrzeit'} ·{' '}
                    {a.category === 'tasks' ? 'Aufgaben' : a.category}
                  </p>
                  <h2 className="text-lg font-semibold">{a.title}</h2>
                  <p>
                    {
                      {
                        planned: 'Geplant',
                        completed: 'Erledigt',
                        skipped: 'Übersprungen',
                        paused: 'Ausgesetzt',
                        moved: 'Verschoben',
                      }[a.status]
                    }
                  </p>
                  {a.timeResolution?.state === 'invalid_local_time' ? (
                    <ErrorState>{a.timeResolution.message}</ErrorState>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-start gap-2">
                      {a.status !== 'completed' && (
                        <Button disabled={busy} onClick={() => void change(a, 'completed')}>
                          Erledigen
                        </Button>
                      )}
                      <details>
                        <summary className="min-h-11 cursor-pointer rounded-lg border border-line px-3 py-2">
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
                    </div>
                  )}
                </Card>
              )),
          ])}
          <h2 className="text-xl font-semibold">Flexible Wochenziele</h2>
          {!plan.weeklyTargets.length && <p>Keine bewertbaren Wochenziele.</p>}
          {plan.weeklyTargets.map((t) => (
            <Card key={`${t.routineId}:${t.weekStart}`}>
              <h3>
                {
                  catalog?.routines
                    .find((r) => r.id === t.routineId)
                    ?.routine_versions.find((v) => v.id === t.versionId)?.title
                }
              </h3>
              <p>
                Woche ab {t.weekStart}: {t.progress.completed} von {t.target}
              </p>
              <Button
                disabled={busy}
                onClick={() =>
                  void perform(() =>
                    service.recordWeeklyCompletion(t.routineId, date, crypto.randomUUID()),
                  )
                }
              >
                Erfüllung für {date} erfassen
              </Button>
            </Card>
          ))}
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
              setRule('daily')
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
                <option value="archived">Archiviert</option>
              </Select>
            </label>
            <label>
              Gesundheitsbereich
              <Input value={category} onChange={(e) => setCategory(e.target.value)} />
            </label>
          </div>
          {catalog.routines
            .filter(
              (r) =>
                statusFilter === 'all' || (statusFilter === 'active' ? r.is_active : !r.is_active),
            )
            .map((r) => {
              const v = [...r.routine_versions]
                .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
                .at(-1)
              return (
                (!category || v?.category.includes(category)) && (
                  <Card key={r.id}>
                    <h2>{v?.title}</h2>
                    <p>
                      {v?.local_time?.slice(0, 5) || 'Ohne Uhrzeit'} ·{' '}
                      {v?.duration_minutes ? `${v.duration_minutes} Min.` : 'Ohne Dauer'} ·{' '}
                      {v?.category} · {german[v?.recurrence_kind ?? ''] ?? 'Unbekannte Regel'} ·{' '}
                      {r.is_active ? 'Aktiv' : 'Archiviert'}
                    </p>
                    <p>{v?.description}</p>
                    {r.is_active && (
                      <details>
                        <summary className="min-h-11 cursor-pointer">
                          <MoreHorizontal className="inline" size={20} /> Aktionen für {v?.title}
                        </summary>
                        <div className="flex flex-wrap gap-3">
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              setShowForm(true)
                              setEdit(r.id)
                              setRule(v?.recurrence_kind || 'daily')
                            }}
                          >
                            Neue Version bearbeiten
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  'Routine archivieren? Dies kann derzeit nicht rückgängig gemacht werden.',
                                )
                              )
                                void perform(() => service.archiveRoutine(r.id))
                            }}
                          >
                            Archivieren
                          </Button>
                        </div>
                      </details>
                    )}
                  </Card>
                )
              )
            })}
          {showForm && (
            <Card>
              <Button
                type="button"
                className="!bg-surface !text-ink"
                onClick={() => setShowForm(false)}
              >
                Formular schließen
              </Button>
              <h2 className="text-xl font-semibold">
                {edit ? 'Neue Routineversion' : 'Routine erstellen'}
              </h2>
              <p>
                Zeitzone: {catalog.timezone} · Wochenbeginn:{' '}
                {catalog.weekStartsOn === 1
                  ? 'Montag'
                  : catalog.weekStartsOn === 0
                    ? 'Sonntag'
                    : 'Nicht unterstützt'}
                . Nach der ersten Routine sind diese Einstellungen vorläufig gesperrt.{' '}
                <Link to="/einstellungen">Einstellungen öffnen</Link>
              </p>
              <form
                key={edit || 'new'}
                className="mt-4 grid gap-4 sm:grid-cols-2"
                onSubmit={(e) => void saveRoutine(e)}
              >
                <label>
                  Name
                  <Input name="title" required maxLength={160} defaultValue={editing?.title} />
                </label>
                <label>
                  Gesundheitskategorie
                  <Select name="category" required defaultValue={editing?.category ?? ''}>
                    <option value="" disabled>
                      Bereich auswählen
                    </option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </label>
                <label>
                  Beschreibung
                  <Input
                    name="description"
                    maxLength={2000}
                    defaultValue={editing?.description ?? ''}
                  />
                </label>
                <label>
                  {edit ? 'Gültig ab (zukünftig)' : 'Startdatum'}
                  <Input name="start" type="date" required defaultValue={date} />
                </label>
                <label>
                  Uhrzeit (optional)
                  <Input name="time" type="time" defaultValue={editing?.local_time ?? ''} />
                </label>
                <label>
                  Dauer in Minuten
                  <Input
                    name="duration"
                    type="number"
                    min={1}
                    max={1440}
                    defaultValue={editing?.duration_minutes ?? undefined}
                  />
                </label>
                <label>
                  Wiederholung
                  <Select value={rule} onChange={(e) => setRule(e.target.value)}>
                    {[
                      ['daily', 'Täglich'],
                      ['weekdays', 'Bestimmte Wochentage'],
                      ['interval_days', 'Intervall in Tagen'],
                      ['interval_weeks', 'Intervall in Wochen'],
                      ['monthly', 'Monatlich'],
                      ['weekly_target', 'Flexibles Wochenziel'],
                    ].map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </label>
                {rule === 'weekdays' && (
                  <fieldset>
                    <legend>Wochentage</legend>
                    {['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'].map((d, i) => (
                      <label className="mr-3 inline-flex min-h-11 items-center gap-2" key={d}>
                        <input
                          type="checkbox"
                          name="weekdays"
                          value={i}
                          defaultChecked={editing?.weekdays?.includes(i)}
                        />
                        {d}
                      </label>
                    ))}
                  </fieldset>
                )}
                {rule.startsWith('interval_') && (
                  <label>
                    Intervall
                    <Input
                      name="interval"
                      type="number"
                      min={1}
                      max={365}
                      defaultValue={editing?.interval_count ?? 1}
                      required
                    />
                  </label>
                )}
                {rule === 'monthly' && (
                  <label>
                    Monatstag
                    <Input
                      name="month"
                      type="number"
                      min={1}
                      max={31}
                      defaultValue={editing?.month_day ?? 1}
                      required
                    />
                  </label>
                )}
                {rule === 'weekly_target' && (
                  <label>
                    Zielanzahl pro Woche
                    <Input
                      name="target"
                      type="number"
                      min={1}
                      max={7}
                      defaultValue={editing?.weekly_target ?? 1}
                      required
                    />
                  </label>
                )}
                {!catalog.routines.length && (
                  <label className="sm:col-span-2">
                    <input type="checkbox" required /> Ich bestätige Zeitzone und Wochenbeginn.
                  </label>
                )}
                <Button disabled={busy || ![0, 1].includes(catalog.weekStartsOn)}>
                  {busy ? 'Speichern …' : 'Routine speichern'}
                </Button>
                {edit && (
                  <Button
                    type="button"
                    onClick={() => {
                      setEdit(undefined)
                      setRule('daily')
                    }}
                  >
                    Bearbeitung beenden
                  </Button>
                )}
              </form>
            </Card>
          )}
          <details className="rounded-xl border border-line p-4">
            <summary className="min-h-11 cursor-pointer font-semibold">Pausen verwalten</summary>
            <Card>
              <h2 className="text-xl font-semibold">Zukünftige Pause</h2>
              <p>Vergangene oder bereits materialisierte Termine können nicht geändert werden.</p>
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
                  . Die gesamte Auswahl wird gemeinsam gespeichert oder vollständig zurückgerollt.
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
                  {german[x.kind ?? ''] ?? 'Pause'}: {x.starts_on} bis {x.ends_on}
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
