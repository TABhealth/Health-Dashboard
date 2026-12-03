import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AuthContext, type AuthState } from '../auth/AuthContext'
import { createBodyService } from './service'
import type { BodySnapshot } from './model'
import { analyzeBody } from './analytics/analyze'
import { addDays, dayInZone, defaultWindow } from './analytics/prepare'
import { rollingAverage } from './analytics/statistics'
import {
  BodyDashboardContext as Context,
  type BodyDashboardState as State,
} from './bodyDashboardState'
export function BodyDashboardProvider({ children }: { children: ReactNode }) {
  const auth = useContext(AuthContext)
  if (!auth?.session) return <>{children}</>
  return (
    <Scope key={auth.session.user.id} client={auth.client} userId={auth.session.user.id}>
      {children}
    </Scope>
  )
}
function Scope({
  client,
  userId,
  children,
}: {
  client: AuthState['client']
  userId: string
  children: ReactNode
}) {
  const service = useMemo(() => createBodyService(client, userId), [client, userId])
  const [data, setData] = useState<{
    snapshot?: BodySnapshot
    timezone?: string
    status: State['status']
  }>({
    status: 'loading',
  })
  const reload = useRef<() => void>(() => {})
  useEffect(() => {
    let active = true,
      request = 0
    const load = async () => {
      const current = ++request
      setData({ status: 'loading' })
      try {
        const [snapshot, profile] = await Promise.all([
          service.load(),
          client.from('profiles').select('timezone').eq('id', userId).single(),
        ])
        if (profile.error || !profile.data?.timezone) throw Error('Profile timezone unavailable')
        if (active && current === request)
          setData({ snapshot, timezone: profile.data.timezone, status: 'ready' })
      } catch {
        if (active && current === request) setData({ status: 'error' })
      }
    }
    const refresh = () => void load()
    reload.current = refresh
    const timer = window.setTimeout(refresh, 0)
    window.addEventListener('focus', refresh)
    window.addEventListener('health-os-body-changed', refresh)
    const visible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      active = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('health-os-body-changed', refresh)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [service, client, userId])
  const refresh = useCallback(() => reload.current(), [])
  const value = useMemo(() => {
    const timezone = data.timezone
    if (!data.snapshot || !timezone)
      return {
        ...data,
        status: data.status === 'ready' ? ('loading' as const) : data.status,
        refresh,
        change: null,
        changeLabel: '',
      }
    const today = dayInZone(new Date().toISOString(), timezone)
    const analysis = analyzeBody(data.snapshot, timezone, defaultWindow, {
      start: addDays(today, -29),
      end: today,
    })
    const previous = rollingAverage(
      analysis.dailyWeights,
      { start: addDays(today, -7), end: addDays(today, -7) },
      7,
    )[0]?.value
    const current = analysis.endSeven.value
    const weights = [...analysis.weights].reverse()
    const fallback = weights.length > 1 ? weights[0].value - weights[1].value : null
    return {
      ...data,
      analysis,
      refresh,
      change:
        current !== null && previous !== null && previous !== undefined
          ? current - previous
          : fallback,
      changeLabel:
        current !== null && previous !== null && previous !== undefined
          ? '7-Tage-Trend gegenüber Vorwoche'
          : 'Zur vorherigen Gewichtsmessung',
    }
  }, [data, refresh])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
