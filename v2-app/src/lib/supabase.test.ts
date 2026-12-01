import { describe, expect, it } from 'vitest'
import { createLocalClient } from './supabase'

describe('lokale Konfiguration', () => {
  it('lehnt Cloud-Adressen und fehlende Schlüssel ab', () => {
    expect(() => createLocalClient('https://example.supabase.co', 'sb_publishable_test')).toThrow()
    expect(() => createLocalClient('http://127.0.0.1:54321', undefined)).toThrow()
    expect(() => createLocalClient('http://127.0.0.1:54321', 'sb_secret_test')).toThrow()
  })
})
