import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, Button, EmptyState, ErrorState, LoadingState } from '../../components/ui'
import { BodyChart } from './analytics/BodyChart'
import { useBodyDashboard } from './bodyDashboardState'
import { BodyInfo } from './BodyInfo'
export function BodyDashboardChart() {
  const { analysis, status, refresh } = useBodyDashboard()
  const series = analysis?.series.filter((s) => s.id === 'daily' || s.id === 'seven') ?? []
  return (
    <Card className="dash-panel dash-weight" aria-label="Gewichtsentwicklung im Hauptdashboard">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <BodyInfo heading label="Gewichtsentwicklung">
            Letzte 30 Kalendertage. Tageswerte als Punkte, 7-Tage-Trend als kräftige Linie.
            Standard-Messfenster 04–10 Uhr in der gespeicherten Nutzerzeitzone; mindestens vier
            Messtage pro Trendfenster. Keine Ergänzung fehlender Messungen.
          </BodyInfo>
        </div>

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
      ) : analysis ? (
        <BodyChart
          compact
          compactCaption="30 Tage · Messungen und 7-Tage-Trend"
          series={series}
          period={{ start: analysis.seven[0].day, end: analysis.endSeven.day }}
          unit="kg"
          title="Gewichtsentwicklung"
          hasMeasurements={series.some((s) => s.points.length > 0)}
        />
      ) : (
        <EmptyState>Noch kein Körpergewicht erfasst.</EmptyState>
      )}
    </Card>
  )
}
