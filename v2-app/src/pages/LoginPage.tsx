import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

export function LoginPage() {
  const { client, session, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (loading) return <p role="status">Sitzung wird geprüft …</p>
  if (session) return <Navigate to="/" replace />
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setMessage('Anmeldung fehlgeschlagen. Bitte Zugangsdaten und Verbindung prüfen.')
    } catch {
      setMessage('Anmeldung nicht möglich. Bitte Verbindung prüfen.')
    } finally {
      setBusy(false)
      setPassword('')
    }
  }
  async function recover() {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage('Bitte zuerst eine gültige E-Mail-Adresse eingeben.')
      return
    }
    setBusy(true)
    try {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${import.meta.env.VITE_APP_ORIGIN || 'http://127.0.0.1:5173'}/passwort`,
      })
      setMessage(
        error
          ? 'Die Anfrage konnte nicht gesendet werden.'
          : 'Falls ein Konto besteht, wurde eine E-Mail zur Wiederherstellung versendet.',
      )
    } catch {
      setMessage('Die Anfrage konnte nicht gesendet werden.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-5 text-ink">
      <section className="w-full space-y-6 rounded-2xl border border-line bg-card p-8">
        <div>
          <p className="text-sm font-semibold text-primary">HEALTH OS 2027</p>
          <h1 className="mt-2 text-3xl font-bold">Willkommen zurück</h1>
          <p className="mt-2 text-muted">Melde dich bei deinem lokalen Testkonto an.</p>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block font-medium">
            E-Mail
            <input
              className="mt-1 w-full rounded-lg border border-slate-300 p-3"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="block font-medium">
            Passwort
            <input
              className="mt-1 w-full rounded-lg border border-slate-300 p-3"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button
            disabled={busy}
            className="w-full rounded-lg bg-primary p-3 font-semibold text-on-primary disabled:opacity-50"
          >
            {busy ? 'Bitte warten …' : 'Anmelden'}
          </button>
        </form>
        <button
          type="button"
          disabled={busy}
          onClick={() => void recover()}
          className="text-sm font-medium text-primary underline"
        >
          Passwort vergessen?
        </button>
        {message && (
          <p role="status" className="text-sm text-muted">
            {message}
          </p>
        )}
      </section>
    </main>
  )
}
