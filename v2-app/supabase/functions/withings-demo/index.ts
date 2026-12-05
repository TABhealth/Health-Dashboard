import { createDemoHandler } from '../_shared/demoRuntime.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
}

const handler = await createDemoHandler((name) => Deno.env.get(name)).catch(
  () => async () => new Response(null, { status: 503 }),
)
Deno.serve(handler)
