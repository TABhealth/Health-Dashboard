import { duration } from '../../lib/duration'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Badge, Button, Card, Input, Select } from '../../components/ui'
import { generateImportToken, tokenHash } from './handler'
import { activityLabels, vitalLabels } from '../apple-health/model'
const labels: Record<string, string> = {
  ...activityLabels,
  ...vitalLabels,
  heart_rate: 'Herzfrequenz',
  heart_rate_min: 'Herzfrequenz (Minimum)',
  heart_rate_max: 'Herzfrequenz (Maximum)',
  sleep_analysis: 'Schlaf',
  workout: 'Trainings',
  workout_duration: 'Trainingsdauer',
  workout_elapsed: 'Verstrichene Trainingszeit',
  workout_active_energy: 'Aktivitätsenergie beim Training',
  workout_total_energy: 'Gesamtenergie beim Training',
  workout_distance: 'Trainingsdistanz',
  workout_ascent: 'Aufstieg',
  workout_descent: 'Abstieg',
  workout_average_speed: 'Durchschnittsgeschwindigkeit',
  workout_max_speed: 'Höchstgeschwindigkeit',
  apple_stand_time: 'Stehzeit',
  apple_move_time: 'Bewegungszeit',
  flights_climbed: 'Gestiegene Stockwerke',
  basal_energy_burned: 'Ruheenergie',
  walking_heart_rate_average: 'Herzfrequenz beim Gehen',
  recovery_hrv: 'HRV nach Belastung',
  heart_rate_recovery_one_minute: 'Herzfrequenzerholung nach einer Minute',
  atrial_fibrillation_burden: 'Vorhofflimmerlast',
  apple_sleeping_wrist_temperature: 'Handgelenktemperatur im Schlaf',
  basal_body_temperature: 'Basaltemperatur',
  breathing_disturbances: 'Atemstörungen',
  forced_expiratory_volume_1: 'Einsekundenkapazität',
  forced_vital_capacity: 'Forcierte Vitalkapazität',
  peripheral_perfusion_index: 'Peripherer Perfusionsindex',
  peak_expiratory_flow_rate: 'Maximaler Ausatemfluss',
  blood_glucose: 'Blutzucker',
  body_temperature: 'Körpertemperatur',
  blood_pressure_systolic: 'Systolischer Blutdruck',
  blood_pressure_diastolic: 'Diastolischer Blutdruck',
  running_ground_contact_time: 'Bodenkontaktzeit',
  running_stride_length: 'Schrittlänge beim Laufen',
  running_vertical_oscillation: 'Vertikale Bewegung beim Laufen',
  stair_speed_up: 'Geschwindigkeit treppauf',
  stair_speed_down: 'Geschwindigkeit treppab',
  six_minute_walking_test_distance: 'Sechs-Minuten-Gehtest',
  distance_downhill_snow_sports: 'Abfahrtsstrecke im Wintersport',
  wheelchair_distance: 'Rollstuhlstrecke',
  push_count: 'Rollstuhlschübe',
  swimming_stroke_count: 'Schwimmzüge',
  cycling_cadence: 'Trittfrequenz',
  cycling_functional_threshold_power: 'Funktionelle Schwellenleistung',
  cycling_power: 'Radleistung',
  running_power: 'Laufleistung',
  cycling_speed: 'Radgeschwindigkeit',
  running_speed: 'Laufgeschwindigkeit',
  physical_effort: 'Körperliche Anstrengung',
  underwater_depth: 'Tauchtiefe',
  walking_speed: 'Gehgeschwindigkeit',
  walking_step_length: 'Schrittlänge beim Gehen',
  walking_asymmetry_percentage: 'Gangasymmetrie',
  walking_double_support_percentage: 'Doppelstützzeit',
  sleep_analysis_totalsleep: 'Schlafdauer',
  sleep_analysis_asleep: 'Schlaf ohne Phasenzuordnung',
  sleep_analysis_core: 'Kernschlaf',
  sleep_analysis_deep: 'Tiefschlaf',
  sleep_analysis_rem: 'REM-Schlaf',
  sleep_analysis_inbed: 'Bettzeit',
  sleep_analysis_awake: 'Wachzeit',
  sleep_analysis_onset_clock: 'Einschlafzeit',
  sleep_analysis_wake_clock: 'Aufwachzeit',
  weight: 'Gewicht',
  body_fat_percentage: 'Körperfett',
  lean_body_mass: 'Fettfreie Masse',
  body_mass_index: 'BMI',
  height: 'Körpergröße',
  waist_circumference: 'Taillenumfang',
}
const seriesLabels: Record<string, string> = {
  heartRateData: 'Trainingspuls',
  heartRateRecovery: 'Erholungspuls',
  stepCount: 'Schritte',
  activeEnergy: 'Aktivitätsenergie',
  basalEnergy: 'Ruheenergie',
  cyclingCadence: 'Trittfrequenz',
  cyclingDistance: 'Radstrecke',
  cyclingPower: 'Radleistung',
  cyclingSpeed: 'Radgeschwindigkeit',
  swimDistance: 'Schwimmstrecke',
  swimStroke: 'Schwimmzüge',
  walkingAndRunningDistance: 'Geh- und Laufdistanz',
}
function metricName(key: string) {
  if (Object.hasOwn(labels, key)) return labels[key]
  const series = /^workout_series_(\w+)_(Min|Avg|Max|qty)$/.exec(key)
  if (!series || !Object.hasOwn(seriesLabels, series[1])) return 'Messwert'
  const suffix: Record<string, string> = {
    Min: ' (Minimum)',
    Avg: ' (Mittelwert)',
    Max: ' (Maximum)',
    qty: '',
  }
  return seriesLabels[series[1]] + suffix[series[2]]
}
function changeValues(c: Change) {
  if (c.metric.startsWith('sleep_analysis_') && c.unit === 'hr')
    return (c.before === null ? '' : duration(c.before * 60) + ' → ') + duration(c.after * 60)
  const minutes = c.unit === 's' && ['workout_duration', 'workout_elapsed'].includes(c.metric)
  const format = (n: number) =>
    minutes
      ? (n / 60).toLocaleString('de-DE', { maximumFractionDigits: 2 })
      : n.toLocaleString('de-DE')
  const unit = minutes
    ? 'Min.'
    : c.unit === 'count'
      ? ''
      : c.unit === 'count/min'
        ? 'pro Min.'
        : c.unit
  return (
    (c.before === null ? '' : format(c.before) + ' → ') + format(c.after) + (unit ? ' ' + unit : '')
  )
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
  REVIEW_PENDING:
    'Ein anderes Paket wartet auf Prüfung. Erst übernehmen oder verwerfen, dann erneut senden.',
  STREAM_CONFLICT: 'Datenart oder Zeitzone weicht von der vorhandenen Messreihe ab.',
  SOURCE_CONFLICT:
    'Quelle oder Trainingszuordnung widersprüchlich. Bei Trainings Beginn, Sportart und Quelle prüfen.',
  SUPERSEDED_VALUE: 'Bereits abgelöster Messwert.',
  OVERLAPPING_DEVICE: 'Gerätewechsel überschneidet sich mit vorhandenen Messungen.',
  AMBIGUOUS: 'Mehrdeutige Messungen im Paket.',
  INVALID_READING: 'Messwert oder Tagesgrenze ungültig.',
  SPLIT_REVIEW: 'Zu viele Änderungen. Zeitraum verkürzen.',
  STALE_REVIEW: 'Prüfung überholt. Bitte aktualisieren.',
  UNIQUE_CONFLICT: 'Datenbankschlüssel bereits belegt.',
  REFERENCE_CONFLICT: 'Zugehöriger Datensatz nicht verfügbar.',
  INVALID_METRICS: 'Messwertliste fehlt oder hat ein falsches Format.',
  INVALID_METRIC: 'Name oder Datenliste einer Messreihe ungültig.',
  INVALID_SAMPLE: 'Einzelmessung ist kein gültiger Datensatz.',
  INVALID_SOURCE: 'Format der Quellenangabe prüfen.',
  INVALID_RANGE: 'Messwert außerhalb des zulässigen Bereichs.',
  SLEEP_TIME: 'Start oder Ende des Schlafintervalls fehlt oder ist ungültig.',
  INCONSISTENT_INTERVAL: 'Mehrere Zeitangaben desselben Schlafintervalls widersprechen sich.',
  INVALID_SLEEP: 'Ende des Schlafintervalls liegt nicht nach dem Beginn.',
  SLEEP_STAGE: 'Schlafphase fehlt oder ist unbekannt.',
  SLEEP_DURATION: 'Schlafdauer in Stunden fehlt oder passt nicht zum Intervall.',
  UNSUPPORTED_SLEEP_SUMMARY:
    'Schlaf als Einzelwerte in Stunden exportieren. Zusammenfassung prüfen.',
  EMPTY_SUMMARY: 'Schlafzusammenfassung ohne Dauer.',
  LEAN_MASS_UNIT: 'Einheit der mageren Körpermasse prüfen. Kilogramm auswählen.',
  VO2_UNIT: 'Einheit von VO₂max prüfen. Einheitenlokalisierung ausschalten.',
  INVALID_WORKOUTS: 'Trainingsliste ungültig.',
  INVALID_WORKOUT: 'Name oder Zeitraum des Trainings ungültig.',
  INVALID_WORKOUT_ID: 'Eindeutige Trainings-ID fehlt oder ist ungültig.',
  WORKOUT_SOURCE_REQUIRED: 'Trainings benötigen einen Einzelwertzugang.',
  MISSING_DURATION: 'Trainingsdauer in Sekunden fehlt.',
  INVALID_DURATION: 'Trainingsdauer passt nicht zum Zeitraum.',
  INVALID_WORKOUT_QUANTITY: 'Wert oder Einheit einer Trainingskennzahl ungültig.',
  INVALID_SERIES: 'Trainingsmessreihe ungültig.',
  INVALID_SERIES_UNIT: 'Einheit der Trainingsmessreihe nicht unterstützt.',
  INVALID_SERIES_VALUE: 'Wert der Trainingsmessreihe ungültig.',
  INVALID_JSON: 'JSON oder UTF-8 ungültig.',
  INVALID_STRUCTURE: 'JSON-Struktur oder Messwertformat prüfen.',
  SOURCE_MISSING: 'Quellenangabe fehlt. Quelle prüfen.',
  SOURCE_NOT_SELECTED: 'Quellen stimmen nicht überein.',
  MULTIPLE_SOURCES:
    'Getrennte Werte aus mehreren Quellen. Eine Quelle oder eine gemeinsame Tagessumme wählen.',
  INVALID_TIMESTAMP: 'Datum oder UTC-Offset ungültig.',
  INVALID_AGGREGATE_BOUNDARY: 'Zeitgrenze passt nicht zur Gruppierung oder Zeitzone.',
  INVALID_UNIT: 'Einheit prüfen und Einheitenlokalisierung ausschalten.',
  INVALID_VALUE: 'Messwert fehlt oder ist ungültig.',
  UNSUPPORTED_METRIC: 'Unbekannter Messwert.',
  EMPTY_EXPORT: 'Keine Messungen im Export.',
  BATCH_LIMIT: 'Mehr als 10.000 Werte. Zeitraum verkürzen.',
  AMBIGUOUS_IDENTITY: 'Mehrdeutige Einträge im Paket.',
  UNSUPPORTED_DATA_TYPE: 'Zusätzliche Datenart im Export.',
}

type Access = {
  id: string
  source: string
  active: boolean
  revoked: boolean
  scopes: string[]
  expires: string
  version: number
  zone: string
  kind: string
  synced: string | null
  failed_at: string | null
  failed_status: number | null
  failed_reason: string | null
}
type Change = {
  metric: string
  day: string
  previous: string | null
  source: string
  before: number | null
  after: number
  unit: string
}
type Status = {
  tokens: Access[]
  streams: { family: string; source: string; kind: string; zone: string; since: string | null }[]
  runs: {
    at: string
    access: string | null
    added: number
    corrected: number
    repeated: number
    issues?: string[] | null
    omitted?: string[] | null
  }[]
  failures: {
    at: string
    access: string
    status: number
    reason: string | null
    issues?: string[] | null
  }[]
  reviews: {
    id: string
    access: string
    at: string
    changes: Change[]
    size: number
    issues?: string[] | null
    omitted?: string[] | null
  }[]
}
const plans = [
  { name: 'Tageswerte', kind: 'aggregate', scopes: ['steps', 'activity', 'vitals'] },
  { name: 'Einzelmessungen', kind: 'sample', scopes: ['fitness', 'sleep', 'body'] },
  { name: 'Trainings', kind: 'sample', scopes: ['workouts'] },
]
function stamp(value: string, zone: string) {
  return new Date(value).toLocaleString('de-DE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: zone,
  })
}
function problem(code: number | null, reason: string | null) {
  if (code === 413) return '413 · Paket größer als 1 MiB. Zeitraum verkürzen.'
  if (code === 409 && !reason) return 'Konflikt. Offene Änderungen, Datenart und Zeitraum prüfen.'
  return reason && Object.hasOwn(reasons, reason) ? reasons[reason] : 'Exportformat prüfen.'
}
const heading = 'text-lg font-semibold tracking-tight'
const alertStyle = 'rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-sm'
function omittedNames(keys: string[]) {
  return keys.map(metricName).join(', ')
}
function Issues({ codes }: { codes: string[] }) {
  const specific = codes.filter((c) => /^(SPLIT|LABEL):[a-z_]+$/.test(c))
  const approval = codes.includes('AWAITING_APPROVAL')
  if (specific.length)
    return (
      <>
        {approval && <p>Weitere Messwerte wurden zur Prüfung vorgemerkt.</p>}
        <ul className="space-y-1 text-sm">
          {specific.map((code) => {
            const [cause, metric] = code.split(':')
            return (
              <li key={code}>
                <strong>{metricName(metric)}</strong>
                {' · '}
                {cause === 'SPLIT'
                  ? 'Mehrere getrennte Tageswerte für denselben Tag.'
                  : 'Quellenliste nicht eindeutig. Leere oder doppelte Einträge prüfen.'}
              </li>
            )
          })}
        </ul>
        <details className="text-sm">
          <summary className="cursor-pointer">Quellenkonflikt lösen</summary>
          In Health Auto Export nur die betroffene Messgröße für denselben Zeitraum mit
          Tageszusammenfassung erneut senden. Eine gemeinsame Tagessumme oder eine einzelne passende
          Quelle wählen. Vor einer Bestätigung mit Apple Health vergleichen.
        </details>
      </>
    )
  if (approval) return <p>Diese Werte wurden zur Bestätigung vorgemerkt.</p>
  return (
    <ul className="space-y-1 text-sm">
      {codes.map((c) => (
        <li key={c}>
          {problem(422, c)} <span className="text-xs">{c}</span>
        </li>
      ))}
    </ul>
  )
}
function History({ data, zone }: { data: Status; zone: string }) {
  const rows = [...data.runs, ...data.failures].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return (
    <Card className="space-y-4">
      <h2 className={heading}>Importhistorie</h2>
      {!rows.length ? (
        <p className="text-muted">Noch kein Import.</p>
      ) : (
        <div className="max-h-96 overflow-auto" tabIndex={0} aria-label="Importverlauf">
          <table className="w-full text-right text-sm tabular-nums">
            <thead className="sticky top-0 bg-card text-muted">
              <tr>
                {['Datum', 'Status', 'Neu', 'Korrigiert', 'Unverändert'].map((v, i) => (
                  <th
                    key={v}
                    scope="col"
                    className={'p-2 font-medium ' + (i < 2 ? 'text-left' : '')}
                  >
                    {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr className="border-t border-line align-top" key={i}>
                  <td className="p-2 text-left">
                    {stamp(r.at, zone)}
                    <div className="max-w-56 break-words text-xs text-muted">
                      {data.tokens.find((t) => t.id === r.access)?.source}
                    </div>
                  </td>
                  {'status' in r ? (
                    <>
                      <td className="p-2 text-left">
                        <details>
                          <summary className="cursor-pointer font-semibold">
                            Fehler {r.status}
                          </summary>
                          {(!r.issues?.length || r.status !== 422) && (
                            <p>
                              {problem(r.status, r.reason)} {r.reason}
                            </p>
                          )}
                          <Issues codes={r.issues ?? []} />
                        </details>
                      </td>
                      <td className="p-2" colSpan={3}>
                        –
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-2 text-left font-medium">
                        {r.omitted?.length ? (
                          <details>
                            <summary className="cursor-pointer">
                              {r.issues?.includes('AWAITING_APPROVAL')
                                ? 'Teilimport · 202'
                                : 'Teilimport · 207'}
                            </summary>
                            <p>Ausgelassen: {omittedNames(r.omitted)}</p>
                            <Issues codes={r.issues ?? []} />
                          </details>
                        ) : (
                          <span className="text-primary">Erfolgreich</span>
                        )}
                      </td>
                      <td className="p-2">{r.added}</td>
                      <td className="p-2">{r.corrected}</td>
                      <td className="p-2">{r.repeated}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
export function HealthExportSettings({ zone }: { zone: string }) {
  const { client } = useAuth()
  const [data, setData] = useState<Status | null>(null),
    [label, setLabel] = useState(''),
    [kind, setKind] = useState('aggregate'),
    [version, setVersion] = useState(2)
  const [scopes, setScopes] = useState<string[]>(['steps'])
  const dialog = useRef<HTMLDialogElement>(null)
  const [secret, setSecret] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [checkedAt, setCheckedAt] = useState(Date.now)
  useEffect(() => {
    let live = true
    const timer = window.setInterval(() => setCheckedAt(Date.now()), 60000)
    void Promise.resolve(client.rpc('hae_status'))
      .then((r) => {
        if (live) {
          if (r.error || !r.data) setError('Status nicht verfügbar.')
          else setData(r.data as unknown as Status)
        }
      })
      .catch(() => {
        if (live) setError('Verbindung prüfen.')
      })
    return () => {
      live = false
      window.clearInterval(timer)
    }
  }, [client])
  async function run(action?: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      if (action) await action()
      const result = await client.rpc('hae_status')
      if (result.error || !result.data) throw Error()
      setData(result.data as unknown as Status)
      setCheckedAt(Date.now)
    } catch {
      setData(null)
      setError('Stand nicht bestätigt. Bitte aktualisieren und erneut prüfen.')
    } finally {
      setBusy(false)
    }
  }
  async function issue(previous?: Access) {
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
    if (!dialog.current?.open) dialog.current?.showModal()
  }
  function open(name = '') {
    setSecret('')
    setLabel(name)
    setKind('aggregate')
    setVersion(2)
    setScopes(['steps'])
    dialog.current?.showModal()
  }
  function decide(id: string, accept: boolean) {
    void run(async () => {
      const result = await client.rpc('hae_review', { p_id: id, p_accept: accept })
      if (result.error) {
        const { code, message } = result.error
        setError(
          code === 'PT409' && Object.hasOwn(reasons, message)
            ? reasons[message]
            : code === 'PT403'
              ? 'Importzugang abgelaufen oder nicht berechtigt.'
              : 'Änderung nicht übernommen. Bitte aktuellen Stand prüfen.',
        )
      }
    })
  }
  const active = data?.tokens.filter((t) => t.active && Date.parse(t.expires) > checkedAt) ?? []
  const inactive = data?.tokens.filter((t) => !active.includes(t)) ?? []
  const failed = active.filter(
    (t) => t.failed_at && (!t.synced || Date.parse(t.failed_at) > Date.parse(t.synced)),
  )
  const reviews = data?.reviews ?? []
  const partials = active.flatMap((t) => {
    const last = data?.runs.find((r) => r.access === t.id)
    if (last?.issues?.includes('AWAITING_APPROVAL') && !reviews.some((q) => q.access === t.id)) {
      const omitted = last.issues
        .filter((c) => /^(SPLIT|LABEL):/.test(c))
        .map((c) => c.split(':')[1])
      return omitted.length
        ? [
            {
              token: t,
              run: { ...last, issues: last.issues.filter((c) => c !== 'AWAITING_APPROVAL') },
              omitted: [...new Set(omitted)],
            },
          ]
        : []
    }
    return last?.omitted?.length ? [{ token: t, run: last, omitted: last.omitted }] : []
  })
  function access(t: Access) {
    const enabled = active.includes(t)
    return (
      <li
        key={t.id}
        className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4"
      >
        <div className="min-w-0 flex-1 basis-60 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="break-all">{t.source}</strong>
            <Badge>{enabled ? 'Aktiv' : t.revoked ? 'Widerrufen' : 'Abgelaufen'}</Badge>
          </div>
          <p className="text-sm">{t.scopes.map((id) => groups[id]).join(' · ')}</p>
          <p className="text-sm text-muted">
            {kinds[t.kind]} ·{' '}
            {t.revoked
              ? 'Gesperrt'
              : 'Ablauf ' + new Date(t.expires).toLocaleDateString('de-DE', { timeZone: zone })}
          </p>
          {enabled && Date.parse(t.expires) - checkedAt <= 864000000 && (
            <p role="status" className={alertStyle}>
              Zugang läuft in höchstens zehn Tagen ab.
            </p>
          )}
          <details className="text-sm text-muted">
            <summary className="cursor-pointer py-1">Details</summary>JSON v{t.version} · {t.zone}
            {t.synced && ' · ' + stamp(t.synced, zone)}
          </details>
        </div>
        {enabled && (
          <div className="flex flex-wrap gap-2">
            {t.kind === 'sample' && t.scopes.includes('steps') && (
              <Button disabled={busy} variant="secondary" onClick={() => open(t.source)}>
                Tageszugang für Schritte vorbereiten
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Token ersetzen? Der bisherige Token und offene Vorschläge verfallen.',
                  )
                )
                  void run(() => issue(t))
              }}
            >
              Token ersetzen
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Zugang widerrufen und offene Vorschläge verwerfen?'))
                  void run(async () => {
                    const r = await client.rpc('hae_revoke', { p_id: t.id })
                    if (r.error) throw Error()
                  })
              }}
            >
              Widerrufen
            </Button>
          </div>
        )}
      </li>
    )
  }
  return (
    <div className="min-w-0 space-y-5 break-words">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={heading}>Synchronisierung</h2>
        <Button variant="secondary" disabled={busy || (!data && !error)} onClick={() => void run()}>
          Aktualisieren
        </Button>
      </div>
      {error && (
        <p role="alert" className={alertStyle}>
          {error}
        </p>
      )}
      {(busy || (!data && !error)) && <p role="status">Wird geladen …</p>}
      {data && (
        <>
          <Card className="grid gap-4 sm:grid-cols-3">
            {['Letzter Import', 'Status', 'Aktive Zugänge'].map((name, i) => (
              <div key={name}>
                <p className="text-sm text-muted">{name}</p>
                <p className="mt-1 text-xl font-semibold">
                  {
                    [
                      data.runs[0] ? stamp(data.runs[0].at, zone) : 'Noch kein Import',
                      failed.length
                        ? 'Fehler prüfen'
                        : partials.length
                          ? 'Teilimport prüfen'
                          : reviews.length
                            ? 'Prüfung offen'
                            : !active.length
                              ? 'Inaktiv'
                              : !data.runs.length
                                ? 'Bereit'
                                : 'Empfangen',
                      active.length,
                    ][i]
                  }
                </p>
              </div>
            ))}
          </Card>
          {partials.map(({ token, run, omitted }) => (
            <div role="alert" key={token.id} className={alertStyle}>
              <strong>Teilimport · {token.source}</strong> · {stamp(run.at, zone)}
              <p>Noch nicht übernommen: {omittedNames(omitted)}</p>
              <Issues codes={run.issues ?? []} />
            </div>
          ))}
          {failed.map((t) => (
            <div role="alert" className={alertStyle} key={t.id}>
              <strong>{t.source}</strong> · {stamp(t.failed_at!, zone)}
              <p>{problem(t.failed_status, t.failed_reason ?? null)}</p>
              <Issues
                codes={
                  data.failures
                    .find((f) => f.access === t.id && f.at === t.failed_at)
                    ?.issues?.filter((c) => c !== t.failed_reason) ?? []
                }
              />
              <details>
                <summary className="cursor-pointer py-1">Fehlerdetails</summary>HTTP{' '}
                {t.failed_status} · {t.failed_reason}
              </details>
            </div>
          ))}
          {reviews.map((q) => (
            <Card key={q.id} className="space-y-3 border-primary">
              <h2 className={heading}>
                Änderungen prüfen · {data.tokens.find((t) => t.id === q.access)?.source}
              </h2>
              {q.omitted?.length ? (
                <div className={alertStyle}>
                  <strong>Ausgelassen: {omittedNames(q.omitted)}</strong>
                  <Issues codes={q.issues ?? []} />
                </div>
              ) : null}
              <p className="text-sm">
                {stamp(q.at, zone)} · {q.size} Werte im Paket · 48 Stunden gültig
              </p>
              <p className="text-sm text-muted">
                Nur übernehmen, wenn Quelle und Werte mit Apple Health übereinstimmen.
              </p>
              <ul className="max-h-72 divide-y divide-line overflow-auto">
                {q.changes.map((c, i) => (
                  <li className="grid gap-1 py-2 text-sm sm:grid-cols-3" key={i}>
                    <strong>
                      {c.day.split('-').reverse().join('.')} · {metricName(c.metric)}
                    </strong>
                    <bdi>
                      {c.previous && c.previous !== c.source ? c.previous + ' → ' : ''}
                      {c.source}
                    </bdi>
                    <span>{changeValues(c)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => decide(q.id, true)}>
                  Paket übernehmen
                </Button>
                <Button disabled={busy} variant="secondary" onClick={() => decide(q.id, false)}>
                  Verwerfen
                </Button>
              </div>
            </Card>
          ))}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={heading}>Importzugänge</h2>
              <Button disabled={busy} onClick={() => open()}>
                Neuer Importzugang
              </Button>
            </div>
            {!active.length && <p className="text-muted">Keine aktiven Zugänge.</p>}
            <ul>{active.map(access)}</ul>
            {inactive.length > 0 && (
              <details>
                <summary className="cursor-pointer py-2">
                  Inaktive Zugänge ({inactive.length})
                </summary>
                <ul>{inactive.map(access)}</ul>
              </details>
            )}
          </Card>
          <Card>
            <details>
              <summary className={heading + ' cursor-pointer'}>Erkannte Messwertquellen</summary>
              {!data.streams?.length && (
                <p className="mt-3 text-muted">Noch keine bestätigte Messreihe.</p>
              )}
              <div className="mt-3 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
                {data.streams?.map((s) => (
                  <div
                    className="border-t border-line py-3"
                    key={JSON.stringify([s.family, s.source, s.kind, s.zone])}
                  >
                    <strong>{metricName(s.family)}</strong>
                    <p>
                      <bdi>{s.source}</bdi>
                    </p>
                    <p className="text-sm text-muted">
                      {kinds[s.kind]} · {s.zone}
                    </p>
                  </div>
                ))}
              </div>
            </details>
          </Card>
          <History data={data} zone={zone} />
        </>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="access-heading"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
        onClose={() => setSecret('')}
        className="m-auto max-h-[90dvh] w-[min(34rem,94vw)] space-y-4 overflow-auto rounded-xl border border-line bg-card p-5 text-ink backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="access-heading" className={heading}>
            {secret ? 'Import-Token' : 'Neuer Importzugang'}
          </h2>
          <Button variant="secondary" disabled={busy} onClick={() => dialog.current?.close()}>
            Schließen
          </Button>
        </div>
        {error && (
          <p role="alert" className={alertStyle}>
            {error}
          </p>
        )}
        {secret ? (
          <label className="block">
            Einmalig sichtbarer Import-Token
            <Input readOnly autoComplete="off" value={secret} onFocus={(e) => e.target.select()} />
          </label>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {plans.map((p, i) => (
                <Button
                  key={p.name}
                  variant="secondary"
                  onClick={() => {
                    setKind(p.kind)
                    setScopes(p.scopes)
                    setVersion(2)
                    setLabel('HOS-0' + (i + 1) + ' ' + p.name)
                  }}
                >
                  {p.name}
                </Button>
              ))}
            </div>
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
                {data?.tokens.some(
                  (t) => t.active && t.kind === 'sample' && t.scopes.includes('steps'),
                ) &&
                  ' Der alte Zugang bleibt aktiv. Nach dem Wechsel separat widerrufen. Bei bereits importierten Einzelwerten zuerst den Datenbestand klären.'}
              </p>
            )}
            <Button
              disabled={busy || !data || !label.trim() || !scopes.length}
              onClick={() => void run(() => issue())}
            >
              Import-Token erstellen
            </Button>
          </>
        )}
      </dialog>
    </div>
  )
}
