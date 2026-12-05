import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'

type Status = { state: string; pending: boolean }
const labels: Record<string, string> = {
  not_connected: 'Nicht verbunden',
  active: 'Verbunden',
  refreshing: 'Wird erneuert',
  refresh_uncertain: 'Erneute Verknüpfung erforderlich',
  disconnected: 'Getrennt',
  revocation_pending: 'Getrennt · Mock-Widerruf ausstehend',
}
const mockBase = 'http://127.0.0.1:54321/functions/v1/withings-oauth'
const demoOrigin = 'https://xdldkdhzybggvtvkvedt.supabase.co'
const demo =
  import.meta.env.VITE_WITHINGS_DEMO === 'true' &&
  import.meta.env.VITE_APP_ENV === 'cloud-test' &&
  import.meta.env.VITE_SUPABASE_URL === demoOrigin &&
  window.location.origin === 'https://health-os-v2.vercel.app'
const base = demo ? `${demoOrigin}/functions/v1/withings-demo` : mockBase
export function WithingsConnection() {
  const { client, session } = useAuth()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const epoch = useRef(0)
  const owner = session?.user.id
  const enabled =
    demo ||
    ((import.meta.env.VITE_APP_ENV || 'local') === 'local' &&
      import.meta.env.VITE_SUPABASE_URL === 'http://127.0.0.1:54321')
  async function call(action: string, body: object = {}) {
    const current = await client.auth.getSession()
    if (!current.data.session || current.data.session.user.id !== owner)
      throw Error('Bitte erneut anmelden.')
    const response = await fetch(`${base}/${action}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${current.data.session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok)
      throw Error(
        demo
          ? 'Withings-Demo nicht verfügbar oder Vorgang ungültig.'
          : 'Withings-Mock nicht erreichbar oder Vorgang ungültig. Bitte erneut versuchen.',
      )
    return response.json()
  }
  useEffect(() => {
    let active = true
    const current = ++epoch.current
    if (enabled && owner) {
      void (async () => {
        try {
          const currentSession = await client.auth.getSession()
          if (currentSession.data.session?.user.id !== owner) throw Error()
          const response = await fetch(`${base}/status`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${currentSession.data.session.access_token}`,
              'Content-Type': 'application/json',
            },
            body: '{}',
            signal: AbortSignal.timeout(8000),
          })
          if (!response.ok) throw Error()
          const result = (await response.json()) as Status
          if (active && current === epoch.current) {
            setStatus(result)
            setError('')
          }
        } catch {
          if (active)
            setError(
              demo
                ? 'Withings-Demo ist für dieses Konto nicht verfügbar.'
                : 'Lokaler Withings-Mock ist nicht gestartet.',
            )
        }
      })()
    }
    return () => {
      active = false
      epoch.current = current + 1
    }
  }, [enabled, owner, client])
  async function act(action: string) {
    const current = epoch.current
    setBusy(true)
    setError('')
    try {
      const result = await call(action, { confirm: true })
      if (current !== epoch.current) return
      if (action === 'start') {
        if (result.authorize !== `${base}/authorize` || !/^[a-f0-9]{64}$/.test(result.handoff))
          throw Error('Ungültiger Verknüpfungsstart.')
        const form = document.createElement('form'),
          input = document.createElement('input')
        form.method = 'POST'
        form.action = result.authorize
        input.name = 'handoff'
        input.type = 'hidden'
        input.value = result.handoff
        form.append(input)
        document.body.append(form)
        form.submit()
        form.remove()
      } else {
        const next = (await call('status')) as Status
        if (current === epoch.current) setStatus(next)
      }
    } catch (e) {
      if (current === epoch.current)
        setError(e instanceof Error ? e.message : 'Verknüpfung fehlgeschlagen.')
    } finally {
      if (current === epoch.current) setBusy(false)
    }
  }
  if (!enabled) return null
  return (
    <section
      aria-labelledby="withings-heading"
      className="mt-8 space-y-3 rounded-xl border border-border p-4"
    >
      <h2 id="withings-heading" className="font-semibold">
        Withings{' '}
        <span className="text-sm text-muted">{demo ? 'Offizielle Demo' : 'Lokaler Mock'}</span>
      </h2>
      <p role="status">
        {status
          ? demo && status.state === 'revocation_pending'
            ? 'Getrennt · Withings-Widerruf ausstehend'
            : (labels[status.state] ?? 'Unbekannter Zustand')
          : 'Verbindung laden …'}
      </p>
      {error && <p role="alert">{error}</p>}
      {status?.pending ? (
        <>
          <p>
            {demo
              ? 'Offizielles Withings-Demokonto verknüpfen?'
              : 'Synthetisches Mock-Konto verknüpfen?'}
          </p>
          <button
            className="min-h-11 rounded border px-4"
            disabled={busy}
            onClick={() => void act('complete')}
          >
            Verknüpfung bestätigen
          </button>
        </>
      ) : (
        <button
          className="min-h-11 rounded border px-4"
          disabled={busy}
          onClick={() => void act('start')}
        >
          {status?.state === 'active'
            ? 'Erneut verknüpfen'
            : demo
              ? 'Demo verknüpfen'
              : 'Mock verknüpfen'}
        </button>
      )}
      {status && status.state !== 'not_connected' && status.state !== 'disconnected' && (
        <details>
          <summary className="cursor-pointer py-3">Verbindung trennen</summary>
          <p className="text-sm">
            Gespeicherte Tokens werden gelöscht. Importierte Messwerte bleiben erhalten.
          </p>
          <button
            className="min-h-11 rounded border px-4"
            disabled={busy}
            onClick={() => void act('disconnect')}
          >
            Trennen bestätigen
          </button>
        </details>
      )}
    </section>
  )
}
