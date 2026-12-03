// Dev-browser test fixture only, never imported by the application entry point.
import { createRoot } from 'react-dom/client'
import { BodyChart, type ChartSeries } from '../features/body/analytics/BodyChart'
import { syntheticHistory, syntheticGoal } from '../features/body/analytics/synthetic'
import { analyzeBody } from '../features/body/analytics/analyze'
import { dayNumber, defaultWindow } from '../features/body/analytics/prepare'
export function renderHistoricalChartFixture() {
  const snapshot = syntheticHistory('2026-01-01', 90)
  snapshot.settings.push(
    syntheticGoal({
      id: 'goal-2',
      revision: 2,
      created_at: '2026-02-01T10:00:00Z',
      target_weight_kg: 92,
    }),
  )
  const period = { start: '2026-01-01', end: '2026-03-31' }
  const series: ChartSeries[] = analyzeBody(snapshot, 'UTC', defaultWindow, period).series.filter(
    (s) => s.id === 'path' || s.id === 'target',
  )
  series.push({
    id: 'isolated',
    label: 'Isolierte Werte',
    color: 'var(--primary)',
    points: [
      { day: '2026-01-01', x: dayNumber('2026-01-01'), value: 81, source: 'manual' },
      { day: '2026-01-04', x: dayNumber('2026-01-04'), value: 83, source: 'manual' },
    ],
  })
  const container = document.createElement('div')
  container.id = 'chart-fixture'
  Object.assign(container.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '9999',
    padding: '24px',
    overflow: 'auto',
    background: 'var(--card)',
  })
  document.body.append(container)
  createRoot(container).render(
    <>
      <h1>Synthetische Diagramm-Testfixture · keine Demo-Historie</h1>
      <BodyChart
        series={series}
        period={period}
        title="Historische Zielpfade und isolierte Werte"
        unit="kg"
      />
    </>,
  )
}
