import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, Button, EmptyState, ErrorState, LoadingState } from '../../components/ui'
import { BodyChart } from './analytics/BodyChart'
import { useBodyDashboard } from './bodyDashboardState'
export function BodyDashboardChart() {
  const { period, measurements, status, refresh } = useBodyDashboard()
  return (
    <Card className="dash-panel dash-weight" aria-label="Gewichtsentwicklung im Hauptdashboard">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2>Gewichtsentwicklung</h2>

        <Link
          to="/koerper"
          aria-label="Gewichtsentwicklung in Körperentwicklung öffnen"
          className="inline-flex size-11 shrink-0 items-center justify-end text-primary"
        >
          <ArrowUpRight size={17} aria-hidden />
        </Link>
      </div>

      {status === 'loading' ? (
        <LoadingState>Gewichtsentwicklung wird geladen …</LoadingState>
      ) : status === 'error' ? (
        <>
          <ErrorState>Gewichtsentwicklung konnte nicht geladen werden.</ErrorState>
          <Button variant="secondary" onClick={refresh}>
            Erneut laden
          </Button>
        </>
      ) : period ? (
        <BodyChart
          compact
          floatingTooltip
          compactCaption={null}
          series={[
            {
              id: 'raw',
              label: 'Gewicht',
              color: 'var(--primary)',
              points: measurements,
              connectPoints: 'consecutive',
            },
          ]}
          period={period}
          unit="kg"
          title="Gewichtsentwicklung"
          hasMeasurements={measurements.length > 0}
        />
      ) : (
        <EmptyState>Noch kein Körpergewicht erfasst.</EmptyState>
      )}
    </Card>
  )
}
