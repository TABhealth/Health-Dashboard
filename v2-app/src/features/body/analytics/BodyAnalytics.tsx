import { useMemo, useState } from 'react'
import { Card, ErrorState, Input, ProgressBar, Select } from '../../../components/ui'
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
    value === null || value === undefined ? 'Nicht verfügbar' : `${formatNumber(value)} ${suffix}`
  const latest = weightResult.latest
  const rawInRange = result.all.filter((p) => p.day >= period.start && p.day <= period.end)
  const hasAvailableData =
    rawInRange.length > 0 ||
    (metric === 'weight' && [...result.seven, ...result.thirty].some((p) => p.value !== null))
  return (
    <section aria-label="Körperanalysen" className="space-y-4">
      <div
        hidden={Boolean(periodError || windowError)}
        className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3"
      >
        <div>
          <p className="flex min-h-11 items-center text-sm text-muted">
            {period.end === today ? 'Aktuelles Gewicht' : 'Gewicht am Zeitraumende'}
          </p>
          <p className="mt-1 text-3xl font-semibold">{number(latest?.value, 'kg')}</p>
          <p className="mt-1 text-xs text-muted">
            {latest
              ? `${displayDay(latest.day)} · ${sourceLabel(latest.source)}`
              : 'Noch keine Gewichtsmessung.'}
          </p>
        </div>
        <div>
          <BodyInfo label="7-Tage-Trend">
            Mittel der repräsentativen Tagesgewichte in den letzten sieben Kalendertagen bis zum
            Zeitraumende. Mindestens vier Messtage; fehlende Tage werden nicht ergänzt. Messfenster{' '}
            {window.start}–{window.end} Uhr in {timezone}.
            <p>
              Veränderungsrate: lineare Regression über höchstens 90 Kalendertage, keine Prognose.
            </p>
          </BodyInfo>
          <p className="mt-1 text-2xl font-semibold">
            {number(weightResult.endSeven?.value, 'kg')}
          </p>
          <p className="mt-1 text-xs text-muted">
            {weightResult.rate
              ? number(weightResult.rate.weekly, 'kg/Woche')
              : `${weightResult.endSeven?.count ?? 0}/7 Messtage · mindestens 4 erforderlich`}
          </p>
        </div>
        <div className="min-[360px]:col-span-2 lg:col-span-1">
          <BodyInfo label="Zielfortschritt">
            Rechnerischer Fortschritt zwischen Ausgangs- und Zielgewicht, keine medizinische
            Bewertung. Grundlage:{' '}
            {progress?.trend ? '7-Tage-Trend' : 'letzte verfügbare Einzelmessung'}. Ein Ziel wird
            unter „Körpergröße & Ziel“ eingerichtet.
          </BodyInfo>
          <p className="mt-2 text-xl font-semibold">
            {!progress
              ? 'Kein Ziel eingerichtet'
              : progress.maintenance
                ? 'Gewichtserhaltung'
                : !progress.started
                  ? 'Ziel noch nicht gestartet'
                  : progress.percent === null
                    ? 'Keine Daten'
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
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold">Körperverlauf</h2>
          <label className="text-sm">
            Zeitraum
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
        <label className="block max-w-lg text-sm">
          Messwert im Diagramm
          <Select value={metric} onChange={(e) => setMetric(e.target.value as AnalysisMetric)}>
            {metrics.map((m) => (
              <option value={m.code} key={m.code}>
                {m.label} ({m.unit})
              </option>
            ))}
            <option value="bmi">BMI (kg/m², berechnet)</option>
          </Select>
        </label>
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-3">Tagesauswahl und Messfenster</summary>
          <p className="max-w-prose text-muted">
            Je Tag in {timezone}: erste gültige Gewichtsmessung im Fenster (Start einschließlich,
            Ende ausschließlich), sonst früheste Messung. Bei gleicher Uhrzeit entscheidet die
            stabile Messungs-ID. Andere Messwerte stammen ausschließlich aus derselben Tagesmessung;
            fehlende Werte bleiben Lücken. Einzelmessungen bleiben vollständig in der Historie.
            Änderungen des Fensters gelten nur für diese Ansicht und werden nicht gespeichert.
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
        </details>
        {periodError || windowError ? (
          <ErrorState>{periodError || 'Bitte eine Startzeit vor der Endzeit wählen.'}</ErrorState>
        ) : (
          <BodyChart
            key={`${metric}-${choice}-${period.start}-${period.end}`}
            series={result.series}
            period={period}
            title={`${label} im Zeitverlauf`}
            unit={unit}
            hasMeasurements={hasAvailableData}
            collapseControls
          />
        )}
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
        <details className="text-xs text-muted">
          <summary className="min-h-11 cursor-pointer py-3">Berechnungsregeln</summary>
          <p className="max-w-prose">
            7-Tage-Mittel ab 4 Messtagen, 30-Tage-Mittel ab 15 Messtagen; technische Produktregeln,
            keine medizinischen Grenzwerte. Statistiken gewichten jeden repräsentativen Tag gleich.
            Geschätzte Waagenwerte bleiben Schätzungen. Der Zielpfad ist nur eine rechnerische
            Orientierung.
          </p>
        </details>
      </Card>
      <details hidden={Boolean(periodError || windowError)} className="border-t border-line py-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          Ziel, Veränderungsraten und Prognose
        </summary>
        <p className="my-2 text-sm text-muted">
          Stand {displayDay(period.end)}. Historische Ziele werden anhand des damals gespeicherten
          Konfigurationsstands gewählt. Ohne 7-Tage-Trend wird die letzte Einzelmessung ausdrücklich
          verwendet; sie kann älter sein.
        </p>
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
          <p className="text-sm text-muted">Noch kein Gewichtsziel eingerichtet.</p>
        )}
        <p className="mt-4 text-sm">
          Beobachtete Rate (letzte höchstens 90 Kalendertage):{' '}
          {weightResult.rate
            ? `${number(weightResult.rate.weekly, 'kg/Woche')} · ${number(weightResult.rate.monthly, 'kg/Monat')}`
            : 'Mindestens vier Messtage über sieben Kalendertage erforderlich.'}
        </p>
        <p className="mt-3 text-sm" data-testid="forecast">
          {weightResult.forecast.date
            ? `Bedingte Zielschätzung: ungefähr ${displayDay(weightResult.forecast.date)}. `
            : 'Keine Zielprognose: '}
          {weightResult.forecast.reason}
        </p>
        {weightResult.forecast.fit && (
          <p className="mt-2 text-sm text-muted">
            Prognosebasis: {weightResult.forecast.fit.count} repräsentative Messtage über{' '}
            {weightResult.forecast.fit.span} Kalendertage, innerhalb der letzten höchstens 90 Tage
            und ab Zielstart.
          </p>
        )}
        <p className="mt-2 max-w-prose text-xs text-muted">
          Lineare Regression auf tatsächlichen Tagesabständen; Monat = 30,4375 Tage. Prognose ab 14
          Messtagen über 28 Kalendertage, letzter Messung höchstens 7 Tage alt und hinreichend
          stabiler Richtung. Keine Aussage über tatsächlich aufgebaute Muskel- oder Fettmasse.
        </p>
      </details>
      <details hidden={Boolean(periodError || windowError)} className="border-t border-line py-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          Statistik und Monatsvergleich
        </summary>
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
        <p className="my-3 max-w-prose text-xs text-muted">
          Monatsmittel aus repräsentativen Tageswerten. Vergleich zum direkt vorherigen Monat nur
          bei zwei vollständigen Monaten mit jeweils mindestens vier Messtagen und 50 % Abdeckung.
          Laufende oder angeschnittene Monate werden nicht wie vollständige Monate verglichen.
        </p>
        <ul className="space-y-3 text-sm">
          {result.months.map((month) => (
            <li key={month.month} className="border-t border-line pt-3">
              <strong>{month.month}</strong> ·{' '}
              {month.isFull
                ? 'Vollständiger Kalenderzeitraum'
                : 'Unvollständiger / angeschnittener Monat'}
              <p>
                {month.measurements} Einzelmessungen · {month.days}/{month.calendarDays} Tage ·
                Mittel {number(month.mean)} · Veränderung zum Vormonat {number(month.delta)}
              </p>
            </li>
          ))}
        </ul>
      </details>
      <details hidden={Boolean(periodError || windowError)} className="border-t border-line py-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          Datenqualität und Messwertverfügbarkeit
        </summary>
        <p className="my-3 text-sm">
          {label}: {result.stats.days} Messtage von {result.stats.calendarDays} ·{' '}
          {result.stats.missingDays} fehlende Tage ·{' '}
          {formatNumber(result.stats.measurements / result.stats.calendarDays)} Messungen pro
          Kalendertag.
        </p>
        <p className="text-sm">
          Letzte Gewichtsmessung:{' '}
          {latest ? `${displayDay(latest.day)} · ${sourceLabel(latest.source)}` : 'Nicht vorhanden'}
          . 7-Tage-Basis: {weightResult.endSeven?.count ?? 0}/7 Tage; 30-Tage-Basis:{' '}
          {weightResult.endThirty?.count ?? 0}/30 Tage.{' '}
          {weightResult.endThirty?.value === null
            ? '30-Tage-Trend nicht ausreichend belegt.'
            : '30-Tage-Trend verfügbar.'}
        </p>
        <ul className="my-3 grid gap-2 text-sm sm:grid-cols-2">
          {[
            ...metrics.map((m) => ({ code: m.code, label: m.label })),
            { code: 'bmi' as const, label: 'BMI (berechnet)' },
          ].map((m) => {
            const available = observations(
              snapshot.current,
              m.code,
              snapshot.settings,
              timezone,
            ).filter((p) => p.day >= period.start && p.day <= period.end)
            return (
              <li key={m.code}>
                {m.label}: {available.length} gültige Einzelwerte
                {available.some((p) => p.kind === 'estimated') ? ' · enthält Schätzwerte' : ''}
              </li>
            )
          })}
        </ul>
        <p className="text-xs text-muted">
          Datenqualität beschreibt die Erfassung, keinen Gesundheitsscore. Keine Ergänzung fehlender
          Werte aus anderen Messungen; keine künstlichen Nullwerte.
        </p>
      </details>
    </section>
  )
}
