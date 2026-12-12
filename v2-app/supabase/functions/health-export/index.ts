import { importRuntime } from '../_shared/health-export/runtime.ts'
declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (req: Request) => Promise<Response>): void
}
const base = Deno.env.get('SUPABASE_URL')
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const cloud = 'https://xdldkdhzybggvtvkvedt.supabase.co'
const local = base === 'http://kong:8000' || base === 'http://supabase_kong_v2-app:8000'
const handle = base && key && (local || base === cloud) ? importRuntime(base, key) : null
const reject = (status: number) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
Deno.serve(async (req) => {
  try {
    if (!handle) return reject(503)
    const url = new URL(req.url)
    if (url.search || !['/health-export', '/functions/v1/health-export'].includes(url.pathname))
      return reject(400)
    if (req.method !== 'POST') return reject(405)
    // Supabase terminates TLS before dispatching to the worker. Never derive the
    // canonical destination from a caller-controlled Host or forwarded URL.
    if (!local && req.headers.get('x-forwarded-proto') !== 'https') return reject(400)
    const endpoint = local ? 'https://localhost/import' : cloud + '/functions/v1/health-export'
    return await handle(new Request(endpoint, req))
  } catch {
    return reject(503)
  }
})
