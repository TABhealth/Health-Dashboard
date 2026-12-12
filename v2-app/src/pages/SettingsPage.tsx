import { APPROVED_CLOUD_PROJECT_REF } from '../lib/environment'
import { HealthExportSettings } from '../features/health-export/HealthExportSettings'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../features/auth/AuthContext'
import { useTheme, type ThemePreference } from '../features/theme/ThemeContext'
import { WithingsConnection } from '../features/imports/WithingsConnection'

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
  const { preference, setPreference } = useTheme()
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
      const { error } = await client.rpc('health_os_v2_save_settings', {
        p_locale: values.locale,
        p_timezone: values.timezone,
        p_weight_unit: values.weight_unit,
        p_distance_unit: values.distance_unit,
        p_volume_unit: values.volume_unit,
        p_energy_unit: values.energy_unit,
        p_week_starts_on: values.week_starts_on,
      })
      if (error) throw error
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
      <label className="mt-6 block">
        Erscheinungsbild
        <select
          value={preference}
          onChange={(e) => setPreference(e.target.value as ThemePreference)}
          className="mt-1 block w-full rounded border p-3"
        >
          <option value="system">System</option>
          <option value="light">Hell</option>
          <option value="dark">Dunkel</option>
        </select>
      </label>
      <form onSubmit={save} className="mt-6 grid gap-4">
        <label>
          Sprache
          <select
            value={values.locale === 'de' ? 'de' : ''}
            onChange={(e) => setValues({ ...values, locale: e.target.value })}
            className="mt-1 block w-full rounded border p-3"
          >
            <option value="" disabled>
              Bitte Deutsch auswählen
            </option>
            <option value="de">Deutsch</option>
          </select>
        </label>
        <label>
          Zeitzone
          <input
            required
            maxLength={64}
            list="timezones"
            value={values.timezone}
            onChange={(e) => setValues({ ...values, timezone: e.target.value })}
            className="mt-1 block w-full rounded border p-3"
          />
          <datalist id="timezones">
            {Array.from(
              new Set([
                'UTC',
                'Europe/Berlin',
                ...(typeof Intl.supportedValuesOf === 'function'
                  ? Intl.supportedValuesOf('timeZone')
                  : []),
              ]),
            ).map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
          <span className="text-sm text-muted">Zum Beispiel Europe/Berlin</span>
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
          className="rounded bg-primary p-3 font-semibold text-on-primary disabled:opacity-50"
        >
          {busy ? 'Speichern …' : 'Speichern'}
        </button>
        <p role="status">{status}</p>
      </form>
      <WithingsConnection key={userId} />
      {(((import.meta.env.VITE_APP_ENV || 'local') === 'local' &&
        import.meta.env.VITE_SUPABASE_URL === 'http://127.0.0.1:54321') ||
        (import.meta.env.VITE_APP_ENV === 'cloud-test' &&
          import.meta.env.VITE_SUPABASE_URL ===
            'https://' + APPROVED_CLOUD_PROJECT_REF + '.supabase.co')) && (
        <HealthExportSettings key={userId + '-hae'} zone={values.timezone} />
      )}
    </section>
  )
}
