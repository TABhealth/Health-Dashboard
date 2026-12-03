import { Link } from 'react-router-dom'
import { Scale } from 'lucide-react'
import { Card } from '../../components/ui'
import { useBodyDashboard } from './bodyDashboardState'
import { formatNumber, measuredDate } from './model'
import { BodyInfo } from './BodyInfo'
export function BodyWeightCard() {
  const { analysis, snapshot, status, change, changeLabel } = useBodyDashboard()
  const measurement = snapshot?.current[0]
  return (
    <Card className="p-3 sm:p-5" aria-label="Gewicht im Hauptdashboard">
      <div className="flex items-center justify-between">
        <BodyInfo label="Gewicht">
          Letzte Gewichtsmessung. 7-Tage-Trend im Standard-Messfenster 04–10 Uhr, mindestens vier
          Messtage. {changeLabel && `Veränderung: ${changeLabel.toLocaleLowerCase('de-DE')}.`}
          Fehlende Tage bleiben ohne Messwert.
        </BodyInfo>
        <Scale size={19} className="text-primary" />
      </div>
      <p className="mt-2 text-xl font-semibold sm:mt-5 sm:text-2xl">
        {analysis?.latest ? `${formatNumber(analysis.latest.value)} kg` : '—'}
      </p>
      {status === 'ready' && analysis && (
        <>
          <p className="mt-1 text-xs text-muted">
            {analysis.endSeven.value !== null
              ? `7-Tage-Trend: ${formatNumber(analysis.endSeven.value)} kg`
              : '7-Tage-Trend: mindestens 4 Messtage erforderlich.'}
          </p>
          {change !== null && (
            <p className="mt-1 text-xs text-muted">
              {changeLabel.includes('Vorwoche') ? 'Zur Vorwoche' : 'Zur letzten Messung'}:{' '}
              {change > 0 ? '+' : ''}
              {formatNumber(change)} kg
            </p>
          )}
        </>
      )}
      <p className="mt-1 text-sm text-muted">
        {status === 'loading'
          ? 'Wird geladen …'
          : status === 'error'
            ? 'Gewicht konnte nicht geladen werden.'
            : measurement
              ? measuredDate(measurement)
              : 'Noch kein Körpergewicht erfasst.'}
      </p>
      {status !== 'empty' && (
        <Link
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          to="/koerper"
        >
          Körperentwicklung
        </Link>
      )}
    </Card>
  )
}
