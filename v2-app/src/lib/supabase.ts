import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

export function createLocalClient(url: string | undefined, key: string | undefined) {
  if (url !== 'http://127.0.0.1:54321') {
    throw new Error(
      'Lokale Supabase-Adresse fehlt oder ist ungültig. Erlaubt ist nur http://127.0.0.1:54321.',
    )
  }
  if (!key || key.includes('your-') || key.startsWith('sb_secret_')) {
    throw new Error('Ein lokaler veröffentlichbarer Supabase-Schlüssel fehlt oder ist ungültig.')
  }
  if (key.startsWith('eyJ')) {
    try {
      const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
        role?: string
      }
      if (payload.role !== 'anon') throw new Error('invalid')
    } catch {
      throw new Error('Nur ein lokaler Anon- oder veröffentlichbarer Schlüssel ist erlaubt.')
    }
  } else if (!key.startsWith('sb_publishable_')) {
    throw new Error('Nur ein lokaler Anon- oder veröffentlichbarer Schlüssel ist erlaubt.')
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
}
