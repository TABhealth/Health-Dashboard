import { Scale } from 'lucide-react'
import { Metric } from '../dashboard/Elements'
import { useBodyDashboard } from './bodyDashboardState'
import { formatNumber, measuredDate } from './model'
import { addDays } from './analytics/prepare'
export function BodyWeightCard() {
  const { analysis, snapshot, status, change, changeLabel } = useBodyDashboard()
  const m = snapshot?.current[0]
  const values = new Map(analysis?.dailyWeights.map((x) => [x.day, x.value]))
  return (
    <Metric
      minimalOnPhone
      title="Gewicht"
      path="/koerper"
      icon={Scale}
      value={analysis?.latest ? formatNumber(analysis.latest.value) + ' kg' : '—'}
      values={
        analysis?.latest
          ? Array.from(
              { length: 7 },
              (_, i) => values.get(addDays(analysis.endSeven.day, i - 6)) ?? null,
            )
          : []
      }
      detail={
        status === 'loading' ? (
          'Wird geladen …'
        ) : status === 'error' ? (
          'Gewicht konnte nicht geladen werden.'
        ) : !m || !analysis?.latest ? null : (
          <>
            {analysis?.endSeven.value != null ? (
              <span>7-Tage-Trend: {formatNumber(analysis.endSeven.value)} kg</span>
            ) : (
              <span title={measuredDate(m)}>7-Tage-Trend: mindestens 4 Messtage erforderlich.</span>
            )}
            {change !== null && (
              <span className="block" title={measuredDate(m)}>
                {changeLabel.includes('Vorwoche') ? 'Zur Vorwoche' : 'Zur letzten Messung'}:{' '}
                {formatNumber(change)} kg
              </span>
            )}
          </>
        )
      }
    />
  )
}
