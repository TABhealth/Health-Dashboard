import { Link } from 'react-router-dom'
import { Card, Button, EmptyState, ErrorState, LoadingState } from '../../components/ui'
import { BodyChart } from './analytics/BodyChart'
import { useBodyDashboard } from './bodyDashboardState'
import { BodyInfo } from './BodyInfo'
export function BodyDashboardChart() {
  const { analysis, status, refresh } = useBodyDashboard()
  const series = analysis?.series.filter((s) => s.id === 'daily' || s.id === 'seven') ?? []
  return (
    <Card className="xl:col-span-2" aria-label="Gewichtsentwicklung im Hauptdashboard">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <BodyInfo heading label="Gewichtsentwicklung">
            Letzte 30 Kalendertage. Tageswerte als Punkte, 7-Tage-Trend als kräftige Linie.
            Standard-Messfenster 04–10 Uhr in der gespeicherten Nutzerzeitzone; mindestens vier
            Messtage pro Trendfenster. Keine Ergänzung fehlender Messungen.
          </BodyInfo>
        </div>
        {status !== 'empty' && (
          <Link
            to="/koerper"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          >
            Analyse öffnen
          </Link>
        )}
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
