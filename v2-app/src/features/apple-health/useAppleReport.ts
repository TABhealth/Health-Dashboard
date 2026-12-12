import { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../auth/AuthContext'
import type { Report } from './model'
import type { Database } from '../../lib/database.types'
export type Goals = Database['public']['Tables']['apple_health_goals']['Row']
export function useAppleReport(start: string, end: string, refresh = 0, enabled = true) {
  const auth = useContext(AuthContext),
    client = auth?.client,
    id = auth?.session?.user.id
  const key = JSON.stringify([id, start, end, refresh])
  const [state, setState] = useState<{
    key: string
    report?: Report
    goals?: Goals | null
    weekStart?: number
    error?: boolean
  }>()
  useEffect(() => {
    let active = true
    if (id && client && enabled)
      void Promise.resolve()
        .then(async () => {
          const [data, goals, settings] = await Promise.all([
            client.rpc('apple_health_report', { p_from: start, p_to: end }),
            client.from('apple_health_goals').select('*').eq('user_id', id).maybeSingle(),
            client.from('user_settings').select('week_starts_on').eq('user_id', id).single(),
          ])
          if (data.error || !data.data || goals.error || settings.error) throw Error()
          if (active)
            setState({
              key,
              report: data.data as unknown as Report,
              goals: goals.data,
              weekStart: settings.data.week_starts_on,
            })
        })
        .catch(() => {
          if (active) setState({ key, error: true })
        })
    return () => {
      active = false
    }
  }, [client, id, start, end, key, enabled])
  return enabled && state?.key === key ? state : undefined
}
