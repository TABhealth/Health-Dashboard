import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Button, Card, Input, Select } from '../../components/ui'
import { generateImportToken, tokenHash } from './handler'
import { activityLabels, vitalLabels } from '../apple-health/model'
const labels: Record<string, string> = {
  ...activityLabels,
  ...vitalLabels,
  heart_rate_min: 'Herzfrequenz (Minimum)',
  heart_rate_max: 'Herzfrequenz (Maximum)',
  sleep_analysis: 'Schlaf',
  workout: 'Trainings',
  weight: 'Gewicht',
  body_fat_percentage: 'Körperfett',
  lean_body_mass: 'Fettfreie Masse',
  body_mass_index: 'BMI',
  height: 'Körpergröße',
  waist_circumference: 'Taillenumfang',
}
const kinds: Record<string, string> = {
  aggregate: 'Tageswerte',
  sample: 'Einzelwerte',
  'aggregate:minute': 'Minutenwerte',
  'aggregate:hour': 'Stundenwerte',
  'aggregate:week': 'Wochenwerte',
  'aggregate:month': 'Monatswerte',
}
const groups: Record<string, string> = {
  steps: 'Schritte',
  activity: 'Aktivität',
  vitals: 'Vitalwerte',
  fitness: 'VO₂max',
  sleep: 'Schlaf',
  workouts: 'Trainings',
  body: 'Körpermessungen',
}
const reasons: Record<string, string> = {
  INVALID_JSON: 'JSON oder UTF-8 ungültig.',
  INVALID_STRUCTURE: 'JSON-Struktur oder Messwertformat prüfen.',
  SOURCE_MISSING: 'Quellenangabe fehlt. Quelle prüfen.',
  SOURCE_NOT_SELECTED: 'Quellen stimmen nicht überein.',
  MULTIPLE_SOURCES: 'Mehrere Quellen. Nur eine auswählen.',
  INVALID_TIMESTAMP: 'Datum oder UTC-Offset ungültig.',
  INVALID_AGGREGATE_BOUNDARY: 'Zeitgrenze passt nicht zur Gruppierung oder Zeitzone.',
  INVALID_UNIT: 'Einheit prüfen. Schritte benötigen count.',
  INVALID_VALUE: 'Messwert fehlt oder ist ungültig.',
  UNSUPPORTED_METRIC: 'Unbekannter Messwert.',
  EMPTY_EXPORT: 'Keine Messungen im Export.',
  BATCH_LIMIT: 'Mehr als 10.000 Werte. Zeitraum verkürzen.',
  AMBIGUOUS_IDENTITY: 'Mehrdeutige Einträge im Paket.',
  UNSUPPORTED_DATA_TYPE: 'Zusätzliche Datenart im Export.',
}

type Status = {
  streams?: { family: string; source: string; kind: string; zone: string }[]
  tokens: {
    id: string
    source: string
    active: boolean
    scopes: string[]
    expires: string
    version: number
    zone: string
    kind: string
    failed_at: string | null
    failed_status: number | null
    failed_reason?: string | null
  }[]
  runs: { at: string; added: number; corrected: number; repeated: number }[]
}
export function HealthExportSettings({ zone }: { zone: string }) {
  const { client } = useAuth()
  const [data, setData] = useState<Status | null>(null),
    [label, setLabel] = useState(''),
    [kind, setKind] = useState('aggregate'),
    [version, setVersion] = useState(2)
  const [scopes, setScopes] = useState<string[]>(['steps'])
  const editor = useRef<HTMLHeadingElement>(null)
  const [secret, setSecret] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function issue(previous?: Status['tokens'][number]) {
    setSecret('')
    const token = generateImportToken()
    const result = await client.rpc('hae_issue', {
      p_digest: await tokenHash(token),
      p_source: previous?.source ?? label.trim(),
      p_zone: previous?.zone ?? zone,
      p_kind: previous?.kind ?? kind,
      p_version: previous?.version ?? version,
      p_scopes: previous?.scopes ?? scopes,
      p_replace: previous?.id,
    })
    if (result.error) throw Error()
    setSecret(token)
  }
  const [checkedAt, setCheckedAt] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setCheckedAt(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  async function refresh() {
    const result = await client.rpc('hae_status')
    if (result.error) throw Error()

    setData(result.data as unknown as Status)
  }
  async function run(action?: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action?.()
      await refresh()
    } catch {
      setSecret('')
      setData(null)
      setError('Importstatus oder Änderung konnte nicht bestätigt werden.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card>
      <details
        onToggle={(event) => {
          if (event.currentTarget.open) void run()
          else setSecret('')
        }}
      >
        <summary>Health Auto Export</summary>
        <p role="status">{error || (busy ? 'Wird geladen …' : '')}</p>
        {data && (
          <>
            <details className="space-y-2">
              <summary>Erkannte Messwertquellen</summary>
              {!data.streams?.length && <p>Noch keine bestätigte Messreihe.</p>}
              {data.streams?.map((s) => (
                <div key={s.family} className="break-words">
                  <strong>{labels[s.family] ?? s.family}</strong> · <bdi>{s.source}</bdi>
                  <p className="text-sm text-muted">
                    {kinds[s.kind]} · {s.zone}
                  </p>
                </div>
              ))}
            </details>
            <h3>Importzugänge</h3>
            {data.tokens.map((t) => (
              <div className="space-y-2 break-words" key={t.id}>
                {t.source} · {t.active ? 'Aktiv' : 'Inaktiv'} · {kinds[t.kind]} · JSON v{t.version}{' '}
                · {t.zone}
                <p>
                  {t.scopes.map((id) => groups[id]).join(', ')} ·{' '}
                  {new Date(t.expires).toLocaleDateString('de-DE', { dateStyle: 'medium' })}{' '}
                  (Ablauf)
                </p>
                {t.active && Date.parse(t.expires) - checkedAt <= 10 * 86400000 && (
                  <p role="status">Zugang läuft in höchstens zehn Tagen ab.</p>
                )}
                {t.active && (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Token ersetzen und bisherige Datenart beibehalten? Danach den Header auf dem iPhone aktualisieren.',
                        )
                      )
                        void run(() => issue(t))
                    }}
                  >
                    Token ersetzen
                  </Button>
                )}
                {t.failed_at && (
                  <span>
                    {' '}
                    · Letzter abgelehnter Import am {new Date(t.failed_at).toLocaleString(
                      'de-DE',
                    )}{' '}
                    (
                    {t.failed_status === 409
                      ? 'Datenkonflikt'
                      : t.failed_status === 413
                        ? '413 · Paket größer als 1 MiB. Daten auf dem iPhone zusammenfassen.'
                        : t.failed_reason && Object.hasOwn(reasons, t.failed_reason)
                          ? `422 · ${reasons[t.failed_reason]} [${t.failed_reason}]`
                          : '422 · Exportformat prüfen. Kein Detailcode verfügbar.'}
                    )
                  </span>
                )}
                {t.active && t.kind === 'sample' && t.scopes.includes('steps') && (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      setSecret('')
                      setLabel(t.source)
                      setKind('aggregate')
                      setVersion(2)
                      setScopes(['steps'])
                      editor.current?.focus()
                    }}
                  >
                    Tageszugang für Schritte vorbereiten
                  </Button>
                )}
                {t.active && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const r = await client.rpc('hae_revoke', { p_id: t.id })
                        if (r.error) throw Error()
                        setSecret('')
                      })
                    }
                  >
                    Widerrufen
                  </Button>
                )}
              </div>
            ))}
            <h3 ref={editor} tabIndex={-1}>
              Neuer Importzugang
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0 sm:col-span-2">
                Zugangsname
                <Input
                  placeholder="z. B. HOS-01 Aktivität"
                  value={label}
                  maxLength={200}
                  onChange={(e) => setLabel(e.target.value)}
                />
              </label>
              <label>
                Exportversion
                <Select value={version} onChange={(e) => setVersion(Number(e.target.value))}>
                  <option>2</option>
                  <option>1</option>
                </Select>
              </label>
              <label>
                Datenart
                <Select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {Object.entries(kinds).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            <fieldset>
              <legend>Messwertgruppen</legend>
              <div className="grid gap-1 sm:grid-cols-2">
                {Object.entries(groups).map(([id, label]) => (
                  <label key={id} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={scopes.includes(id)}
                      onChange={(e) =>
                        setScopes(
                          e.target.checked ? [...scopes, id] : scopes.filter((v) => v !== id),
                        )
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            {scopes.includes('steps') && kind === 'aggregate' && (
              <p className="text-sm text-muted">
                Tagesgrenze: 00:00 Uhr ({zone}). Auf dem iPhone „Summarize Data“ einschalten und
                „Day“ wählen.
                {data.tokens.some(
                  (t) => t.active && t.kind === 'sample' && t.scopes.includes('steps'),
                ) &&
                  ' Der alte Zugang bleibt aktiv. Nach dem Wechsel separat widerrufen. Bei bereits importierten Einzelwerten zuerst den Datenbestand klären.'}
              </p>
            )}
            <Button
              disabled={busy || !label.trim() || !scopes.length}
              onClick={() => void run(() => issue())}
            >
              Import-Token erstellen
            </Button>
            {secret && (
              <label>
                Einmalig sichtbarer Import-Token
                <input
                  className="block w-full"
                  autoComplete="off"
                  readOnly
                  value={secret}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            )}
            <h3>Letzte Importe</h3>
            {!data.runs.length && <p>Noch kein Import.</p>}
            {data.runs.map((r, i) => (
              <div key={i}>
                {new Date(r.at).toLocaleString('de-DE')} · {r.added} neu · {r.corrected} korrigiert
                · {r.repeated} unverändert
              </div>
            ))}
            <Button disabled={busy} onClick={() => void run()}>
              Aktualisieren
            </Button>
          </>
        )}
      </details>
    </Card>
  )
}
