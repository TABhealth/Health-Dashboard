import { useEffect, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { AuthContext } from './AuthContext'
import type { Database } from '../../lib/database.types'

export function AuthProvider({
  client,
  children,
}: {
  client: SupabaseClient<Database>
  children: ReactNode
}) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    let changed = false
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      changed = true
      if (active) {
        setSession(next)
        setLoading(false)
      }
    })
    void client.auth
      .getSession()
      .then(({ data: result }) => {
        if (active && !changed) {
          setSession(result.session)
          setLoading(false)
        }
      })
      .catch(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [client])
  return (
    <AuthContext.Provider value={{ client, session, loading }}>{children}</AuthContext.Provider>
  )
}
