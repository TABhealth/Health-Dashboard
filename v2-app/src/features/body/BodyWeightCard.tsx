import { Scale } from 'lucide-react'
import { Metric } from '../dashboard/Elements'
import { useBodyDashboard } from './bodyDashboardState'
import { formatNumber } from './model'
export function BodyWeightCard() {
  const { measurements, period } = useBodyDashboard()
  const latest = measurements.at(-1)
  return (
    <Metric
      title="Gewicht"
      path="/koerper"
      icon={Scale}
      value={latest && latest.day === period?.end ? formatNumber(latest.value) + ' kg' : '—'}
      values={[]}
    />
  )
}
