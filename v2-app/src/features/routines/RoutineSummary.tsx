import { Checklist } from '../supplements/Checklist'
import { setActivity } from './actions'
import type { Activity } from './engine'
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
  const [revision, refresh] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const reload = () => refresh((n) => n + 1)
  async function mark(a: Activity) {
    if (!result?.ok || busy) return
    wait(true)
    fail('')
    try {
      const r = await setActivity(
        service,
        result.data,
        a,
        a.status === 'completed' ? 'planned' : 'completed',
      )
      if (!r.ok) fail(r.error.message)
    } catch {
      fail('Änderung nicht bestätigt.')
    } finally {
      reload()
      wait(false)
    }
  }
  useEffect(() => {
    let active = true
    let generation = 0
    const load = async () => {
      const current = ++generation
      setResult(undefined)
      setWeek(undefined)
      const catalog = await service.catalog()
      if (!active || current !== generation) return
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
  }, [service, revision])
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
          {error && <p role="alert">{error}</p>}
          <div className="divide-y divide-line">
            {result.data.activities.map((a) =>
              a.automatic === 'supplements' ? (
                <div key={a.id} className="py-3">
                  <Link className="font-semibold text-primary" to="/supplements">
                    Supplements
                  </Link>
                  <Checklist
                    key={revision}
                    compact
                    date={a.date}
                    entries={result.data.supplementDays.get(a.date)!}
                    refresh={(message) => {
                      fail(message)
                      reload()
                    }}
                  />
                </div>
              ) : (
                <div key={a.id ?? 'task'} className="flex items-center gap-3 py-2">
                  {(!a.automatic || a.automatic === 'mobility') &&
                  a.status !== 'paused' &&
                  !a.timeResolution?.state?.startsWith('invalid') ? (
                    <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-primary"
                        checked={a.status === 'completed'}
                        disabled={busy || a.automatic === 'mobility'}
                        onChange={a.automatic ? undefined : () => void mark(a)}
                      />
                      <span
                        className={`min-w-0 break-words ${a.status === 'completed' ? 'text-muted line-through' : ''}`}
                      >
                        {a.title}
                      </span>
                      {a.automatic === 'mobility' && (
                        <span className="sr-only">
                          {a.status === 'completed'
                            ? 'Automatisch erledigt'
                            : 'Automatisch nach dem Training'}
                        </span>
                      )}
                    </label>
                  ) : (
                    <span>
                      {a.title} ·{' '}
                      {a.status === 'paused'
                        ? 'Ausgesetzt'
                        : a.status === 'completed'
                          ? 'Automatisch erledigt'
                          : 'Im Modul prüfen'}
                    </span>
                  )}
                  {a.localTime && (
                    <span className="text-sm text-muted">{a.localTime.slice(0, 5)}</span>
                  )}
                  {a.modulePath && (
                    <Link
                      className="inline-flex min-h-11 shrink-0 items-center text-primary"
                      to={a.modulePath}
                    >
                      Öffnen
                    </Link>
                  )}
                </div>
              ),
            )}
          </div>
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
            <div key={t.routineId + ':' + t.weekStart}>
              {t.title && <strong>{t.title}</strong>}
              <p>
                Flexibles Wochenziel: {t.progress.completed} von {t.target}
              </p>
            </div>
          ))}
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-4">
        <Link to="/mein-tag">Mein Tag</Link>
        <Link to="/wochenplan">Wochenplan</Link>
        <Link to="/routinen">Routinen</Link>
      </div>
    </Card>
  )
}
