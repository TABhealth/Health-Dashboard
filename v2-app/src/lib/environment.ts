export type EnvironmentInput = {
  environment?: string
  url?: string
  key?: string
  projectRef?: string
  appOrigin?: string
  cloudTestAck?: string
  pageOrigin?: string
  localCloudUi?: string
}
// Public project identifier from the existing V1 source. This is a deny-list,
// never a connection target or a credential.
export const LEGACY_PROJECT_REF = 'fbloupbbyyfecgxognrt'
// Public identifier of the only approved cloud-test project, never a credential.
export const APPROVED_CLOUD_PROJECT_REF = 'xdldkdhzybggvtvkvedt'
export function resolveEnvironment(input: EnvironmentInput) {
  const environment = input.environment || 'local'
  if (!['local', 'cloud-test'].includes(environment))
    throw new Error(
      'Produktive Nutzung ist noch nicht freigegeben. Erlaubt sind local und cloud-test.',
    )
  let url: URL
  try {
    url = new URL(input.url || '')
  } catch {
    throw new Error('Die Supabase-Adresse fehlt oder ist ungültig.')
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/')
    throw new Error('Supabase-Adresse ohne Zugangsdaten, Pfad oder URL-Zusätze angeben.')
  if (url.hostname === `${LEGACY_PROJECT_REF}.supabase.co`)
    throw new Error('Das bestehende V1-Projekt ist für V2 gesperrt.')
  let project = 'local'
  if (environment === 'local') {
    if (input.url !== 'http://127.0.0.1:54321')
      throw new Error('Die lokale Umgebung erlaubt nur http://127.0.0.1:54321.')
  } else {
    if (
      input.projectRef !== APPROVED_CLOUD_PROJECT_REF ||
      url.protocol !== 'https:' ||
      url.port ||
      url.hostname !== `${input.projectRef}.supabase.co`
    )
      throw new Error(
        'Cloud-Test benötigt eine HTTPS-Supabase-Adresse mit ausdrücklich passender Projektkennung.',
      )
    if (input.cloudTestAck !== 'synthetic-only')
      throw new Error(
        'Cloud-Test muss ausdrücklich für ausschließlich synthetische Daten bestätigt werden.',
      )
    project = input.projectRef!
  }
  const key = input.key
  if (!key || key.includes('your-') || /\s/.test(key) || key.startsWith('sb_secret_'))
    throw new Error(
      'Ein öffentlicher Client-Schlüssel fehlt oder ist ungültig. Geheime Schlüssel sind nicht erlaubt.',
    )
  if (key.startsWith('eyJ')) {
    try {
      const pieces = key.split('.')
      if (pieces.length !== 3 || !pieces[2]) throw new Error()
      const payload = JSON.parse(atob(pieces[1].replace(/-/g, '+').replace(/_/g, '/')))
      if (payload.role !== 'anon' || (environment === 'cloud-test' && payload.ref !== project))
        throw new Error()
    } catch {
      throw new Error('Nur ein zum Projekt passender öffentlicher Anon-Schlüssel ist erlaubt.')
    }
  } else if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
    throw new Error('Nur veröffentlichbare Schlüssel oder öffentliche Anon-Schlüssel sind erlaubt.')
  const rawOrigin = input.appOrigin || (environment === 'local' ? 'http://127.0.0.1:5173' : '')
  let origin: URL
  try {
    origin = new URL(rawOrigin)
  } catch {
    throw new Error('Die ausdrückliche Adresse der Anwendung fehlt.')
  }
  if (
    origin.origin !== rawOrigin ||
    origin.username ||
    origin.password ||
    (environment === 'cloud-test'
      ? origin.protocol !== 'https:' &&
        !(
          input.localCloudUi === 'synthetic-only' &&
          ['http://127.0.0.1:5173', 'http://localhost:5173'].includes(rawOrigin)
        )
      : !['http://127.0.0.1:5173', 'http://localhost:5173'].includes(rawOrigin))
  )
    throw new Error('Die Anwendungsadresse muss eine zulässige vollständige Origin ohne Pfad sein.')
  if (input.pageOrigin) {
    if (environment === 'cloud-test' && input.pageOrigin !== origin.origin)
      throw new Error(
        'Die geöffnete Anwendung stimmt nicht mit der freigegebenen Cloud-Testadresse überein.',
      )
    if (
      environment === 'local' &&
      !['http://127.0.0.1:5173', 'http://localhost:5173'].includes(input.pageOrigin)
    )
      throw new Error(
        'Die lokale Konfiguration darf nur auf dem lokalen Entwicklungsserver verwendet werden.',
      )
  }
  return {
    environment,
    url: url.origin,
    key,
    appOrigin: origin.origin,
    storageKey: `health-os-v2-${environment}-${project}-auth`,
    passwordRedirect: `${origin.origin}/passwort`,
  }
}
