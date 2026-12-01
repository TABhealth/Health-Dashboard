import { createContext, useContext } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'

export type AuthState = {
  client: SupabaseClient<Database>
  session: Session | null
  loading: boolean
  recovery?: boolean
}
export const AuthContext = createContext<AuthState | null>(null)
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('AuthProvider fehlt.')
  return context
}
