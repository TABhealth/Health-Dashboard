import { DayPicker } from './DayPicker'
import { useState } from 'react'
import {
  Activity as Pulse,
  Bike,
  ChevronDown,
  Dumbbell,
  Footprints,
  Gauge,
  Mountain,
  PersonStanding,
  Route,
  Waves,
} from 'lucide-react'
import { Card, EmptyState, Select, StatValue as Value } from '../../components/ui'
import { addDays } from '../body/analytics/prepare'
import { Spark, AmountRow } from '../dashboard/Elements'
import '../dashboard/dashboard.css'
import { ringRows } from './ringRows'
import { dailyRows, displayDate, num, type Report } from './model'
import type { Goals } from './useAppleReport'
import { ActivityChart } from './ActivityChart'
import { activityNumber, activitySeries } from './activitySeries'
import './activity.css'
type Period = { start: string; end: string }
type Range = { days: number; setDays: (days: number) => void }
function Rings({
  report,
  period,
  goals,
}: {
  report: Report
  period: Period
  goals: (day: string) => Goals | null | undefined
}) {
  const [selected, setSelected] = useState('')
  // Never mix different days to fill a missing ring.
  const day = selected >= period.start && selected < period.end ? selected : period.end
  const rows = ringRows(report, day, goals(day))
  return (
    <Card className="end-rings">
      <header>
        <h2 className="text-xl font-semibold">Aktivitätsringe</h2>
        <DayPicker
          label="Datum der Aktivitätsringe"
          day={day}
          period={period}
          setSelected={(value) => setSelected(value === period.end ? '' : value)}
        />
      </header>
      <div className="dash-rings">
        <svg viewBox="0 0 120 120" role="img" aria-label="Aktivitätsringe">
          {rows.map(({ id, color, ratio }, i) => (
            <g key={id} fill="none" strokeWidth="10" transform="rotate(-90 60 60)">
              <circle
                cx="60"
                cy="60"
                r={53 - i * 14}
                stroke="var(--line)"
                strokeDasharray={ratio == null ? '2 5' : undefined}
              />
              {ratio != null && ratio > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r={53 - i * 14}
                  stroke={color}
                  pathLength="100"
                  strokeLinecap="round"
                  strokeDasharray={Math.min(100, ratio * 100) + ' 100'}
                />
              )}
            </g>
          ))}
        </svg>
        <dl>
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
              <dd>
                {value == null
                  ? '—'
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

function sportIcon(sport: string) {
  const type = sportLabel(sport)
  if (/Rad/.test(type)) return Bike
  if (/Laufen|Laufband/.test(type)) return PersonStanding
  if (/Gehen/.test(type)) return Footprints
  if (/Schwimmen|Rudern/.test(type)) return Waves
  if (/Wandern/.test(type)) return Mountain
  if (/Krafttraining/.test(type)) return Dumbbell
  return Pulse
}
export function Activity({
  report,
  period,
  range,
  goals,
  ringGoals,
  fitness,
  weekStart,
  metric,
  setMetric,
}: {
  report: Report
  period: Period
  range: Range
  fitness: Range
  ringGoals: (day: string) => Goals | null | undefined
  goals?: Goals | null
  weekStart: number
  metric: string
  setMetric: (value: string) => void
}) {
  const history = report.workouts.filter((w) => w.day >= period.start)
  const [sport, setSport] = useState(''),
    sports = [...new Set(history.map((w) => w.stage))].sort(),
    workouts = history.filter((w) => !sport || w.stage === sport)
  const today = (metric: string) =>
    dailyRows(report, metric).find((r) => r.day === period.end)?.total
  const weekStartDate = addDays(
    period.end,
    -((new Date(period.end + 'T12:00Z').getUTCDay() - weekStart + 7) % 7),
  )
  const weekRows = dailyRows(report, 'apple_exercise_time').filter((r) => r.day >= weekStartDate)
  const weeklyWorkouts = history.filter((w) => w.day >= weekStartDate)

  const vo2 = dailyRows(report, 'vo2_max')
    .filter((r) => r.day >= addDays(period.end, 1 - fitness.days))
    .at(-1)
  const steps = today('step_count'),
    distance = today('walking_running_distance')
  const metrics = [
    { metric: 'step_count', label: 'Schritte', icon: Footprints, value: steps, unit: '' },
    {
      metric: 'walking_running_distance',
      label: 'Gehen & Laufen',
      icon: Route,
      value: distance == null ? null : distance / 1000,
      unit: 'km',
    },
    { metric: 'vo2_max', label: 'VO₂max', icon: Gauge, value: vo2?.latest, unit: 'ml/kg/min' },
  ]
  return (
    <>
      <section className="end-metrics" aria-label="Aktivität im Überblick">
        {metrics.map(({ metric, label, icon: Icon, value, unit }) => (
          <Card key={metric}>
            <h2>
              <Icon size={17} aria-hidden />
              {label}
            </h2>
            <div className="dash-number">
              {value == null ? (
                '—'
              ) : (
                <>
                  {activityNumber(metric, value)} <small>{unit}</small>
                </>
              )}
            </div>
            {metric === 'vo2_max' && vo2 && <small>{displayDate(vo2.day)}</small>}
            <Spark
              values={activitySeries(report, metric, addDays(period.end, -6), period.end).map(
                (p) => p.value,
              )}
            />
          </Card>
        ))}
      </section>
      <div className="end-grid">
        <Rings report={report} period={period} goals={ringGoals} />
        <Card className="end-goals">
          <h2>Tages- und Wochenziele</h2>
          <AmountRow
            label="Schritte heute"
            unit=""
            value={steps == null ? null : Math.round(steps)}
            goal={goals?.daily_steps}
          />
          <div>
            <AmountRow
              label="Training diese Woche"
              unit="min"
              value={weekRows.length ? weekRows.reduce((s, r) => s + r.total, 0) : null}
              goal={goals?.weekly_minutes}
            />
            {weekRows.length > 0 && (
              <small>
                Seit {displayDate(weekStartDate)} · {weekRows.length}{' '}
                {weekRows.length === 1 ? 'erfasster Tag' : 'erfasste Tage'}
              </small>
            )}
          </div>
        </Card>
        <ActivityChart
          report={report}
          metric={metric}
          choose={setMetric}
          end={period.end}
          days={range.days}
          change={range.setDays}
        />
        <ActivityChart
          report={report}
          metric="vo2_max"
          end={period.end}
          days={fitness.days}
          change={fitness.setDays}
        />
      </div>
      <Card className="end-history">
        <header>
          <h2 className="text-xl font-semibold">Trainingshistorie</h2>
          <Select aria-label="Sportart" value={sport} onChange={(e) => setSport(e.target.value)}>
            <option value="">Alle Sportarten</option>
            {sports.map((s) => (
              <option key={s} value={s}>
                {sportLabel(s)}
              </option>
            ))}
          </Select>
        </header>
        {workouts.length ? (
          <div className="divide-y divide-line">
            {workouts.map((w) => {
              const Icon = sportIcon(w.stage)
              const distance = w.performance?.workout_distance
              return (
                <details key={w.identity ?? w.at + w.stage + w.source}>
                  <summary>
                    <Icon size={19} aria-hidden />
                    <span>{sportLabel(w.stage)}</span>
                    <time dateTime={w.day}>{displayDate(w.day)}</time>
                    <span>
                      {num(w.value / 60, 'min')}{' '}
                      {w.metric === 'workout_elapsed' ? 'Zeitspanne' : ''}
                      {distance?.value != null ? ' · ' + num(distance.value / 1000, 'km') : ''}
                    </span>
                    <ChevronDown size={17} aria-hidden />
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
      <Card className="end-summary">
        <h2>Trainingsauswertung</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Value label="Einheiten im Zeitraum" value={num(history.length || null)} />
          <Value
            label="Erfasste Trainingsdauer"
            value={num(
              history.length ? history.reduce((s, w) => s + w.value, 0) / 60 : null,
              'min',
            )}
          />
          <Value label="Einheiten in dieser Woche" value={num(weeklyWorkouts.length || null)} />
        </div>
      </Card>
    </>
  )
}
