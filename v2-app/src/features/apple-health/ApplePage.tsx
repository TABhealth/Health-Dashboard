import { duration } from '../../lib/duration'
import { ringRows } from './ringRows'
import { GoalHistory } from '../goals/GoalHistory'
import { goalsOn, useGoalHistory } from '../goals/history'
import { Corrections } from '../adjustments/Corrections'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import {
  Card,
  Button,
  Select,
  Input,
  LoadingState,
  ErrorState,
  EmptyState,
  PageHeader,
  ProgressBar,
} from '../../components/ui'
import { BodyChart, type ChartSeries } from '../body/analytics/BodyChart'
import { dayNumber, addDays } from '../body/analytics/prepare'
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
function Value({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 py-2">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">{value}</p>
      {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
    </div>
  )
}
function Tile(props: Parameters<typeof Value>[0]) {
  return (
    <Card className="min-w-0 p-3!">
      <Value {...props} />
    </Card>
  )
}
function PeriodSelect({ days, setDays, label = 'Zeitraum' }: Range & { label?: string }) {
  return (
    <label className="block min-w-32 text-sm">
      {label}
      <Select aria-label={label} value={days} onChange={(e) => setDays(Number(e.target.value))}>
        {[7, 30, 90, 365].map((n) => (
          <option value={n} key={n}>
            {n} Tage
          </option>
        ))}
      </Select>
    </label>
  )
}
function Chart({
  points,
  period,
  title,
  unit,
  controls,
  band,
}: {
  points: { day: string; value: number }[]
  period: Period
  title: string
  unit: string
  controls?: ReactNode
  band?: number[] | null
}) {
  const series: ChartSeries[] = [
    {
      id: 'days',
      label: title,
      color: 'var(--primary)',
      dots: true,
      connectPoints: true,
      points: points.map((p, index) => ({
        ...p,
        x: dayNumber(p.day),
        source: 'apple_health',
        segment: String(dayNumber(p.day) - index),
      })),
    },
  ]
  if (band)
    for (const [index, value] of band.entries())
      series.push({
        id: 'reference-' + index,
        label: index ? 'Persönliche Obergrenze' : 'Persönliche Untergrenze',
        color: 'var(--muted)',
        dash: '4 4',
        connectPoints: true,
        points: [period.start, period.end].map((day) => ({
          day,
          value,
          x: dayNumber(day),
          source: 'calculated',
        })),
      })
  return (
    <Card className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        <div className="flex flex-wrap gap-3">{controls}</div>
      </header>
      <BodyChart
        title={title}
        formatValue={unit === 'h min' ? duration : undefined}
        unit={unit}
        period={period}
        compact
        compactCaption={null}
        hasMeasurements={points.length > 0}
        collapseControls
        series={series}
      />
    </Card>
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
    <label className="block text-sm">
      Messwert
      <Select aria-label="Messwert" value={metric} onChange={(e) => setMetric(e.target.value)}>
        {Object.entries(options).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </Select>
    </label>
  )
}
function vitalUnit(metric: string, unit?: string) {
  return unit === 'count/min'
    ? metric === 'respiratory_rate'
      ? 'Atemzüge/min'
      : 'Schläge/min'
    : (unit ?? '')
}
function VitalCards({ end, report }: { end: string; report: Report }) {
  const start = addDays(end, -6)
  return (
    <section
      aria-label="Vitalwerte im Überblick"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      {Object.entries(vitalLabels).map(([id, label]) => {
        const points = dailyRows(report, id).filter((r) => r.day >= start && r.day <= end),
          last = points.at(-1),
          values = points.map((p) => p.mean)
        const min = Math.min(...values),
          span = Math.max(...values) - min
        const coords = points.map((p) => ({
          x: 4 + 16 * (dayNumber(p.day) - dayNumber(start)),
          y: span ? 26 - (22 * (p.mean - min)) / span : 15,
        }))
        return (
          <Card className="min-w-0 p-3!" key={id}>
            <Value
              label={label}
              value={num(last?.latest, vitalUnit(id, last?.unit))}
              detail={last ? displayDate(last.day) : 'Keine Messung'}
            />
            <svg
              viewBox="0 0 104 30"
              preserveAspectRatio="none"
              className="h-12 w-full text-primary"
              role="img"
              aria-label={label + ' Kurzverlauf ' + displayDate(start) + ' bis ' + displayDate(end)}
            >
              {coords.map(({ x, y }, i) => (
                <g key={points[i].day}>
                  {i > 0 && x - coords[i - 1].x === 16 && (
                    <line
                      x1={coords[i - 1].x}
                      y1={coords[i - 1].y}
                      x2={x}
                      y2={y}
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle cx={x} cy={y} r="1.8" fill="currentColor">
                    <title>
                      {displayDate(points[i].day)} ·{' '}
                      {num(points[i].mean, vitalUnit(id, points[i].unit))}
                    </title>
                  </circle>
                </g>
              ))}
            </svg>
            <div className="flex flex-wrap justify-between gap-1 text-xs text-muted">
              <span>{displayDate(start)}</span>
              <span>{displayDate(end)}</span>
            </div>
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
    last = rows.at(-1),
    unit = vitalUnit(metric, last?.unit),
    values = rows.map((r) => r.mean),
    band = reference(values)
  return (
    <>
      <Chart
        title="Vitalwerte im Verlauf"
        points={rows.map((r) => ({ day: r.day, value: r.mean }))}
        period={period}
        unit={unit}
        band={band}
        controls={
          <>
            <MetricSelect metric={metric} setMetric={setMetric} options={vitalLabels} />
            <PeriodSelect {...range} />
          </>
        }
      />
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Statistische Auswertung">
        <Value label="Ø Tagesmittel" value={num(avg(values), unit)} />
        <Value
          label="Persönlicher Bereich"
          value={band ? num(band[0]) + ' – ' + num(band[1], unit) : '—'}
        />
        <Value label="Messtage" value={String(values.length)} />
      </section>
    </>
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
}

function Sleep({
  report,
  period,
  range,
  goals,
  date,
  setDate,
}: ModuleProps & { goals?: Goals | null; date: string; setDate: (day: string) => void }) {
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
  return (
    <>
      <section className="space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Nacht zum {displayDate(date)}</h2>
          </div>
          <label className="text-sm">
            Nacht zum
            <Input
              aria-label="Nacht zum"
              type="date"
              min={period.start}
              max={period.end}
              value={date}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value)
              }}
            />
          </label>
        </header>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Tile label="Schlafdauer" value={duration(night?.minutes)} />
          <Tile
            label="Schlafzeiten"
            value={
              clock(night?.start, night?.startClock) + ' – ' + clock(night?.end, night?.endClock)
            }
          />
          <Tile label="Wachzeit" value={duration(night?.awakeMinutes)} />
          <Tile label="Schlafziel" value={duration(goals?.sleep_minutes)} />
          <Tile label="Schlafeffizienz" value={num(efficiency, '%')} />
          <Tile label="Wachphasen" value={num(night?.awake)} />
        </div>
        {goals?.sleep_minutes != null && night?.minutes != null && (
          <ProgressBar value={night.minutes} max={goals.sleep_minutes} label="Schlafziel" />
        )}
      </section>
      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Hypnogramm</h2>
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
            <p className="text-right text-sm">
              {clock(first)} – {clock(last)}
            </p>
          </div>
        ) : (
          <EmptyState>Für diese Nacht liegen keine einzelnen Schlafintervalle vor.</EmptyState>
        )}
        <h3 className="font-semibold">Schlafphasenverteilung</h3>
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
            <div className="grid gap-2 sm:grid-cols-3">
              {phases.map((p) => (
                <p key={p.stage} className="text-sm">
                  <span
                    aria-hidden="true"
                    className="mr-2 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: phaseColors[p.stage] }}
                  />
                  {stages[p.stage]} · {duration(p.minutes)}
                </p>
              ))}
            </div>
          </>
        ) : (
          <EmptyState>Keine Phasendauern vorhanden.</EmptyState>
        )}
      </Card>
      <Chart
        title="Schlafdauer im Verlauf"
        unit="h min"
        period={period}
        controls={<PeriodSelect {...range} />}
        points={all.flatMap((n) => (n.minutes === null ? [] : [{ day: n.day, value: n.minutes }]))}
      />
      <Value
        label="Ø Schlafdauer"
        value={duration(avg(all.flatMap((n) => (n.minutes == null ? [] : [n.minutes]))))}
      />
    </>
  )
}
function Rings({
  report,
  period,
  goals,
}: {
  report: Report
  period: Period
  goals?: Goals | null
}) {
  const [selected, setSelected] = useState('')
  // Never mix different days to fill a missing ring.
  const day = selected >= period.start && selected < period.end ? selected : period.end
  const rows = ringRows(report, day, goals)
  return (
    <Card>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Aktivitätsringe</h2>
        <Input
          type="date"
          aria-label="Datum der Aktivitätsringe"
          className="w-auto max-w-full"
          min={period.start}
          max={period.end}
          value={day}
          onChange={(event) =>
            setSelected(event.target.value === period.end ? '' : event.target.value)
          }
        />
      </header>
      <div className="flex flex-wrap items-center gap-6 py-4">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label="Aktivitätsringe"
          className="h-40 w-40 shrink-0"
        >
          {rows.map(({ id, color, ratio }, i) => (
            <g key={id} fill="none" strokeWidth="9" transform="rotate(-90 60 60)">
              <circle
                cx="60"
                cy="60"
                r={48 - i * 13}
                stroke="var(--line)"
                strokeDasharray={ratio == null ? '2 5' : undefined}
              />
              {ratio != null && (
                <circle
                  cx="60"
                  cy="60"
                  r={48 - i * 13}
                  stroke={color}
                  pathLength="100"
                  strokeDasharray={Math.min(100, ratio * 100) + ' 100'}
                />
              )}
            </g>
          ))}
        </svg>
        <dl className="space-y-3">
          {rows.map(({ id, label, unit, value, goal, ratio, color }) => (
            <div key={id}>
              <dt className="text-sm text-muted">
                <span
                  aria-hidden
                  className="mr-2 inline-block size-2 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {label}
              </dt>
              <dd className="text-lg font-semibold">
                {value == null
                  ? 'Noch keine Daten'
                  : goal == null
                    ? num(value, unit)
                    : num(value) + ' / ' + num(goal, unit)}
                {ratio != null && ' · ' + num(Math.floor(ratio * 1000 + 1e-8) / 10, '%')}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  )
}
function sportLabel(sport: string) {
  const labels: Record<string, string> = {
    running: 'Laufen',
    walking: 'Gehen',
    cycling: 'Radfahren',
    hiking: 'Wandern',
    swimming: 'Schwimmen',
    rowing: 'Rudern',
    elliptical: 'Crosstrainer',
    stairclimbing: 'Treppensteigen',
    stairstepper: 'Stepper',
    mixedcardio: 'Ausdauertraining',
    highintensityintervaltraining: 'Intervalltraining',
    traditionalstrengthtraining: 'Krafttraining',
    functionalstrengthtraining: 'Funktionelles Krafttraining',
    indoorcycling: 'Indoor-Radfahren',
    indoorrunning: 'Laufband',
    outdoorrunning: 'Laufen im Freien',
    outdoorwalking: 'Gehen im Freien',
    outdoorcycling: 'Radfahren im Freien',
    crosscountryskiing: 'Skilanglauf',
    downhillskiing: 'Ski Alpin',
    skating: 'Skaten',
    jumprope: 'Seilspringen',
    dance: 'Tanzen',
    soccer: 'Fußball',
    boxing: 'Boxen',
    other: 'Sonstiges',
  }
  const key = sport
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/^hkworkoutactivitytype/, '')
  return Object.hasOwn(labels, key) ? labels[key] : sport
}
function Activity({
  report,
  period,
  range,
  goals,
  weekStart,
  metric,
  setMetric,
}: ModuleProps & {
  goals?: Goals | null
  weekStart: number
  metric: string
  setMetric: (value: string) => void
}) {
  const [sport, setSport] = useState(''),
    sports = [...new Set(report.workouts.map((w) => w.stage))].sort(),
    workouts = report.workouts.filter((w) => !sport || w.stage === sport)
  const today = (metric: string) =>
    dailyRows(report, metric).find((r) => r.day === period.end)?.total
  const weekStartDate = addDays(
    period.end,
    -((new Date(period.end + 'T12:00Z').getUTCDay() - weekStart + 7) % 7),
  )
  const weekRows = dailyRows(report, 'apple_exercise_time').filter((r) => r.day >= weekStartDate)
  const weeklyWorkouts = report.workouts.filter((w) => w.day >= weekStartDate)
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3">
        <Tile label={'Schritte · ' + displayDate(period.end)} value={num(today('step_count'))} />
        <Tile
          label="Gehen & Laufen"
          value={num(
            today('walking_running_distance') == null
              ? null
              : today('walking_running_distance')! / 1000,
            'km',
          )}
        />
        <Tile
          label="VO₂max"
          value={num(dailyRows(report, 'vo2_max').at(-1)?.latest, 'mL/min·kg')}
          detail={
            dailyRows(report, 'vo2_max').at(-1)
              ? displayDate(dailyRows(report, 'vo2_max').at(-1)!.day)
              : undefined
          }
        />
      </section>
      <Rings report={report} period={period} goals={goals} />
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Tages- und Wochenziele</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Value label="Schrittziel" value={num(goals?.daily_steps)} />
          <Value
            label={'Trainingsminuten seit ' + displayDate(weekStartDate)}
            value={num(weekRows.length ? weekRows.reduce((s, r) => s + r.total, 0) : null, 'min')}
            detail={weekRows.length + ' erfasste Tage'}
          />
          <Value label="Wochenziel" value={num(goals?.weekly_minutes, 'min')} />
        </div>
        {goals?.daily_steps != null && today('step_count') != null && (
          <ProgressBar value={today('step_count')!} max={goals.daily_steps} label="Schrittziel" />
        )}
        {goals?.weekly_minutes != null && weekRows.length > 0 && (
          <ProgressBar
            value={weekRows.reduce((s, r) => s + r.total, 0)}
            max={goals.weekly_minutes}
            label="Wochenziel"
          />
        )}
      </section>
      <Chart
        title={
          metric === 'step_count'
            ? 'Schrittverlauf'
            : activityLabels[metric as keyof typeof activityLabels]
        }
        points={dailyRows(report, metric).map((r) => ({ day: r.day, value: r.total }))}
        period={period}
        unit={dailyRows(report, metric)[0]?.unit ?? ''}
        controls={
          <>
            <MetricSelect
              metric={metric}
              setMetric={setMetric}
              options={Object.fromEntries(
                Object.entries(activityLabels).filter(([id]) => id !== 'vo2_max'),
              )}
            />
            <PeriodSelect {...range} label="Zeitraum Aktivität" />
          </>
        }
      />
      <Chart
        title="VO₂max im Verlauf"
        points={dailyRows(report, 'vo2_max').map((r) => ({ day: r.day, value: r.mean }))}
        period={period}
        unit="mL/min·kg"
        controls={<PeriodSelect {...range} label="Zeitraum VO₂max" />}
      />
      <Card className="space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-xl font-semibold">Trainingshistorie</h2>
          <label className="text-sm">
            Sportart
            <Select value={sport} onChange={(e) => setSport(e.target.value)}>
              <option value="">Alle Sportarten</option>
              {sports.map((s) => (
                <option key={s} value={s}>
                  {sportLabel(s)}
                </option>
              ))}
            </Select>
          </label>
        </header>
        {workouts.length ? (
          <div className="divide-y divide-line">
            {workouts.map((w) => {
              const distance = w.performance?.workout_distance
              return (
                <details key={w.identity ?? w.at + w.stage + w.source} className="py-3">
                  <summary className="min-h-11 cursor-pointer">
                    <span className="font-semibold">{sportLabel(w.stage)}</span>
                    <span className="ml-3 text-sm text-muted">{displayDate(w.day)}</span>
                    <span className="mt-1 block text-sm">
                      {num(w.value / 60, 'min')}{' '}
                      {w.metric === 'workout_elapsed' ? 'Zeitspanne' : ''} ·{' '}
                      {num(distance?.value == null ? null : distance.value / 1000, 'km')}
                    </span>
                  </summary>
                  <dl className="grid gap-3 py-3 sm:grid-cols-3">
                    {[
                      ['workout_active_energy', 'Aktivitätsenergie'],
                      ['workout_ascent', 'Anstieg'],
                      ['workout_descent', 'Abstieg'],
                      ['workout_average_speed', 'Ø Geschwindigkeit'],
                      ['workout_max_speed', 'Max. Geschwindigkeit'],
                    ].map(([key, title]) => (
                      <div key={key}>
                        <dt className="text-sm text-muted">{title}</dt>
                        <dd>{num(w.performance?.[key]?.value, w.performance?.[key]?.unit)}</dd>
                      </div>
                    ))}
                    <div>
                      <dt className="text-sm text-muted">Ø Herzfrequenz</dt>
                      <dd>{num(w.heart_rate, 'bpm')}</dd>
                    </div>
                  </dl>
                  <p className="text-sm text-muted">{w.source}</p>
                </details>
              )
            })}
          </div>
        ) : (
          <EmptyState>Keine Einheiten in diesem Zeitraum.</EmptyState>
        )}
      </Card>
      <Disclosure title="Trainingsumfang">
        <div className="grid gap-4 sm:grid-cols-3">
          <Value
            label="Importierte Einheiten im Zeitraum"
            value={num(report.workouts.length || null)}
          />
          <Value
            label="Erfasste Trainingsdauer"
            value={num(
              report.workouts.length ? report.workouts.reduce((s, w) => s + w.value, 0) / 60 : null,
              'min',
            )}
          />
          <Value label="Einheiten in dieser Woche" value={num(weeklyWorkouts.length || null)} />
        </div>
        <p className="text-sm text-muted">
          Trainingsdauer und Aktivitätsminuten werden getrennt ausgewertet.
        </p>
      </Disclosure>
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
  const [days, setDays] = useState(30),
    [refresh, setRefresh] = useState(0),
    [metric, setMetric] = useState(section === 'aktivitaet' ? 'step_count' : 'resting_heart_rate'),
    [date, setDate] = useState(end),
    [notice, setNotice] = useState('')
  const start = addDays(end, 1 - days),
    data = useAppleReport(start, end, refresh, true, section === 'aktivitaet'),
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
  const sources = report
    ? [...new Set([...report.daily, ...report.segments, ...report.workouts].map((r) => r.source))]
    : []
  return (
    <div className="min-w-0 space-y-5">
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
              goals={
                goalHistory && !goalHistory.failed
                  ? goalsOn(data.goals, goalHistory.rows, date, zone ?? 'UTC')
                  : null
              }
              date={date}
              setDate={setDate}
            />
          ) : (
            <Activity
              report={report}
              period={{ start, end }}
              range={range}
              goals={data.goals}
              weekStart={data.weekStart ?? 1}
              metric={metric}
              setMetric={setMetric}
            />
          )}
          <p role="status">{notice}</p>
          <GoalHistory result={goalHistory} />
          <Corrections
            points={
              data.points?.filter((p) => p.section === section && p.day >= start && p.day <= end) ??
              []
            }
            reload={() => {
              setNotice('Aktueller Stand geladen.')
              setRefresh((n) => n + 1)
            }}
          />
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
                    · {num(r.latest, vitalUnit(r.metric, r.unit))} ·{' '}
                    {r.kind === 'aggregate:week' ? 'Wochenwert' : 'Monatswert'}
                  </p>
                ))}
            </Disclosure>
          )}
          {section !== 'schlaf' && (
            <Disclosure title="Quellen und Synchronisation">
              <p>{sources.join(', ') || 'Keine Quelle im Zeitraum'}</p>
              <p>
                Letzter erfolgreicher Import ·{' '}
                {report.synced ? new Date(report.synced).toLocaleString('de-DE') : '—'}
              </p>
              <p>
                Apple-Health-Importtabellen im Projekt · {num(report.bytes / 1e6, 'MB')} / 250 MB{' '}
                {report.bytes >= 250000000 ? '· Planungsbudget erreicht' : ''}
              </p>
            </Disclosure>
          )}
        </>
      )}
    </div>
  )
}
