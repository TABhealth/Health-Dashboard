import { Button, Card, Input, PageHeader, Select } from '../components/ui'
import { APPROVED_CLOUD_PROJECT_REF } from '../lib/environment'
import { HealthExportSettings } from '../features/health-export/HealthExportSettings'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../features/auth/AuthContext'
import { useTheme, type ThemePreference } from '../features/theme/ThemeContext'
import { MfaSettings } from '../features/auth/Mfa'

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
  const [imports, setImports] = useState(false)
  const [savedZone, setSavedZone] = useState('')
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
        setSavedZone(profile.data.timezone)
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
      setSavedZone(values.timezone)
      setStatus('Einstellungen gespeichert.')
    } catch {
      setStatus('Speichern fehlgeschlagen. Bitte Anmeldung und Verbindung prüfen.')
    } finally {
      setBusy(false)
    }
  }
  if (!values || owner !== userId)
    return <p role="status">{status || 'Einstellungen werden geladen …'}</p>

  const enabled =
    ((import.meta.env.VITE_APP_ENV || 'local') === 'local' &&
      import.meta.env.VITE_SUPABASE_URL === 'http://127.0.0.1:54321') ||
    (import.meta.env.VITE_APP_ENV === 'production' &&
      import.meta.env.VITE_SUPABASE_URL ===
        'https://' + APPROVED_CLOUD_PROJECT_REF + '.supabase.co')
  return (
    <section className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Einstellungen" />
        <label className="flex items-center gap-3 text-sm text-muted">
          Erscheinungsbild
          <Select
            className="min-w-28 text-ink"
            value={preference}
            onChange={(e) => setPreference(e.target.value as ThemePreference)}
          >
            <option value="system">System</option>
            <option value="light">Hell</option>
            <option value="dark">Dunkel</option>
          </Select>
        </label>
      </div>
      {enabled && (
        <nav aria-label="Einstellungen" className="flex flex-wrap gap-x-4 border-b border-line">
          {['Allgemein', 'Health Auto Export'].map((title, i) => (
            <button
              key={title}
              aria-current={imports === Boolean(i) ? 'page' : undefined}
              className="min-h-11 border-b-2 border-transparent aria-[current=page]:border-primary aria-[current=page]:font-semibold"
              onClick={() => setImports(Boolean(i))}
            >
              {title}
            </button>
          ))}
        </nav>
      )}
      {imports && enabled ? (
        <HealthExportSettings key={userId + '-hae'} zone={savedZone} />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
          <Card>
            <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
              <h2 className="text-xl font-semibold sm:col-span-2">Region & Einheiten</h2>
              <label>
                Sprache
                <Select
                  value={values.locale === 'de' ? 'de' : ''}
                  onChange={(e) => setValues({ ...values, locale: e.target.value })}
                  className="mt-1 block"
                >
                  <option value="" disabled>
                    Bitte Deutsch auswählen
                  </option>
                  <option value="de">Deutsch</option>
                </Select>
              </label>
              <label>
                Zeitzone
                <Input
                  required
                  maxLength={64}
                  list="timezones"
                  value={values.timezone}
                  onChange={(e) => setValues({ ...values, timezone: e.target.value })}
                  className="mt-1 block"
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
              </label>
              {Object.entries(options).map(([key, allowed]) => (
                <label key={key}>
                  {labels[key]}
                  <Select
                    value={values[key as keyof Values]}
                    onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                    className="mt-1 block"
                  >
                    {allowed.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </Select>
                </label>
              ))}
              <label>
                Wochenbeginn
                <Select
                  value={values.week_starts_on}
                  onChange={(e) => setValues({ ...values, week_starts_on: Number(e.target.value) })}
                  className="mt-1 block"
                >
                  {[
                    'Sonntag',
                    'Montag',
                    'Dienstag',
                    'Mittwoch',
                    'Donnerstag',
                    'Freitag',
                    'Samstag',
                  ].map((day, i) => (
                    <option value={i} key={day}>
                      {day}
                    </option>
                  ))}
                </Select>
              </label>

              <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 sm:col-span-2">
                <Button disabled={busy}>{busy ? 'Speichern …' : 'Speichern'}</Button>
                <p role="status">{status}</p>
              </div>
            </form>
          </Card>
          <MfaSettings key={userId} />
        </div>
      )}
    </section>
  )
}
