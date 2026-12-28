import { purgeRuns } from '../mobility/resume'
import { useEffect, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { AuthContext } from './AuthContext'
import type { Database } from '../../lib/database.types'

import { clearForeignDrafts } from '../strength/drafts'

export function AuthProvider({
  client,
  children,
}: {
  client: SupabaseClient<Database>
  children: ReactNode
}) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    let active = true
    let changed = false
    const { data } = client.auth.onAuthStateChange((event, next) => {
      changed = true
      if (active) {
        purgeRuns(next?.user.id)
        clearForeignDrafts(next?.user.id)
        setSession(next)
        if (event === 'PASSWORD_RECOVERY') setRecovery(true)
        if (event === 'SIGNED_OUT' || !next) setRecovery(false)
        setLoading(false)
      }
    })
    void client.auth
      .getSession()
      .then(({ data: result }) => {
        if (active && !changed) {
          purgeRuns(result.session?.user.id)
          clearForeignDrafts(result.session?.user.id)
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
    <AuthContext.Provider value={{ client, session, loading, recovery }}>
      {children}
    </AuthContext.Provider>
  )
}
