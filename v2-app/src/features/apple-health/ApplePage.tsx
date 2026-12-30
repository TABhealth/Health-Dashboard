import {
  Activity as Pulse,
  HeartPulse,
  Heart,
  Wind,
  Droplet,
  Moon,
  Clock,
  Sun,
  Target,
  Gauge,
  AlarmClock,
} from 'lucide-react'
import { Spark } from '../dashboard/Elements'
import { Plot } from './ActivityChart'
import { DayPicker } from './DayPicker'
import { activitySeries, sleepSeries } from './activitySeries'
import { duration } from '../../lib/duration'
import { Activity } from './Activity'
import { activityNumber, activityUnit } from './activitySeries'
import { GoalHistory } from '../goals/GoalHistory'
import { goalsOn, useGoalHistory } from '../goals/history'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import {
  Card,
  Button,
  Select,
  Input,
  LoadingState,
  ErrorState,
  PageHeader,
  ProgressBar,
} from '../../components/ui'
import { addDays } from '../body/analytics/prepare'
import { useAuth } from '../auth/AuthContext'
import { useProfileTimezone } from '../auth/useProfileTimezone'
import { useAppleReport, type Goals } from './useAppleReport'
import {
  dailyRows,
  nights,
  avg,
  reference,
  num,
  stages,
  sleepDetails,
  displayDate,
  vitalLabels,
  activityLabels,
  type Report,
} from './model'

type Section = 'vitalwerte' | 'schlaf' | 'aktivitaet'
const labels = {
  vitalwerte: 'Vitalwerte',
  schlaf: 'Schlaf',
  aktivitaet: 'Ausdauer & Aktivität',
}
type Period = { start: string; end: string }
type Range = { days: number; setDays: (days: number) => void }
type ModuleProps = { report: Report; period: Period; range: Range }
const disclosureClass = 'border-t border-line py-4'
const summaryClass = 'min-h-11 cursor-pointer py-2 font-semibold'
function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className={disclosureClass}>
      <summary className={summaryClass}>{title}</summary>
      <div className="space-y-3 pt-2">{children}</div>
    </details>
  )
}
function PeriodSelect({ days, setDays, label = 'Zeitraum' }: Range & { label?: string }) {
  return (
    <Select aria-label={label} value={days} onChange={(e) => setDays(Number(e.target.value))}>
      {[7, 30, 90, 365].map((n) => (
        <option value={n} key={n}>
          {n} Tage
        </option>
      ))}
    </Select>
  )
}
function MetricSelect({
  metric,
  setMetric,
  options,
}: {
  metric: string
  setMetric: (metric: string) => void
  options: Record<string, string>
}) {
  return (
    <Select aria-label="Messwert" value={metric} onChange={(e) => setMetric(e.target.value)}>
      {Object.entries(options).map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </Select>
  )
}
function vitalUnit(metric: string, unit?: string) {
  return unit === 'count/min'
    ? metric === 'respiratory_rate'
      ? 'Atemzüge/min'
      : 'Schläge/min'
    : (unit ?? '')
}
const vitalIcons = {
  heart_rate_avg: HeartPulse,
  resting_heart_rate: Heart,
  heart_rate_variability: Pulse,
  respiratory_rate: Wind,
  oxygen_saturation: Droplet,
}
function VitalCards({ end, report }: { end: string; report: Report }) {
  const start = addDays(end, -6)
  return (
    <section className="health-tiles vital-tiles" aria-label="Vitalwerte im Überblick">
      {Object.entries(vitalLabels).map(([id, label]) => {
        const Icon = vitalIcons[id as keyof typeof vitalIcons]
        const last = dailyRows(report, id)
          .filter((d) => d.day >= start && d.day <= end)
          .sort((a, b) => a.day.localeCompare(b.day))
          .at(-1)
        return (
          <Card key={id}>
            <h2>
              <Icon size={17} aria-hidden />
              {label}
            </h2>
            <div className="health-number">
              {last ? num(last.latest, vitalUnit(id, last.unit)) : '—'}
            </div>
            {last && (
              <>
                <small>{displayDate(last.day)}</small>
                <Spark values={activitySeries(report, id, start, end).map((d) => d.value)} />
              </>
            )}
          </Card>
        )
      })}
    </section>
  )
}
function Vitals({
  report,
  period,
  range,
  metric,
  setMetric,
}: ModuleProps & { metric: string; setMetric: (v: string) => void }) {
  const rows = dailyRows(report, metric),
    unit = vitalUnit(metric, rows.at(-1)?.unit),
    values = rows.map((r) => r.mean),
    band = reference(values)
  const title = vitalLabels[metric as keyof typeof vitalLabels]
  return (
    <Card className="end-chart">
      <header>
        <h2>{title} im Verlauf</h2>
        <div className="end-controls">
          <MetricSelect metric={metric} setMetric={setMetric} options={vitalLabels} />
          <PeriodSelect {...range} />
        </div>
      </header>
      <Plot
        key={metric + period.start}
        metric={metric}
        title={title}
        unit={unit}
        points={activitySeries(report, metric, period.start, period.end)}
        band={band}
      />
      <dl className="health-stats">
        <div>
          <dt>Ø Tagesmittel</dt>
          <dd>{num(avg(values), unit)}</dd>
        </div>
        <div>
          <dt>Persönlicher Bereich</dt>
          <dd>{band ? num(band[0]) + ' – ' + num(band[1], unit) : '—'}</dd>
        </div>
        <div>
          <dt>Messtage</dt>
          <dd>{values.length || '—'}</dd>
        </div>
      </dl>
    </Card>
  )
}
function GoalsEditor({
  goals,
  reload,
}: {
  goals?: Goals | null
  reload: (message: string) => void
}) {
  const { client } = useAuth(),
    dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const hours = form.get('sleepHours'),
      remainder = form.get('sleepMinutes')
    const sleep = hours === '' && remainder === '' ? null : Number(hours) * 60 + Number(remainder)
    if (sleep !== null && (!Number.isInteger(sleep) || sleep < 1 || sleep > 1440)) {
      setError('Das Schlafziel muss zwischen 1 Minute und 24 Stunden liegen.')
      return
    }
    const read = (key: string) => (form.get(key) === '' ? null! : Number(form.get(key)))
    setBusy(true)
    setError('')
    try {
      const result = await client.rpc('save_apple_targets', {
        p_move: read('move'),
        p_exercise: read('exercise'),
        p_stand: read('stand'),
        p_revision: goals?.revision ?? 0,
        p_sleep: sleep!,
        p_steps: read('steps'),
        p_minutes: read('minutes'),
      })
      if (result.error) {
        if (result.error.code === 'PT409') {
          dialog.current?.close()
          reload('Ziele wurden inzwischen geändert. Aktueller Stand geladen.')
          return
        }
        throw Error()
      }
      dialog.current?.close()
      reload('Ziele gespeichert.')
    } catch {
      setError('Ziele konnten nicht gespeichert werden.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError('')
          dialog.current?.showModal()
        }}
      >
        Ziele bearbeiten
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="apple-goal-title"
        className="m-auto max-h-[90dvh] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-xl border border-line bg-card p-5 text-ink backdrop:bg-black/50"
      >
        <form key={goals?.revision ?? 0} onSubmit={save} className="space-y-4">
          <h2 id="apple-goal-title" className="text-xl font-semibold">
            Persönliche Ziele
          </h2>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend>Schlaf pro Nacht</legend>
            <label>
              Stunden
              <Input
                name="sleepHours"
                type="number"
                step={1}
                min={0}
                max={24}
                defaultValue={
                  goals?.sleep_minutes == null ? '' : Math.floor(goals.sleep_minutes / 60)
                }
              />
            </label>
            <label>
              Minuten
              <Input
                name="sleepMinutes"
                type="number"
                step={1}
                min={0}
                max={59}
                defaultValue={goals?.sleep_minutes == null ? '' : goals.sleep_minutes % 60}
              />
            </label>
          </fieldset>
          {(
            [
              ['steps', 'Schritte pro Tag', 200000, goals?.daily_steps],
              ['minutes', 'Trainingsminuten pro Woche', 10080, goals?.weekly_minutes],
              ['move', 'Bewegen (kcal/Tag)', 100000, goals?.move_kcal],
              ['exercise', 'Trainieren (min/Tag)', 1440, goals?.exercise_minutes],
              ['stand', 'Stehen (h/Tag)', 24, goals?.stand_hours],
            ] as const
          ).map(([name, label, max, value]) => (
            <label className="block" key={name}>
              {label}
              <Input
                name={name}
                defaultValue={value ?? ''}
                type="number"
                step={1}
                min={1}
                max={max}
              />
            </label>
          ))}
          {error && <ErrorState>{error}</ErrorState>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy}>{busy ? 'Wird gespeichert …' : 'Ziele speichern'}</Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Abbrechen
            </Button>
          </div>
        </form>
      </dialog>
    </>
  )
}
const phaseColors: Record<string, string> = {
  Awake: 'var(--warning)',
  Core: 'var(--primary)',
  Deep: '#6498c6',
  REM: '#ab91c7',
  Asleep: 'var(--success)',
  Unspecified: 'var(--muted)',
  'In Bed': 'var(--muted)',
}

function Sleep({
  report,
  period,
  range,
  target,
  date,
  setDate,
}: ModuleProps & {
  target: (day: string) => number | null
  date: string
  setDate: (day: string) => void
}) {
  const all = nights(report),
    { night, phases, overlap, efficiency } = sleepDetails(report, date)
  const clock = (time?: number, minute?: number) =>
    time !== undefined
      ? new Intl.DateTimeFormat('de-DE', {
          timeZone: night?.zone,
          hour: '2-digit',
          minute: '2-digit',
        }).format(time)
      : minute === undefined
        ? '—'
        : String(Math.floor(minute / 60)).padStart(2, '0') +
          ':' +
          String(minute % 60).padStart(2, '0')
  const segments = night?.segments ?? [],
    first = Math.min(...segments.map((s) => Date.parse(s.at))),
    last = Math.max(...segments.map((s) => Date.parse(s.ends)))
  const total = phases.reduce((sum, p) => sum + p.minutes, 0)

  const goal = target(date)
  const points = sleepSeries(period.start, range.days, all, target)
  const tiles = [
    ['Schlafdauer', duration(night?.minutes), Moon],
    [
      'Schlafzeiten',
      night &&
      (night.start != null ||
        night.startClock != null ||
        night.end != null ||
        night.endClock != null)
        ? clock(night.start, night.startClock) + ' – ' + clock(night.end, night.endClock)
        : '—',
      Clock,
    ],
    ['Wachzeit', duration(night?.awakeMinutes), Sun],
    ['Schlafziel', duration(goal), Target],
    ['Schlafeffizienz', num(efficiency, '%'), Gauge],
    ['Wachphasen', num(night?.awake), AlarmClock],
  ] as const
  return (
    <>
      <header>
        <h2>Nacht zum</h2>
        <DayPicker label="Nacht zum" period={period} day={date} setSelected={setDate} />
      </header>
      <section className="health-tiles sleep-tiles" aria-label="Schlaf im Überblick">
        {tiles.map(([label, value, Icon]) => (
          <Card key={label}>
            <h2>
              <Icon size={17} aria-hidden />
              {label}
            </h2>
            <div className="health-number">{value}</div>
            {label === 'Schlafziel' && goal != null && night?.minutes != null && (
              <ProgressBar value={night.minutes} max={goal} label="Schlafziel" />
            )}
          </Card>
        ))}
      </section>
      <Card className="space-y-4">
        <h2 className="font-medium">Hypnogramm</h2>
        {segments.length ? (
          <div
            role="img"
            aria-label={'Schlafphasen von ' + clock(first) + ' bis ' + clock(last)}
            className="space-y-2"
          >
            {['Awake', 'REM', 'Core', 'Deep', 'Asleep', 'Unspecified', 'In Bed']
              .filter((p) => segments.some((s) => s.stage === p))
              .map((p) => (
                <div key={p} className="grid grid-cols-[6rem_1fr] items-center gap-2">
                  <span className="text-sm">{stages[p]}</span>
                  <div className="relative h-8 border-b border-line">
                    {segments
                      .filter((s) => s.stage === p)
                      .map((s) => (
                        <span
                          key={s.at + s.ends}
                          title={clock(Date.parse(s.at)) + ' – ' + clock(Date.parse(s.ends))}
                          className="absolute top-1 h-6 rounded-sm"
                          style={{
                            backgroundColor: phaseColors[p] ?? 'var(--line)',
                            left: ((Date.parse(s.at) - first) / (last - first)) * 100 + '%',
                            width:
                              ((Date.parse(s.ends) - Date.parse(s.at)) / (last - first)) * 100 +
                              '%',
                          }}
                        />
                      ))}
                  </div>
                </div>
              ))}
            <div className="end-time-axis">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i}>{clock(first + ((last - first) * i) / 4)}</span>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Für diese Nacht liegen keine einzelnen Schlafintervalle vor.
          </p>
        )}
        <h3 className="font-medium">Schlafphasenverteilung</h3>
        {overlap ? (
          <p role="alert">
            Überlappende Schlafphasen. Eine eindeutige Verteilung ist nicht berechenbar.
          </p>
        ) : total > 0 ? (
          <>
            <div
              className="flex h-6 overflow-hidden rounded-lg"
              role="img"
              aria-label="Verteilung der beobachteten Schlafphasen"
            >
              {phases.map((p) => (
                <span
                  key={p.stage}
                  style={{
                    width: (p.minutes / total) * 100 + '%',
                    backgroundColor: phaseColors[p.stage],
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {phases.map((p) => (
                <p key={p.stage} className="text-sm">
                  <span
                    aria-hidden="true"
                    className="mr-2 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: phaseColors[p.stage] }}
                  />
                  {stages[p.stage]} · {duration(p.minutes)} · {num((p.minutes / total) * 100, '%')}
                </p>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Keine Phasendauern vorhanden.</p>
        )}
      </Card>

      <Card className="end-chart">
        <header>
          <h2>Schlafdauer im Verlauf</h2>
          <div className="end-controls">
            <PeriodSelect {...range} />
          </div>
        </header>
        <Plot key={period.start} metric="sleep" unit="h min" points={points} title="Schlafdauer" />
        <dl className="health-stats">
          <div>
            <dt>Ø Schlafdauer</dt>
            <dd>{duration(avg(points.flatMap((p) => (p.value == null ? [] : [p.value]))))}</dd>
          </div>
          {points.some((p) => p.goal != null) && points.some((p) => p.value != null) && (
            <div>
              <dt className="end-key">Schlafziel</dt>
              <dd className="sr-only">Gestrichelte Linie</dd>
            </div>
          )}
        </dl>
      </Card>
    </>
  )
}
export function ApplePage({ section }: { section: Section }) {
  const owner = useAuth().session?.user.id
  return owner ? <Content key={owner + section} section={section} /> : null
}
function Content({ section }: { section: Section }) {
  const zone = useProfileTimezone(),
    end = Temporal.Now.plainDateISO(zone).toString()
  const [fitnessDays, setFitnessDays] = useState(30)
  const [days, setDays] = useState(30),
    [refresh, setRefresh] = useState(0),
    [metric, setMetric] = useState(section === 'aktivitaet' ? 'step_count' : 'resting_heart_rate'),
    [date, setDate] = useState(end),
    [notice, setNotice] = useState('')
  const start = addDays(end, 1 - days),
    data = useAppleReport(
      section === 'aktivitaet' ? addDays(end, 1 - Math.max(days, fitnessDays)) : start,
      end,
      refresh,
      true,
      section === 'aktivitaet',
    ),
    report = data?.report
  const goalHistory = useGoalHistory(
    section === 'vitalwerte' ? '' : 'apple_health_goals',
    data?.goals?.revision,
  )
  const range = {
    days,
    setDays: (value: number) => {
      setDays(value)
      if (date < addDays(end, 1 - value)) setDate(end)
    },
  }
  const goalFor = (day: string) =>
    day === end
      ? data?.goals
      : goalHistory && !goalHistory.failed
        ? goalsOn(data?.goals, goalHistory.rows, day, zone ?? 'UTC')
        : null
  const success = notice === 'Ziele gespeichert.'
  useEffect(() => {
    if (!success) return
    const id = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(id)
  }, [success, refresh])
  return (
    <div className="end-page">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={labels[section]} />
        {section !== 'vitalwerte' && data && !data.error && (
          <GoalsEditor
            key={data.goals?.revision ?? 0}
            goals={data.goals}
            reload={(message) => {
              setNotice(message)
              setRefresh((r) => r + 1)
            }}
          />
        )}
      </header>
      {section === 'vitalwerte' && report && <VitalCards end={end} report={report} />}
      {data?.error ? (
        <ErrorState>
          Daten konnten nicht geladen werden.{' '}
          <Button onClick={() => setRefresh((r) => r + 1)}>Erneut versuchen</Button>
        </ErrorState>
      ) : !report ? (
        <LoadingState />
      ) : (
        <>
          {section === 'vitalwerte' ? (
            <Vitals
              report={report}
              period={{ start, end }}
              range={range}
              metric={metric}
              setMetric={setMetric}
            />
          ) : section === 'schlaf' ? (
            <Sleep
              report={report}
              period={{ start, end }}
              range={range}
              target={(day) => goalFor(day)?.sleep_minutes ?? null}
              date={date}
              setDate={setDate}
            />
          ) : (
            <Activity
              fitness={{ days: fitnessDays, setDays: setFitnessDays }}
              ringGoals={goalFor}
              report={report}
              period={{ start, end }}
              range={range}
              goals={data.goals}
              weekStart={data.weekStart ?? 1}
              metric={metric}
              setMetric={setMetric}
            />
          )}
          <p className={success ? 'end-success' : undefined} role="status">
            {notice}
          </p>
          <GoalHistory result={goalHistory} />

          {report.daily.some(
            (r) => r.kind === 'aggregate:week' || r.kind === 'aggregate:month',
          ) && (
            <Disclosure title="Importierte Wochen- und Monatswerte">
              {report.daily
                .filter((r) => r.kind === 'aggregate:week' || r.kind === 'aggregate:month')
                .map((r) => (
                  <p key={r.metric + r.day}>
                    {displayDate(r.day)} ·{' '}
                    {({ ...activityLabels, ...vitalLabels } as Record<string, string>)[r.metric] ??
                      r.metric}{' '}
                    ·{' '}
                    {section === 'aktivitaet' &&
                    (r.metric === 'step_count' || r.metric === 'vo2_max')
                      ? activityNumber(r.metric, r.latest) + ' ' + activityUnit(r.metric)
                      : num(r.latest, vitalUnit(r.metric, r.unit))}{' '}
                    · {r.kind === 'aggregate:week' ? 'Wochenwert' : 'Monatswert'}
                  </p>
                ))}
            </Disclosure>
          )}
        </>
      )}
    </div>
  )
}
