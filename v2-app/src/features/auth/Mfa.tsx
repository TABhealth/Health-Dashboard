import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { Card, Button, Input } from '../../components/ui'

function Verify({ id, done }: { id: string; done: () => void }) {
  const { client } = useAuth()
  const [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false)
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        setError(false)
        try {
          const result = await client.auth.mfa.challengeAndVerify({ factorId: id, code })
          if (result.error) throw Error()
          done()
        } catch {
          setError(true)
        } finally {
          setCode('')
          setBusy(false)
        }
      }}
    >
      <label className="block">
        Authenticator-Code
        <Input
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          required
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      {error && <p role="alert">Prüfung fehlgeschlagen. Verbindung und aktuellen Code prüfen.</p>}
      <Button disabled={busy || code.length !== 6}>Code bestätigen</Button>
    </form>
  )
}

export function MfaGate({ children }: { children: ReactNode }) {
  const { client, session } = useAuth()
  const [verified, setVerified] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)
  const factor = session?.user.factors?.find(
    (f) => f.factor_type === 'totp' && f.status === 'verified',
  )
  useEffect(() => {
    if (!factor) return
    let live = true
    void client.auth.mfa
      .getAuthenticatorAssuranceLevel()
      .then((r) => {
        if (!live) return
        if (r.error) setFailed(true)
        else setVerified(r.data.currentLevel === 'aal2')
      })
      .catch(() => {
        if (live) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [client, factor])
  if (!factor || verified) return children
  return (
    <main className="mx-auto max-w-md p-5">
      <Card className="space-y-4">
        <h1 className="text-xl font-semibold">Zweiter Faktor</h1>
        {failed ? (
          <p role="alert">Sitzung konnte nicht geprüft werden.</p>
        ) : verified === null ? (
          <p role="status">Sitzung wird geprüft …</p>
        ) : (
          <Verify id={factor.id} done={() => setVerified(true)} />
        )}
        <Button variant="secondary" onClick={() => void client.auth.signOut({ scope: 'local' })}>
          Abmelden
        </Button>
      </Card>
    </main>
  )
}

export function MfaSettings() {
  const { client, session } = useAuth()
  const [pending, setPending] = useState<{ id: string; qr: string; secret: string }>()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false)
  const factor = session?.user.factors?.find(
    (f) => f.factor_type === 'totp' && f.status === 'verified',
  )
  async function change() {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      if (pending || factor) {
        const id = pending?.id ?? factor!.id
        if (factor && !window.confirm('Zweiten Faktor wirklich entfernen?')) return
        if ((await client.auth.mfa.unenroll({ factorId: id })).error) throw Error()
        setPending(undefined)
        if (factor) await client.auth.refreshSession()
      } else {
        const result = await client.auth.mfa.enroll({
          factorType: 'totp',
          issuer: 'Health OS',
          friendlyName: 'Health OS ' + crypto.randomUUID().slice(0, 8),
        })
        if (result.error) throw Error()
        setPending({
          id: result.data.id,
          qr: result.data.totp.qr_code,
          secret: result.data.totp.secret,
        })
      }
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-semibold">Zwei-Faktor-Authentifizierung</h2>
      {pending ? (
        <>
          <p>
            In der Authenticator-App scannen. Einrichtungsschlüssel nur im geschützten
            Passwortmanager sichern.
          </p>
          <img
            src={pending.qr}
            alt="QR-Code zur Einrichtung"
            className="w-52 max-w-full bg-white p-2"
          />
          <details>
            <summary>Einrichtungsschlüssel anzeigen</summary>
            <code className="break-all">{pending.secret}</code>
          </details>
          <Verify id={pending.id} done={() => setPending(undefined)} />
        </>
      ) : (
        factor && <p role="status">Zweiter Faktor aktiv</p>
      )}
      {error && <p role="alert">Zweiter Faktor konnte nicht geändert werden.</p>}
      <Button variant="secondary" disabled={busy} onClick={change}>
        {pending ? 'Abbrechen' : factor ? 'Zweiten Faktor entfernen' : 'Zweiten Faktor einrichten'}
      </Button>
    </Card>
  )
}
