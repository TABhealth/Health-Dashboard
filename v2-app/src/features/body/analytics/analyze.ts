import type { BodySnapshot } from '../model.ts'
import {
  addDays,
  dayNumber,
  dayInZone,
  inPeriod,
  observations,
  representativeMeasurements,
  type AnalysisMetric,
  type MeasurementWindow,
  type Period,
} from './prepare.ts'
import { monthlyComparisons, regression, rollingAverage, statistics } from './statistics.ts'
import { forecast, goalAt, goalPath, goalProgress } from './goals.ts'
import type { ChartPoint, ChartSeries } from './BodyChart'

export function analyzeBody(
  snapshot: BodySnapshot,
  zone: string,
  window: MeasurementWindow,
  period: Period,
  metric: AnalysisMetric = 'weight',
) {
  const representatives = representativeMeasurements(snapshot.versions, zone, window)
  const all = observations(snapshot.current, metric, snapshot.settings, zone),
    daily = observations(representatives, metric, snapshot.settings, zone)
  const weights = observations(snapshot.current, 'weight', snapshot.settings, zone),
    dailyWeights = observations(representatives, 'weight', snapshot.settings, zone)
  const seven = rollingAverage(dailyWeights, period, 7),
    thirty = rollingAverage(dailyWeights, period, 30)
  const endSeven = seven[seven.length - 1],
    endThirty = thirty[thirty.length - 1]
  const latest = [...weights].reverse().find((p) => p.day <= period.end)
  const current = endSeven?.value ?? latest?.value ?? null
  const goal = goalAt(snapshot.settings, period.end, zone)
  const goalPoints: ChartPoint[] = [],
    targets: ChartPoint[] = []
  const timeline = [...snapshot.settings]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.revision - b.revision)
    .map((s) => ({ setting: s, day: dayInZone(s.created_at, zone) }))
  let settingIndex = 0,
    active: typeof goal
  for (let day = period.start; day <= period.end; day = addDays(day, 1)) {
    while (settingIndex < timeline.length && timeline[settingIndex].day <= day) {
      const next = timeline[settingIndex++].setting
      if (!active || next.revision > active.revision) active = next
    }
    const path = goalPath(active, day)
    if (path !== null)
      goalPoints.push({
        day,
        x: dayNumber(day) + 0.5,
        value: path,
        source: 'goal',
        kind: 'calculated',
        segment: active!.id,
      })
    if (
      active?.target_weight_kg !== null &&
      active?.target_weight_kg !== undefined &&
      active.start_date &&
      day >= active.start_date
    )
      targets.push({
        day,
        x: dayNumber(day) + 0.5,
        value: active.target_weight_kg,
        source: 'goal',
        kind: 'calculated',
        segment: active.id,
      })
  }
  const trend = (points: typeof seven) =>
    points
      .filter((p) => p.value !== null)
      .map((p) => ({
        day: p.day,
        x: dayNumber(p.day) + 0.5,
        value: p.value!,
        source: 'trend',
        kind: 'calculated',
      }))
  const series: ChartSeries[] = [
    {
      id: 'raw',
      label: 'Einzelmessungen',
      color: 'var(--muted)',
      points: inPeriod(all, period),
      dots: true,
      initiallyVisible: false,
    },
    {
      id: 'daily',
      label: 'Tagesauswahl',
      color: 'var(--muted)',
      points: inPeriod(daily, period).map((p) => ({ ...p, x: dayNumber(p.day) + 0.5 })),
      dots: true,
    },
  ]
  if (metric === 'weight')
    series.push(
      {
        id: 'seven',
        label: '7-Tage-Trend',
        color: 'var(--primary)',
        width: 3.5,
        points: trend(seven),
        explanation: 'Kräftige Linie; mindestens 4 Messtage je 7 Kalendertage.',
      },
      {
        id: 'thirty',
        label: '30-Tage-Trend',
        color: 'var(--ink)',
        dash: '8 4',
        width: 2.5,
        points: trend(thirty),
        initiallyVisible: true,
        explanation: 'Gestrichelte Linie; mindestens 15 Messtage je 30 Kalendertage.',
      },
      {
        id: 'path',
        initiallyVisible: false,
        label: 'Zielpfad',
        color: 'var(--muted)',
        dash: '2 4',
        points: goalPoints,
        explanation:
          goalPoints.length === 1
            ? 'Erst ein bekannter Zieltag: Punkt statt historischer Linie.'
            : 'Nur ab der jeweils gespeicherten Zielversion; keine rückwirkend erfundenen Ziele.',
      },
      {
        id: 'target',
        initiallyVisible: false,
        label: 'Zielgewicht',
        color: 'var(--primary)',
        points: targets,
        explanation:
          targets.length === 1
            ? 'Einzelner Zielpunkt als Raute.'
            : 'Bekanntes Zielgewicht je Tag; Raute bei isolierten Zielpunkten.',
      },
    )
  const ratePoints = dailyWeights.filter(
    (p) => p.day >= addDays(period.end, -89) && p.day <= period.end,
  )
  const rate = regression(ratePoints)
  return {
    all,
    daily,
    weights,
    dailyWeights,
    series,
    seven,
    thirty,
    endSeven,
    endThirty,
    latest,
    current,
    goal,
    progress: goalProgress(goal, period.end, current, endSeven?.value !== null),
    forecast: forecast(dailyWeights, goal, period.end, current),
    rate: rate && rate.span >= 7 && ratePoints.length >= 4 ? rate : null,
    stats: statistics(all, daily, period),
    months: monthlyComparisons(all, daily, period, period.end),
  }
}
