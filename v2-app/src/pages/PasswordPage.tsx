import { MfaGate } from '../features/auth/Mfa'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

export function PasswordPage() {
  const { client, session, loading, recovery } = useAuth()
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const { error } = await client.auth.updateUser({ password })
      setMessage(
        error
          ? 'Passwort konnte nicht geändert werden. Bitte fordere einen neuen Link an.'
          : 'Passwort geändert. Du kannst dich jetzt anmelden.',
      )
      if (!error) {
        await client.auth.signOut()
        setPassword('')
      }
    } catch {
      setMessage('Passwort konnte nicht geändert werden.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="mx-auto max-w-md p-6 text-ink">
      <h1 className="text-3xl font-bold">Neues Passwort</h1>
      {loading ? (
        <p role="status">Link wird geprüft …</p>
      ) : session && recovery ? (
        <MfaGate>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              Neues Passwort
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full rounded border p-3"
              />
            </label>
            <button disabled={busy} className="rounded bg-primary px-4 py-3 text-on-primary">
              Passwort speichern
            </button>
          </form>
        </MfaGate>
      ) : (
        <p className="mt-4">
          Der Link ist ungültig oder abgelaufen. Bitte fordere einen neuen Link an.
        </p>
      )}
      {message && (
        <p role="status" className="mt-4">
          {message}
        </p>
      )}
      <Link className="mt-6 inline-block text-primary underline" to="/login">
        Zur Anmeldung
      </Link>
    </main>
  )
}
