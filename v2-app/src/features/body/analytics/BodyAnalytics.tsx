import { useMemo, useState } from 'react'
import { Card, Input, ProgressBar, Select } from '../../../components/ui'
import { formatNumber, metrics, type BodySnapshot } from '../model'
import { BodyChart } from './BodyChart'
import { analyzeBody } from './analyze'
import { BodyInfo } from '../BodyInfo'
import {
  defaultWindow,
  dayInZone,
  displayDay,
  observations,
  resolvePeriod,
  sourceLabel,
  validWindow,
  type AnalysisMetric,
  type MeasurementWindow,
  type Period,
  type PeriodChoice,
} from './prepare'

export function BodyAnalytics({
  snapshot,
  timezone,
  now = new Date().toISOString(),
}: {
  snapshot: BodySnapshot
  timezone: string
  now?: string
}) {
  const [choice, setChoice] = useState<PeriodChoice>('90'),
    [custom, setCustom] = useState<Period>({
      start: dayInZone(now, timezone),
      end: dayInZone(now, timezone),
    })
  const [window, setWindow] = useState<MeasurementWindow>(defaultWindow),
    [metric, setMetric] = useState<AnalysisMetric>('weight')
  const today = dayInZone(now, timezone)
  const { current: measurements, settings: settingHistory } = snapshot
  const first = useMemo(
    () => observations(measurements, 'weight', settingHistory, timezone)[0]?.day,
    [measurements, settingHistory, timezone],
  )
  let period: Period = { start: today, end: today },
    periodError = ''
  try {
    period = resolvePeriod(choice, today, first, custom)
  } catch {
    periodError = 'Bitte einen gültigen Zeitraum ab 1900 bis heute wählen.'
  }
  const windowError = !validWindow(window)
  const result = useMemo(
    () =>
      analyzeBody(
        snapshot,
        timezone,
        windowError ? defaultWindow : window,
        { start: period.start, end: period.end },
        metric,
      ),
    [snapshot, timezone, windowError, window, period.start, period.end, metric],
  )
  const weightResult = useMemo(
    () =>
      metric === 'weight'
        ? result
        : analyzeBody(
            snapshot,
            timezone,
            windowError ? defaultWindow : window,
            { start: period.start, end: period.end },
            'weight',
          ),
    [metric, result, snapshot, timezone, windowError, window, period.start, period.end],
  )
  const progress = weightResult.progress
  const unit = metric === 'bmi' ? 'kg/m²' : metrics.find((m) => m.code === metric)!.unit
  const label = metric === 'bmi' ? 'BMI (berechnet)' : metrics.find((m) => m.code === metric)!.label
  const number = (value: number | null | undefined, suffix = unit) =>
    value === null || value === undefined ? '–' : `${formatNumber(value)} ${suffix}`
  const latest = weightResult.latest
  const rawInRange = result.all.filter((p) => p.day >= period.start && p.day <= period.end)
  const hasAvailableData =
    rawInRange.length > 0 ||
    (metric === 'weight' && [...result.seven, ...result.thirty].some((p) => p.value !== null))
  return (
    <section aria-label="Körperanalysen" className="space-y-4">
      <div hidden={Boolean(periodError || windowError)} className="body-strip">
        <div>
          <p className="flex min-h-11 items-center text-sm text-muted">
            {period.end === today ? 'Aktuelles Gewicht' : 'Gewicht am Zeitraumende'}
          </p>
          <p className="mt-1 text-3xl font-semibold">{number(latest?.value, 'kg')}</p>
          <p className="mt-1 text-xs text-muted">
            {latest ? `${displayDay(latest.day)} · ${sourceLabel(latest.source)}` : null}
          </p>
        </div>
        <div>
          <BodyInfo label="7-Tage-Trend">
            Mittel der repräsentativen Tagesgewichte in den letzten sieben Kalendertagen bis zum
            Zeitraumende. Mindestens vier Messtage; fehlende Tage werden nicht ergänzt. Messfenster{' '}
            {window.start}–{window.end} Uhr in {timezone}.
          </BodyInfo>
          <p className="mt-1 text-2xl font-semibold">
            {number(weightResult.endSeven?.value, 'kg')}
          </p>
        </div>
        <div className="min-w-0">
          <BodyInfo label="Zielfortschritt">
            Rechnerischer Fortschritt zwischen Ausgangs- und Zielgewicht, keine medizinische
            Bewertung. Grundlage:{' '}
            {progress?.trend ? '7-Tage-Trend' : 'letzte verfügbare Einzelmessung'}. Ein Ziel wird
            unter „Körpergröße & Ziel“ eingerichtet.
          </BodyInfo>
          <p className="mt-2 text-xl font-semibold">
            {!progress
              ? '–'
              : progress.maintenance
                ? 'Gewichtserhaltung'
                : !progress.started
                  ? 'Ziel noch nicht gestartet'
                  : progress.percent === null
                    ? '–'
                    : `${formatNumber(progress.percent)} %`}
          </p>
          {progress && (
            <p className="mt-1 text-sm text-muted">
              Ziel: {number(progress.goal.target_weight_kg, 'kg')}
              {!progress.trend && ' · Einzelmessung'}
            </p>
          )}
          {progress?.percent !== null && progress?.percent !== undefined && (
            <ProgressBar
              hideLabel
              label="Rechnerischer Zielfortschritt"
              value={progress.percent}
              max={100}
            />
          )}
        </div>
      </div>
      <Card className="body-chart-panel">
        <div className="body-controls">
          <h2 className="sr-only">Körperverlauf</h2>
          <label className="text-sm">
            <span className="sr-only">Messwert im Diagramm</span>
            <Select value={metric} onChange={(e) => setMetric(e.target.value as AnalysisMetric)}>
              {metrics.map((m) => (
                <option value={m.code} key={m.code}>
                  {m.label} ({m.unit})
                </option>
              ))}
              <option value="bmi">BMI (kg/m², berechnet)</option>
            </Select>
          </label>

          <label className="text-sm">
            <span className="sr-only">Zeitraum</span>
            <Select value={choice} onChange={(e) => setChoice(e.target.value as PeriodChoice)}>
              {[
                ['7', '7 Tage'],
                ['30', '30 Tage'],
                ['90', '90 Tage'],
                ['180', '180 Tage'],
                ['365', '1 Jahr'],
                ['all', 'Gesamter Zeitraum'],
                ['custom', 'Individueller Zeitraum'],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
        </div>
        {choice === 'custom' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Von
              <Input
                type="date"
                value={custom.start}
                max={today}
                onChange={(e) => setCustom({ ...custom, start: e.target.value })}
              />
            </label>
            <label>
              Bis
              <Input
                type="date"
                value={custom.end}
                max={today}
                onChange={(e) => setCustom({ ...custom, end: e.target.value })}
              />
            </label>
          </div>
        )}
        <BodyChart
          key={`${metric}-${choice}-${period.start}-${period.end}`}
          series={result.series}
          period={period}
          title={`${label} im Zeitverlauf`}
          unit={unit}
          hasMeasurements={hasAvailableData}
          settings={
            <div className="window-options">
              <p className="max-w-prose text-muted">
                Je Tag in {timezone}: erste gültige Gewichtsmessung im Fenster (Start
                einschließlich, Ende ausschließlich), sonst früheste Messung. Bei gleicher Uhrzeit
                entscheidet die stabile Messungs-ID. Andere Messwerte stammen ausschließlich aus
                derselben Tagesmessung; fehlende Werte bleiben Lücken. Einzelmessungen bleiben
                vollständig in der Historie. Änderungen des Fensters gelten nur für diese Ansicht
                und werden nicht gespeichert.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label>
                  Messfenster von
                  <Input
                    type="time"
                    value={window.start}
                    onChange={(e) => setWindow({ ...window, start: e.target.value })}
                  />
                </label>
                <label>
                  Messfenster bis
                  <Input
                    type="time"
                    value={window.end}
                    onChange={(e) => setWindow({ ...window, end: e.target.value })}
                  />
                </label>
              </div>
            </div>
          }
          validation={
            periodError || (windowError ? 'Bitte eine Startzeit vor der Endzeit wählen.' : '')
          }
        />
        {metric === 'weight' &&
          result.series.find((s) => s.id === 'target')?.points.length === 1 && (
            <BodyInfo
              label={`Ziel seit ${result.goal ? displayDay(dayInZone(result.goal.created_at, timezone)) : period.end}`}
            >
              Ziel erst seit{' '}
              {result.goal ? displayDay(dayInZone(result.goal.created_at, timezone)) : period.end}{' '}
              bekannt: Zielgewicht als Raute, Zielpfad als einzelner Kreis. Noch kein historischer
              Zielpfad.
            </BodyInfo>
          )}
      </Card>
      <div className="body-analysis-grid" hidden={Boolean(periodError || windowError)}>
        <Card>
          <h2>Zielentwicklung</h2>
          {progress ? (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {[
                ['Ausgangsgewicht', number(progress.goal.baseline_weight_kg, 'kg')],
                [
                  'Startdatum',
                  progress.goal.start_date ? displayDay(progress.goal.start_date) : 'Nicht gesetzt',
                ],
                ['Aktueller Bezugswert', number(progress.current, 'kg')],
                ['Gewichtsveränderung', number(progress.changed, 'kg')],
                ['Verbleibende Veränderung', number(progress.remainingWeight, 'kg')],
                [
                  'Zieltermin',
                  progress.goal.target_date
                    ? displayDay(progress.goal.target_date)
                    : 'Kein Zieltermin',
                ],
                [
                  'Verbleibende Zeit',
                  progress.remaining === null
                    ? 'Kein Zieltermin'
                    : progress.remaining < 0
                      ? `Zieltermin seit ${-progress.remaining} Tagen überschritten`
                      : `${progress.remaining} Tage`,
                ],
                ['Rechnerisch noch erforderlich', number(progress.requiredWeekly, 'kg/Woche')],
                ['Abweichung vom linearen Zielpfad', number(progress.deviation, 'kg')],
                [
                  'Zielstatus',
                  !progress.started
                    ? 'Noch nicht gestartet'
                    : progress.maintenance
                      ? 'Erhaltung: Abstand zum Ziel statt Prozentwert'
                      : progress.reached
                        ? 'Rechnerisch erreicht'
                        : 'Noch nicht erreicht',
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted">Kein Ziel eingerichtet</p>
          )}
        </Card>
        <div className="body-rates">
          <Card>
            <h2>Veränderungsraten</h2>
            <h3>Langfristig · bis zu 90 Tage</h3>
            {weightResult.rate ? (
              <dl className="grid gap-3 grid-cols-2">
                <div>
                  <dt>Pro Woche</dt>
                  <dd>{number(weightResult.rate.weekly, 'kg')}</dd>
                </div>
                <div>
                  <dt>Pro Monat</dt>
                  <dd>{number(weightResult.rate.monthly, 'kg')}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-muted">
                Mindestens vier Messtage über sieben Kalendertage erforderlich.
              </p>
            )}
          </Card>
          <Card>
            <h2>Prognose</h2>
            <p className="mt-3 text-sm" data-testid="forecast">
              {weightResult.forecast.date
                ? `Bedingte Zielschätzung: ungefähr ${displayDay(weightResult.forecast.date)}. `
                : 'Keine Zielprognose: '}
              {weightResult.forecast.reason}
            </p>
            {weightResult.forecast.fit && (
              <p className="mt-2 text-sm text-muted">
                Prognosebasis: {weightResult.forecast.fit.count} repräsentative Messtage über{' '}
                {weightResult.forecast.fit.span} Kalendertage, innerhalb der letzten höchstens 90
                Tage und ab Zielstart.
              </p>
            )}
          </Card>
        </div>
        <Card>
          <h2>Statistik</h2>
          <h3 className="my-3 font-semibold">
            {label} · {displayDay(period.start)} bis {displayDay(period.end)}
          </h3>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            {[
              ['Gültige Einzelmessungen', String(result.stats.measurements)],
              ['Repräsentative Messtage', String(result.stats.days)],
              ['Durchschnitt', number(result.stats.mean)],
              ['Median', number(result.stats.median)],
              ['Minimum', number(result.stats.min)],
              ['Maximum', number(result.stats.max)],
              ['Veränderung erster → letzter Tag', number(result.stats.change)],
              ['Datenvollständigkeit', `${formatNumber(result.stats.coverage * 100)} %`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2>Monatsvergleich</h2>
          <h3>Monatsmittel und Differenz zum Vormonat</h3>
          <ul className="body-months">
            {result.months.map((month) => (
              <li key={month.month} className="border-t border-line pt-3">
                <div>
                  <strong>
                    {new Date(month.month + '-01T12:00Z').toLocaleDateString('de-DE', {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </strong>
                  <small className="block text-muted">
                    {month.days}/{month.calendarDays} Tage · {month.measurements} Messungen
                    {!month.isFull && ' · Teilmonat'}
                  </small>
                </div>
                <div className="text-right">
                  {number(month.mean)}
                  <small className="block text-muted">Δ {number(month.delta)}</small>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  )
}
