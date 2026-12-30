import { duration } from '../lib/duration'
import { dashboardGreeting } from '../features/dashboard/greeting'
import { useEffect } from 'react'
import { Tracker } from '../features/dashboard/Tracker'
import '../features/dashboard/dashboard.css'
import { Metric, Panel, DashboardGrid } from '../features/dashboard/Elements'
import { ActivityPanel, Endurance } from '../features/dashboard/Activity'
import { SlidersHorizontal } from 'lucide-react'
import { useAppleReport } from '../features/apple-health/useAppleReport'
import { nights, dailyRows, num } from '../features/apple-health/model'
import { addDays, dayInZone } from '../features/body/analytics/prepare'
import { useContext, useState, lazy, Suspense, Fragment, type ReactNode } from 'react'
import { Activity, HeartPulse, Moon, Footprints, Flame, Route, Gauge } from 'lucide-react'
import { Button, LoadingState, ErrorState } from '../components/ui'
import { useProfileTimezone } from '../features/auth/useProfileTimezone'
import { RoutineSummary } from '../features/routines/RoutineSummary'
import { BodyDashboardProvider } from '../features/body/BodyDashboardContext'
import { BodyDashboardChart } from '../features/body/BodyDashboardChart'
import { BodyWeightCard } from '../features/body/BodyWeightCard'

import { Link } from 'react-router-dom'
import { AuthContext } from '../features/auth/AuthContext'
import { LayoutEditor } from '../features/dashboard/Layout'
import { useLayout, titles, type Layout } from '../features/dashboard/preferences'
const StrengthStats = lazy(() =>
  import('../features/strength/StrengthStats').then((m) => ({ default: m.StrengthStats })),
)
const NutritionSummary = lazy(() =>
  import('./NutritionPage').then((m) => ({ default: m.NutritionSummary })),
)

export function HomePage() {
  const owner = useContext(AuthContext)?.session?.user.id
  return owner ? (
    <Dashboard key={owner} owner={owner} />
  ) : (
    <>
      <h1>Willkommen bei Health OS</h1>
      <p>Gesundheitsbereiche ohne Einträge bleiben leer.</p>
    </>
  )
}
function Greeting({ zone }: { zone: string }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = window.setInterval(update, 60000)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', update)
    }
  }, [])
  return dashboardGreeting(zone, now)
}
function Dashboard({ owner }: { owner: string }) {
  const { layout, error, refresh } = useLayout(owner)
  const [edit, show] = useState<Layout>(),
    [notice, message] = useState('')
  const timezone = useProfileTimezone()
  const today = dayInZone(
    new Date().toISOString(),
    timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  )
  const apple = useAppleReport(
    addDays(today, -6),
    today,
    0,
    !!layout &&
      (layout.sections.some(
        (s) => ['activity', 'strength', 'sync'].includes(s) && !layout.hidden.includes(s),
      ) ||
        (!layout.hidden.includes('metrics') &&
          layout.metrics.some((m) => m !== 'weight' && !layout.hidden.includes(m)))),
    true,
  )
  const appleReport = apple?.report
  const night = appleReport && nights(appleReport).at(-1)
  const pulse = appleReport && dailyRows(appleReport, 'resting_heart_rate').at(-1)
  const variability = appleReport && dailyRows(appleReport, 'heart_rate_variability').at(-1)

  const find = (metric: string) =>
    appleReport && dailyRows(appleReport, metric).find((r) => r.day === today)
  const distance = find('walking_running_distance')?.total
  const vo2 = appleReport && dailyRows(appleReport, 'vo2_max').at(-1)
  const live: Record<string, [typeof Moon, string, string | undefined, string]> = {
    sleep: [Moon, duration(night?.minutes), night?.day, '/schlaf'],
    'resting-heart-rate': [HeartPulse, num(pulse?.latest, 'bpm'), pulse?.day, '/vitalwerte'],
    hrv: [Activity, num(variability?.latest, 'ms'), variability?.day, '/vitalwerte'],
    steps: [Footprints, num(find('step_count')?.total), find('step_count')?.day, '/aktivitaet'],
    energy: [
      Flame,
      num(find('active_energy')?.total, 'kcal'),
      find('active_energy')?.day,
      '/aktivitaet',
    ],
    distance: [
      Route,
      num(distance == null ? null : distance / 1000, 'km'),
      find('walking_running_distance')?.day,
      '/aktivitaet',
    ],
    vo2: [Gauge, num(vo2?.latest, 'ml/kg/min'), vo2?.day, '/aktivitaet'],
  }

  if (error)
    return (
      <>
        <ErrorState>Dashboard konnte nicht geladen werden.</ErrorState>
        <Button onClick={refresh}>Erneut versuchen</Button>
      </>
    )
  if (!layout) return <LoadingState />
  const visible = (id: string) => !layout.hidden.includes(id)
  const metrics = layout.metrics.filter(visible)
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const sleep = appleReport ? nights(appleReport) : []
  const series: Record<string, string> = {
    'resting-heart-rate': 'resting_heart_rate',
    hrv: 'heart_rate_variability',
    steps: 'step_count',
    distance: 'walking_running_distance',
    vo2: 'vo2_max',
    energy: 'active_energy',
  }
  function points(id: string) {
    if (!appleReport) return []
    if (id === 'sleep') return days.map((day) => sleep.find((n) => n.day === day)?.minutes ?? null)
    const rows = dailyRows(appleReport, series[id])
    return days.map((day) => {
      const row = rows.find((d) => d.day === day)
      return (['steps', 'distance', 'energy'].includes(id) ? row?.total : row?.latest) ?? null
    })
  }
  const Provider =
    visible('body') || (visible('metrics') && visible('weight')) ? BodyDashboardProvider : Fragment
  const blocks: Record<string, ReactNode> = {
    metrics: metrics.length > 0 && (
      <section aria-label="Kennzahlen" className="dash-metrics">
        {metrics.map((id) => {
          if (id === 'weight') return <BodyWeightCard key={id} />
          const [Icon, value, day, path] = live[id]
          return (
            <Metric
              key={id}
              title={titles[id]}
              icon={Icon}
              path={path}
              value={value}
              values={value === '—' ? [] : points(id)}
              detail={
                apple?.error
                  ? 'Laden fehlgeschlagen'
                  : !appleReport
                    ? 'Wird geladen …'
                    : value === '—' || !day
                      ? undefined
                      : day === today
                        ? 'Heute'
                        : day.split('-').reverse().join('.')
              }
            />
          )
        })}
      </section>
    ),

    tracker: <Tracker owner={owner} zone={timezone} />,
    body: <BodyDashboardChart />,
    activity: <ActivityPanel apple={apple} today={today} />,
    nutrition: (
      <Panel title="Ernährungsübersicht" action="Tagebuch öffnen" to="/ernaehrung">
        <NutritionSummary zone={timezone} />
      </Panel>
    ),
    sync: (
      <Link className="dash-sync" to="/einstellungen">
        <span>Apple Health · manueller Import</span>
        <span>
          {appleReport?.synced
            ? new Date(appleReport.synced).toLocaleString('de-DE')
            : apple?.error
              ? 'Laden fehlgeschlagen'
              : '—'}
        </span>
      </Link>
    ),
  }
  return (
    <div className="dashboard">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          <Greeting zone={timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone} />
        </h1>
        <Button variant="secondary" onClick={() => show(layout)}>
          <SlidersHorizontal size={16} aria-hidden />
          Anpassen
        </Button>
      </div>
      {notice && <p role="status">{notice}</p>}
      <Provider>
        <RoutineSummary
          enabled={['strength', 'supplements', 'routines'].some(visible)}
          weekly={
            <>
              <Suspense fallback={<LoadingState />}>
                <StrengthStats compact calendar={{ today, weekStart: apple?.weekStart ?? 1 }} />
              </Suspense>
              <Endurance apple={apple} today={today} />
            </>
          }
        >
          {(parts) => (
            <DashboardGrid
              order={layout.sections.filter(visible)}
              blocks={{ ...blocks, ...parts }}
            />
          )}
        </RoutineSummary>
      </Provider>
      {edit && (
        <LayoutEditor
          owner={owner}
          layout={edit}
          close={(msg) => {
            show(undefined)
            message(msg ?? '')
            if (msg) refresh()
          }}
        />
      )}
    </div>
  )
}

export function TrackerPage() {
  const owner = useContext(AuthContext)?.session?.user.id
  const zone = useProfileTimezone()
  return owner ? (
    <div className="dashboard">
      <Tracker key={owner} owner={owner} zone={zone} standalone />
    </div>
  ) : null
}
