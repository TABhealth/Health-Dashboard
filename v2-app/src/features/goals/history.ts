import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import type { Tables } from '../../lib/database.types'
import { dayInZone } from '../body/analytics/prepare'
export type Change = Tables<'goal_changes'>
export function goalsOn<T>(
  current: T | null | undefined,
  history: Change[],
  day: string,
  zone: string,
) {
  const firstLater = history.find((r) => dayInZone(r.changed_at, zone) > day)
  return firstLater ? (firstLater.previous as T | null) : current
}
export function useGoalHistory(area: string, version: unknown) {
  const { client, session } = useAuth()
  const owner = session?.user.id
  const [state, set] = useState<{ owner: string; area: string; rows: Change[]; failed: boolean }>()
  useEffect(() => {
    if (!owner || !area) return
    let alive = true
    const load = async () => {
      const rows: Change[] = []
      for (let offset = 0; alive; offset += 500) {
        const { data, error } = await client
          .from('goal_changes')
          .select('*')
          .eq('user_id', owner)
          .eq('area', area)
          .order('changed_at')
          .range(offset, offset + 499)
        if (!alive) return
        if (error) {
          set({ owner, area, rows: [], failed: true })
          return
        }
        rows.push(...data)
        if (data.length < 500) {
          set({ owner, area, rows, failed: false })
          return
        }
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [client, owner, area, version])
  return state && state.owner === owner && state.area === area ? state : undefined
}
