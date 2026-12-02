import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { resolveEnvironment, type EnvironmentInput } from './environment'

export function createConfiguredClient(input: EnvironmentInput) {
  const config = resolveEnvironment(input)
  return createClient<Database>(config.url, config.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: config.storageKey,
    },
  })
}

export function createLocalClient(url: string | undefined, key: string | undefined) {
  return createConfiguredClient({ environment: 'local', url, key })
}
