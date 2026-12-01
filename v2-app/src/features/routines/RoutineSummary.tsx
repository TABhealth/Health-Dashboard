import { useContext, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Temporal } from '@js-temporal/polyfill'
import { AuthContext } from '../auth/AuthContext'
import { createRoutineService } from './service'
import { Card, ProgressBar } from '../../components/ui'

export function RoutineSummary() {
  const auth = useContext(AuthContext)
  if (!auth?.session) return null
  return <Summary key={auth.session.user.id} client={auth.client} />
}
function Summary({
  client,
}: {
  client: NonNullable<React.ContextType<typeof AuthContext>>['client']
}) {
  const service = useMemo(() => createRoutineService(client), [client])
  const [result, setResult] = useState<Awaited<ReturnType<typeof service.dayPlan>>>()
  const [week, setWeek] = useState<Awaited<ReturnType<typeof service.weekPlan>>>()
  useEffect(() => {
    let active = true
    let generation = 0
    const load = async () => {
      const current = ++generation
      setResult(undefined)
      setWeek(undefined)
      const catalog = await service.catalog()
      if (!catalog.ok) {
        if (active && current === generation) setResult(catalog)
        return
      }
      const today = Temporal.Now.instant()
        .toZonedDateTimeISO(catalog.data.timezone)
        .toPlainDate()
        .toString()
      const [r, w] = await Promise.all([service.dayPlan(today), service.weekPlan(today)])
      if (active && current === generation) {
        setResult(r)
        setWeek(w)
      }
    }
    const timer = window.setTimeout(() => void load(), 0)
    window.addEventListener('focus', load)
    return () => {
      active = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', load)
    }
  }, [service])
  return (
    <Card>
      <h2 className="text-xl font-semibold">Deine Routinen heute</h2>
      {!result ? (
        <p role="status">Wird geladen …</p>
      ) : !result.ok ? (
        <p role="alert">{result.error.message}</p>
      ) : (
        <>
          <p>
            {result.data.progress.completed} erledigt · {result.data.progress.open} offen
          </p>
          {result.data.progress.ratio !== null && result.data.progress.planned > 0 && (
            <ProgressBar
              label="Tagesfortschritt"
              value={result.data.progress.completed}
              max={result.data.progress.planned}
            />
          )}
          {result.data.upcoming.slice(0, 3).map((a) => (
            <p key={a.id}>
              {a.localTime || 'Ohne Uhrzeit'} · {a.title} ·{' '}
              {a.category === 'tasks' ? 'Aufgaben' : a.category} ·{' '}
              {a.status === 'moved' ? 'Verschoben' : 'Geplant'}
            </p>
          ))}
          {!result.data.activities.length && !result.data.weeklyTargets.length && (
            <p>Noch keine Routinen für heute. Starte mit deiner ersten Routine.</p>
          )}
        </>
      )}
      <h3 className="mt-4 font-semibold">Aktuelle Woche</h3>
      {!week ? (
        <p role="status">Wochenübersicht wird geladen …</p>
      ) : !week.ok ? (
        <p role="alert">{week.error.message}</p>
      ) : (
        <>
          <p>
            {week.data.progress.completed} erledigt · {week.data.progress.open} offen ·{' '}
            {week.data.progress.paused} ausgesetzt
          </p>
          <div className="mt-3 grid grid-cols-7 gap-1">
            {week.data.days.map((day) => (
              <div
                key={day.date}
                className="min-w-0 rounded-lg bg-surface px-1 py-2 text-center text-xs"
                title={`${day.date}: ${day.progress.completed} erledigt, ${day.progress.open} offen, ${day.progress.paused} ausgesetzt`}
              >
                <p>
                  {new Intl.DateTimeFormat('de-DE', {
                    weekday: 'short',
                    timeZone: 'UTC',
                  }).format(new Date(`${day.date}T12:00:00Z`))}
                </p>
                {day.progress.ratio === null ? (
                  <span aria-label="Keine bewertbaren Verpflichtungen" className="text-muted">
                    —
                  </span>
                ) : (
                  <progress
                    aria-label={`${day.date}: Tagesfortschritt`}
                    className="mt-2 block h-1.5 w-full accent-primary"
                    value={day.progress.completed}
                    max={day.progress.planned}
                  />
                )}
              </div>
            ))}
          </div>
          {week.data.weeklyTargets.map((t) => (
            <p key={`${t.routineId}:${t.weekStart}`}>
              Flexibles Wochenziel: {t.progress.completed} von {t.target}
            </p>
          ))}
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-4">
        <Link to="/mein-tag">Mein Tag und Aufgabe erstellen</Link>
        <Link to="/wochenplan">Wochenübersicht</Link>
        <Link to="/routinen">Routine erstellen</Link>
      </div>
    </Card>
  )
}
