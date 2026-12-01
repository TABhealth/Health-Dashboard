import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'

export function useProfileTimezone() {
  const { client, session } = useAuth()
  const userId = session?.user.id
  const [result, setResult] = useState<{ userId: string; timezone: string }>()
  useEffect(() => {
    let active = true
    if (userId)
      void client
        .from('profiles')
        .select('timezone')
        .eq('id', userId)
        .single()
        .then(
          ({ data, error }) => {
            if (active && !error && data) setResult({ userId, timezone: data.timezone })
          },
          () => {
            /* Keep the browser timezone until the next successful load. */
          },
        )
    return () => {
      active = false
    }
  }, [client, userId])
  return result?.userId === userId ? result?.timezone : undefined
}
