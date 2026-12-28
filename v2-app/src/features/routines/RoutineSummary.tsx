import { DailyCounter } from './DailyCounter'
import type { ReactNode } from 'react'
import { Panel } from '../dashboard/Elements'
import { minutes } from '../mobility/model'
import { Checklist } from '../supplements/Checklist'
import { setActivity } from './actions'
import type { Activity } from './engine'
import { useContext, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Temporal } from '@js-temporal/polyfill'
import { AuthContext } from '../auth/AuthContext'
import { createRoutineService } from './service'
import { ProgressBar } from '../../components/ui'

type Props = {
  children?: (parts: Record<string, ReactNode>) => ReactNode
  weekly?: ReactNode
  enabled?: boolean
}
export function RoutineSummary(props: Props) {
  const auth = useContext(AuthContext)
  if (!auth?.session || props.enabled === false) return props.children?.({}) ?? null
  return <Summary {...props} key={auth.session.user.id} client={auth.client} />
}
function Summary({
  client,
  children,
  weekly,
}: Props & {
  client: NonNullable<React.ContextType<typeof AuthContext>>['client']
}) {
  const service = useMemo(() => createRoutineService(client), [client])
  const [result, setResult] = useState<Awaited<ReturnType<typeof service.dayPlan>>>()
  const [week, setWeek] = useState<Awaited<ReturnType<typeof service.weekPlan>>>()
  const [revision, refresh] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const reload = () => refresh((n) => n + 1)
  async function mark(a: Activity, status?: 'planned' | 'completed') {
    if (!result?.ok || busy) return
    wait(true)
    fail('')
    try {
      const r = await setActivity(
        service,
        result.data,
        a,
        status ?? (a.status === 'completed' ? 'planned' : 'completed'),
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
      const w = await service.weekPlan(today)
      const r = w.ok
        ? {
            ...w,
            data: {
              ...w.data,
              activities: w.data.activities.filter((a) => a.date === today),
              progress: w.data.days.find((d) => d.date === today)!.progress,
            },
          }
        : w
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

  const rows = result?.ok ? result.data.activities.filter((a) => a.automatic !== 'supplements') : []
  const supp = result?.ok ? result.data.activities.find((a) => a.automatic === 'supplements') : null
  const pending = !result ? (
    <p role="status">Wird geladen …</p>
  ) : !result.ok ? (
    <p role="alert">{result.error.message}</p>
  ) : null
  const routines = (
    <Panel title="Heutige Routinen" to="/mein-tag">
      {pending}
      {result?.ok && (
        <>
          <div className="dash-tally">
            {result.data.progress.completed} erledigt · {result.data.progress.open} offen
          </div>
          {result.data.progress.planned > 0 && result.data.progress.ratio !== null && (
            <ProgressBar
              hideLabel
              label="Tagesfortschritt"
              value={result.data.progress.completed}
              max={result.data.progress.planned}
            />
          )}
          <div className="dash-checks">
            {rows.map((a) => (
              <div key={a.id ?? 'task'} className="flex items-center gap-3">
                {a.dailyTarget &&
                !a.exception &&
                a.timeResolution?.state !== 'invalid_local_time' ? (
                  <>
                    <span className="flex-1 min-w-0 break-words">{a.title}</span>
                    <DailyCounter a={a} busy={busy} change={(s) => void mark(a, s)} />
                  </>
                ) : (!a.automatic || a.automatic === 'mobility') &&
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
            ))}
          </div>
          {!rows.length && (
            <p className="text-muted">
              {supp
                ? 'Weitere Routinen sind heute nicht geplant.'
                : 'Heute keine Routinen geplant.'}
            </p>
          )}
          <Link className="dash-foot" to="/routinen">
            Routinen verwalten
          </Link>
        </>
      )}
    </Panel>
  )
  const supplements = (
    <Panel title="Supplements" to="/supplements">
      {pending ??
        (result?.ok && supp ? (
          <div className="dash-checks">
            <Checklist
              key={revision}
              compact
              stacked
              date={supp.date}
              entries={result.data.supplementDays.get(supp.date)!}
              refresh={(message) => {
                fail(message)
                reload()
              }}
            />
          </div>
        ) : (
          <p className="text-muted">Heute keine Einnahmen geplant.</p>
        ))}
    </Panel>
  )
  const mobility = week?.ok
    ? week.data.mobilitySessions?.filter(
        (x) => x.local_date <= Temporal.Now.plainDateISO(week.data.timezone).toString(),
      )
    : null
  const strength = (
    <Panel title="Diese Woche" to="/wochenplan" action="Wochenplan">
      {weekly}
      {mobility && (
        <Link className="dash-line" to="/mobilitaet">
          <span>Mobilität</span>
          <span>
            {mobility.length ? minutes(mobility.reduce((sum, s) => sum + s.seconds, 0)) : '—'}
          </span>
        </Link>
      )}
      {week?.ok ? (
        <div className="dash-days">
          <h3>Routinen</h3>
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
                  <>
                    <span className="tabular-nums">
                      {day.progress.completed}/{day.progress.planned}
                    </span>
                    <progress
                      aria-label={`${day.date}: Tagesfortschritt`}
                      className="mt-2 block h-1.5 w-full accent-primary"
                      value={day.progress.completed}
                      max={day.progress.planned}
                    />
                  </>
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
        </div>
      ) : (
        pending
      )}
    </Panel>
  )
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {children ? (
        children({ routines, supplements, strength })
      ) : (
        <>
          {routines}
          {supplements}
          {strength}
        </>
      )}
    </>
  )
}
