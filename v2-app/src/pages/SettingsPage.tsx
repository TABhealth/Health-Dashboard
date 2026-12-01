import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../features/auth/AuthContext'

type Values = {
  locale: string
  timezone: string
  weight_unit: string
  distance_unit: string
  volume_unit: string
  energy_unit: string
  week_starts_on: number
}
const options: Record<string, string[]> = {
  weight_unit: ['kg', 'lb'],
  distance_unit: ['km', 'mi'],
  volume_unit: ['ml', 'fl_oz'],
  energy_unit: ['kcal', 'kJ'],
}
const labels: Record<string, string> = {
  weight_unit: 'Gewichtseinheit',
  distance_unit: 'Entfernungseinheit',
  volume_unit: 'Volumeneinheit',
  energy_unit: 'Energieeinheit',
}

export function SettingsPage() {
  const { client, session } = useAuth()
  const userId = session?.user.id
  const [values, setValues] = useState<Values | null>(null)
  const [owner, setOwner] = useState<string>()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    if (!userId)
      return () => {
        active = false
      }
    void Promise.all([
      client.from('profiles').select('locale,timezone').eq('id', userId).single(),
      client
        .from('user_settings')
        .select('weight_unit,distance_unit,volume_unit,energy_unit,week_starts_on')
        .eq('user_id', userId)
        .single(),
    ])
      .then(([profile, settings]) => {
        if (!active) return
        if (profile.error || settings.error || !profile.data || !settings.data) {
          setStatus('Einstellungen konnten nicht geladen werden.')
          return
        }
        setValues({ ...profile.data, ...settings.data } as Values)
        setOwner(userId)
        setStatus('')
      })
      .catch(() => {
        if (active) setStatus('Einstellungen konnten nicht geladen werden.')
      })
    return () => {
      active = false
    }
  }, [client, userId])
  async function save(e: FormEvent) {
    e.preventDefault()
    if (!values || !userId || owner !== userId) return
    if (
      !/^[a-z]{2}(-[A-Z]{2})?$/.test(values.locale) ||
      !Object.entries(options).every(([key, allowed]) =>
        allowed.includes(values[key as keyof Values] as string),
      ) ||
      !Number.isInteger(values.week_starts_on) ||
      values.week_starts_on < 0 ||
      values.week_starts_on > 6
    ) {
      setStatus('Bitte überprüfe deine Eingaben.')
      return
    }
    try {
      new Intl.DateTimeFormat('de', { timeZone: values.timezone })
    } catch {
      setStatus('Bitte eine gültige IANA-Zeitzone eingeben.')
      return
    }
    setBusy(true)
    setStatus('Wird gespeichert …')
    try {
      const { locale, timezone, ...settings } = values
      const profile = await client
        .from('profiles')
        .update({ locale, timezone })
        .eq('id', userId)
        .select('id')
        .single()
      if (profile.error) throw profile.error
      const result = await client
        .from('user_settings')
        .update(settings)
        .eq('user_id', userId)
        .select('user_id')
        .single()
      if (result.error) {
        setStatus(
          'Profil gespeichert, Einstellungen konnten nicht gespeichert werden. Bitte erneut versuchen.',
        )
        return
      }
      setStatus('Einstellungen gespeichert.')
    } catch {
      setStatus('Speichern fehlgeschlagen. Bitte Anmeldung und Verbindung prüfen.')
    } finally {
      setBusy(false)
    }
  }
  if (!values || owner !== userId)
    return <p role="status">{status || 'Einstellungen werden geladen …'}</p>
  return (
    <section className="max-w-xl">
      <h1 className="text-3xl font-bold">Einstellungen</h1>
      <form onSubmit={save} className="mt-6 grid gap-4">
        <label>
          Sprache
          <input
            required
            pattern="[a-z]{2}(-[A-Z]{2})?"
            value={values.locale}
            onChange={(e) => setValues({ ...values, locale: e.target.value })}
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Zeitzone
          <input
            required
            maxLength={64}
            value={values.timezone}
            onChange={(e) => setValues({ ...values, timezone: e.target.value })}
            className="mt-1 block w-full rounded border p-3"
          />
          <span className="text-sm text-slate-600">Zum Beispiel Europe/Berlin</span>
        </label>
        {Object.entries(options).map(([key, allowed]) => (
          <label key={key}>
            {labels[key]}
            <select
              value={values[key as keyof Values]}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              className="mt-1 block w-full rounded border p-3"
            >
              {allowed.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Wochenbeginn
          <select
            value={values.week_starts_on}
            onChange={(e) => setValues({ ...values, week_starts_on: Number(e.target.value) })}
            className="mt-1 block w-full rounded border p-3"
          >
            {['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'].map(
              (day, i) => (
                <option value={i} key={day}>
                  {day}
                </option>
              ),
            )}
          </select>
        </label>
        <button
          disabled={busy}
          className="rounded bg-teal-700 p-3 font-semibold text-white disabled:opacity-50"
        >
          {busy ? 'Speichern …' : 'Speichern'}
        </button>
        <p role="status">{status}</p>
      </form>
    </section>
  )
}
