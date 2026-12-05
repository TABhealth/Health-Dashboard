import { createOAuthHandler } from '../_shared/oauth.ts'
// No external SDK/import; Supabase Auth validates each protected action server-side.
declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (r: Request) => Promise<Response>): void
}
const required = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw Error(`Missing local OAuth setting: ${name}`)
  return value
}
let handler: (request: Request) => Promise<Response>
try {
  handler = createOAuthHandler({
    appOrigin: required('OAUTH_APP_ORIGIN'),
    publicBase: 'http://127.0.0.1:54321/functions/v1/withings-oauth',
    backend: required('SUPABASE_URL'),
    publicKey: required('SUPABASE_ANON_KEY'),
    serverKey: required('SUPABASE_SERVICE_ROLE_KEY'),
    mockPublic: 'http://127.0.0.1:54328',
    mockBackend: 'http://host.docker.internal:54328',
    mockSecret: required('OAUTH_MOCK_SECRET'),
    activeKey: required('OAUTH_ACTIVE_KEY'),
    keys: JSON.parse(required('OAUTH_KEYS')) as Record<string, string>,
  })
} catch {
  // JSON/URL parser errors can include the offending secret value. Never forward them.
  throw Error(
    'Local OAuth configuration missing or invalid; inspect the ignored Edge environment locally.',
  )
}
Deno.serve(handler)
