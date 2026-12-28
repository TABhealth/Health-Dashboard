import { adjustments, appleProjection, type Point } from '../adjustments/model'
import { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../auth/AuthContext'
import type { Report } from './model'
import type { Database } from '../../lib/database.types'
export type Goals = Database['public']['Tables']['apple_health_goals']['Row']
export function useAppleReport(
  start: string,
  end: string,
  refresh = 0,
  enabled = true,
  live = false,
) {
  const auth = useContext(AuthContext),
    client = auth?.client,
    id = auth?.session?.user.id
  const key = JSON.stringify([id, start, end, refresh])
  const [state, setState] = useState<{
    key: string
    report?: Report
    points?: Point[]
    goals?: Goals | null
    weekStart?: number
    error?: boolean
  }>()
  useEffect(() => {
    let active = true
    if (!id || !client || !enabled) return
    let loading = false
    function load() {
      if (loading || !active || !client || !id) return
      loading = true
      void Promise.resolve()
        .then(async () => {
          const [data, goals, settings, changes] = await Promise.all([
            client.rpc('apple_health_report', { p_from: start, p_to: end }),
            client.from('apple_health_goals').select('*').eq('user_id', id).maybeSingle(),
            client.from('user_settings').select('week_starts_on').eq('user_id', id).single(),
            adjustments(client, id, 'apple', start, end),
          ])
          if (data.error || !data.data || goals.error || settings.error) throw Error()
          if (active)
            setState({
              key,
              ...appleProjection(data.data as unknown as Report, changes),
              goals: goals.data,
              weekStart: settings.data.week_starts_on,
            })
        })
        .catch(() => {
          if (active) setState({ key, error: true })
        })
        .finally(() => {
          loading = false
        })
    }
    load()
    const refreshVisible = () => {
      if (!document.hidden) load()
    }
    if (live) {
      window.addEventListener('focus', refreshVisible)
      document.addEventListener('visibilitychange', refreshVisible)
    }
    const timer = live ? window.setInterval(refreshVisible, 60000) : undefined
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshVisible)
      document.removeEventListener('visibilitychange', refreshVisible)
    }
  }, [client, id, start, end, key, enabled, live])
  return enabled && state?.key === key ? state : undefined
}
