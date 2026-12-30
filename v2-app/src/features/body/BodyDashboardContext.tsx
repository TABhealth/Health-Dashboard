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
import { Temporal } from '@js-temporal/polyfill'
import { addDays, dayInZone, observations } from './analytics/prepare'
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
  const value = useMemo<State>(() => {
    const { snapshot, timezone, status } = data
    if (!snapshot || !timezone) return { status, refresh, measurements: [] }
    const end = dayInZone(new Date().toISOString(), timezone)
    const start = addDays(end, -6)
    const measurements = observations(
      snapshot.current,
      'weight',
      snapshot.settings,
      timezone,
    ).filter((p) => p.kind === 'measured' && p.day >= start && p.day <= end)
    return { status, refresh, period: { start, end }, measurements }
  }, [data, refresh])
  useEffect(() => {
    if (!data.timezone || !value.period) return
    const midnight = Temporal.PlainDate.from(value.period.end)
      .add({ days: 1 })
      .toZonedDateTime(data.timezone)
    const timer = window.setTimeout(refresh, Math.max(1, midnight.epochMilliseconds - Date.now()))
    return () => window.clearTimeout(timer)
  }, [data.timezone, value.period, refresh])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
