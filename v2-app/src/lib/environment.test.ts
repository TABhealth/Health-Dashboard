import { describe, it, expect } from 'vitest'
import { resolveEnvironment, LEGACY_PROJECT_REF, APPROVED_CLOUD_PROJECT_REF } from './environment'
const local = { url: 'http://127.0.0.1:54321', key: 'sb_publishable_synthetic' }
const ref = APPROVED_CLOUD_PROJECT_REF
const cloud = {
  environment: 'production',
  url: `https://${ref}.supabase.co`,
  key: 'sb_publishable_synthetic',
  projectRef: ref,
  appOrigin: 'https://health-os-v2.vercel.app',
  pageOrigin: 'https://health-os-v2.vercel.app',
  productionAck: 'health-os-v2',
}
const jwt = (role: string, project = ref) =>
  `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role, ref: project }))}.synthetic`
describe('explizite Umgebung', () => {
  it('erhält lokale Konfiguration und trennt Sitzungen nach Umgebung und Projekt', () => {
    expect(resolveEnvironment(local).environment).toBe('local')
    expect(resolveEnvironment(cloud).storageKey).not.toBe(resolveEnvironment(local).storageKey)
    expect(resolveEnvironment(cloud).passwordRedirect).toBe(
      'https://health-os-v2.vercel.app/passwort',
    )
  })
  it('sperrt andere Cloudprojekte auch bei zueinander passender URL und Kennung', () => {
    expect(() =>
      resolveEnvironment({
        ...cloud,
        projectRef: 'b'.repeat(20),
        url: `https://${'b'.repeat(20)}.supabase.co`,
      }),
    ).toThrow()
  })
  it('lehnt automatische Cloudwahl, Altmodus, V1 und fehlende Bestätigung ab', () => {
    for (const input of [
      { ...local, url: cloud.url },
      { ...cloud, environment: 'cloud-test' },
      { ...cloud, pageOrigin: undefined },
      { ...cloud, appOrigin: 'https://other.example', pageOrigin: 'https://other.example' },
      { ...cloud, legacyCloudFlags: true },
      { ...cloud, productionAck: '' },
      {
        ...cloud,
        projectRef: LEGACY_PROJECT_REF,
        url: `https://${LEGACY_PROJECT_REF}.supabase.co`,
      },
      { ...cloud, projectRef: undefined },
    ])
      expect(() => resolveEnvironment(input)).toThrow()
  })
  it('weist unsichere URLs und manipulierte Adressen zurück', () => {
    expect(() =>
      resolveEnvironment({
        ...cloud,
        appOrigin: 'http://127.0.0.1:5173',
        pageOrigin: 'http://127.0.0.1:5173',
      }),
    ).toThrow()
    expect(() =>
      resolveEnvironment({
        ...cloud,
        appOrigin: 'http://evil.example',
      }),
    ).toThrow()
    expect(() => resolveEnvironment({ ...cloud, pageOrigin: 'https://other.example' })).toThrow()
    expect(() =>
      resolveEnvironment({ ...local, pageOrigin: 'https://synthetic.example' }),
    ).toThrow()
    for (const url of [
      cloud.url.replace('https:', 'http:'),
      cloud.url + '/rest/v1',
      cloud.url + '?x=1',
      `https://${ref}.supabase.co.evil.example`,
      `https://u:p@${ref}.supabase.co`,
      cloud.url + ':444',
    ])
      expect(() => resolveEnvironment({ ...cloud, url })).toThrow()
    for (const appOrigin of ['', 'http://synthetic.example', 'https://synthetic.example/path'])
      expect(() => resolveEnvironment({ ...cloud, appOrigin })).toThrow()
    expect(() => resolveEnvironment({ ...cloud, appOrigin: 'http://127.0.0.1:5173' })).toThrow()
  })
  it('akzeptiert ausschließlich öffentliche Schlüssel und bindet JWT-Projektkennungen', () => {
    expect(resolveEnvironment({ ...cloud, key: jwt('anon') }).key).toBeTruthy()
    for (const key of [
      'sb_secret_synthetic',
      jwt('service_role'),
      jwt('authenticated'),
      jwt('anon', 'wrong'),
      'invalid',
      'sb_publishable_',
      'your-key',
    ])
      expect(() => resolveEnvironment({ ...cloud, key })).toThrow()
  })
})
