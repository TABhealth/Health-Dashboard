import { Corrections } from '../features/adjustments/Corrections'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useProfileTimezone } from '../features/auth/useProfileTimezone'
import { BodyError, createBodyService } from '../features/body/service'
import {
  formatNumber,
  measuredDate,
  metrics,
  type BodySnapshot,
  type Measurement,
} from '../features/body/model'
import { BodySettingsForm, MeasurementForm } from '../features/body/BodyForms'
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui'
import { BodyAnalytics } from '../features/body/analytics/BodyAnalytics'
import { BodyInfo } from '../features/body/BodyInfo'
import { TapeSection } from '../features/body/TapeSection'
import { PhotosSection } from '../features/body/PhotosSection'

export function BodyPage() {
  const { session } = useAuth()
  const timezone = useProfileTimezone()
  const [search] = useSearchParams()
  const owner = session?.user.id
  if (!owner) return null
  const selected = search.get('erfassen') === '1' ? '' : search.get('ansicht')
  const view = selected === 'masse' || selected === 'fotos' ? selected : ''
  return (
    <div key={owner} className="min-w-0 space-y-5">
      <PageHeader title="Körperentwicklung" />
      <nav aria-label="Körpermodul" className="flex flex-wrap gap-x-4 border-b border-line">
        {(
          [
            ['', 'Gewicht & Analyse'],
            ['masse', 'Körpermaße'],
            ['fotos', 'Fortschrittsfotos'],
          ] as const
        ).map(([id, label]) => (
          <Link
            key={id}
            to={id ? `?ansicht=${id}` : '?'}
            aria-current={view === id ? 'page' : undefined}
            className="inline-flex min-h-11 items-center border-b-2 border-transparent aria-[current=page]:border-primary aria-[current=page]:font-semibold"
          >
            {label}
          </Link>
        ))}
      </nav>
      {view === 'masse' ? (
        <TapeSection owner={owner} timezone={timezone} />
      ) : view === 'fotos' ? (
        <PhotosSection owner={owner} timezone={timezone} />
      ) : (
        <BodyContent timezone={timezone} />
      )}
    </div>
  )
}
function BodyContent({ timezone }: { timezone?: string }) {
  const { client, session } = useAuth()
  const userId = session?.user.id
  const service = useMemo(() => createBodyService(client, userId), [client, userId])
  const [search, setSearch] = useSearchParams()
  const [snapshot, setSnapshot] = useState<BodySnapshot>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [editor, setEditor] = useState<'new' | 'settings' | Measurement | null>(
    search.get('erfassen') === '1' ? 'new' : null,
  )
  const [visible, setVisible] = useState(20)
  const quickEntry = search.get('erfassen') === '1'
  useEffect(() => {
    if (!quickEntry) return
    const timer = window.setTimeout(() => {
      setEditor('new')
      setMessage('')
      setError('')
    }, 0)
    return () => window.clearTimeout(timer)
  }, [quickEntry])
  const active = useRef(false),
    generation = useRef(0),
    locked = useRef(false)
  const load = useCallback(async () => {
    const token = ++generation.current
    try {
      const data = await service.load()
      if (active.current && token === generation.current) {
        setSnapshot(data)
        setError('')
      }
    } catch {
      if (active.current && token === generation.current) {
        setSnapshot(undefined)
        setError('Körperdaten konnten nicht geladen werden. Bitte Anmeldung und Verbindung prüfen.')
      }
    }
  }, [service])
  useEffect(() => {
    const counter = generation
    active.current = true
    const timer = window.setTimeout(() => void load(), 0)
    return () => {
      window.clearTimeout(timer)
      active.current = false
      counter.current++
    }
  }, [load])
  const close = () => {
    setEditor(null)
    setSearch({}, { replace: true })
  }
  async function write(action: () => Promise<unknown>) {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await action()
      window.dispatchEvent(new Event('health-os-body-changed'))
      if (!active.current) return
      close()
      setMessage('Gespeichert.')
      await load()
    } catch (problem) {
      if (!active.current) return
      const text =
        problem instanceof BodyError
          ? problem.message
          : 'Speichern fehlgeschlagen. Bitte Verbindung prüfen. Es wurde kein Erfolg bestätigt.'
      setError(text)
      if (problem instanceof BodyError && problem.code === '40001') {
        close()
        setSnapshot(undefined)
        await load()
        if (active.current) setError(text)
      }
    } finally {
      if (active.current) {
        setBusy(false)
        locked.current = false
      }
    }
  }
  const current = snapshot?.current ?? []
  const weight = (m: Measurement | undefined) =>
    m?.body_measurement_values.find((v) => v.metric_code === 'weight')?.value
  const settings = snapshot?.settings[0]
  return (
    <div className="min-w-0 space-y-5 break-words">
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={!snapshot || busy || !timezone}
          onClick={() => {
            setEditor('new')
            setMessage('')
            setError('')
          }}
        >
          Messung erfassen
        </Button>
        <Button
          variant="secondary"
          disabled={!snapshot || busy || !timezone}
          onClick={() => {
            setEditor('settings')
            setMessage('')
            setError('')
          }}
        >
          Körpergröße & Ziel
        </Button>
      </div>
      {error && <ErrorState>{error}</ErrorState>}
      {message && <p role="status">{message}</p>}
      {!snapshot && !error && <LoadingState>Körperdaten werden geladen …</LoadingState>}
      {!snapshot && error && (
        <Button variant="secondary" onClick={() => void load()}>
          Erneut laden
        </Button>
      )}
      {snapshot && (
        <>
          {editor && timezone && (
            <Card>
              {editor === 'settings' ? (
                <BodySettingsForm
                  key={settings?.id ?? 'settings'}
                  settings={settings}
                  timezone={timezone}
                  busy={busy}
                  onSave={(input) => write(() => service.saveSettings(input))}
                  onCancel={close}
                />
              ) : (
                <MeasurementForm
                  key={typeof editor === 'object' ? editor.id : 'new'}
                  measurement={typeof editor === 'object' ? editor : undefined}
                  timezone={timezone}
                  busy={busy}
                  onSave={(input) => write(() => service.saveMeasurement(input))}
                  onCancel={close}
                />
              )}
            </Card>
          )}
          {timezone ? (
            <BodyAnalytics snapshot={snapshot} timezone={timezone} />
          ) : (
            <LoadingState>
              Für die Analyse wird die gespeicherte Zeitzone benötigt. Falls dieser Hinweis bestehen
              bleibt, bitte die Seite neu laden.
            </LoadingState>
          )}
          <details className="border-t border-line py-2">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">
              Weitere Messwerte
            </summary>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              {metrics.slice(1).map((metric) => {
                const m = current.find((x) =>
                    x.body_measurement_values.some((v) => v.metric_code === metric.code),
                  ),
                  value = m?.body_measurement_values.find((v) => v.metric_code === metric.code)
                return (
                  <div key={metric.code}>
                    <dt className="text-sm text-muted">{metric.label}</dt>
                    <dd>
                      {value ? `${formatNumber(value.value)} ${metric.unit}` : 'Noch nicht erfasst'}
                      {m && value && (
                        <span className="block text-xs text-muted">
                          {measuredDate(m)} ·{' '}
                          {value.value_kind === 'estimated' ? 'Geschätzt' : 'Gemessen'}
                        </span>
                      )}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </details>
          <details
            open={current.length === 0 ? true : undefined}
            className="border-t border-line py-2"
          >
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">
              Messwerthistorie
            </summary>
            {!current.length && (
              <EmptyState>
                Noch keine Messungen vorhanden. Erfasse dein erstes Körpergewicht.
              </EmptyState>
            )}
            <ul className="mt-3 divide-y divide-line">
              {current.slice(0, visible).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-semibold">{formatNumber(weight(m)!)} kg</p>
                    <p className="text-sm text-muted">
                      {measuredDate(m)} · {m.timezone} ·{' '}
                      {m.source === 'manual' ? 'Manuell' : m.source}
                    </p>
                    <p className="text-xs text-muted">
                      Version {m.revision} ·{' '}
                      {m.body_measurement_values.find((v) => v.metric_code === 'weight')
                        ?.value_kind === 'estimated'
                        ? 'Geschätzt'
                        : 'Gemessen'}
                    </p>
                    {m.notes && <p className="max-w-prose break-words text-sm">{m.notes}</p>}
                    <details className="mt-2 text-sm">
                      <summary className="min-h-11 cursor-pointer py-3">
                        Messwerte dieser Messung
                      </summary>
                      <ul className="space-y-1">
                        {m.body_measurement_values.map((v) => (
                          <li key={v.metric_code}>
                            {metrics.find((metric) => metric.code === v.metric_code)?.label}:{' '}
                            {formatNumber(v.value)}{' '}
                            {v.unit === 'kcal/day'
                              ? 'kcal/Tag'
                              : v.unit === 'index'
                                ? 'Index'
                                : v.unit}{' '}
                            · {v.value_kind === 'estimated' ? 'Geschätzt' : 'Gemessen'}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                  {m.source !== 'manual' && (
                    <Corrections
                      points={snapshot.adjustments?.filter((p) => p.section === m.id) ?? []}
                      reload={() => void load()}
                    />
                  )}
                  {m.source === 'manual' && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          setEditor(m)
                          setMessage('')
                          setError('')
                        }}
                      >
                        Korrigieren
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              'Diese Messung aus der aktiven Historie löschen? Frühere Versionen bleiben zur Nachvollziehbarkeit erhalten.',
                            )
                          )
                            void write(() =>
                              service.saveMeasurement({
                                p_measurement_id: m.measurement_id,
                                p_expected_revision: m.revision,
                                p_client_request_id: crypto.randomUUID(),
                                p_measured_at: m.measured_at,
                                p_timezone: m.timezone,
                                p_notes: '',
                                p_values: [],
                                p_delete: true,
                              }),
                            )
                        }}
                      >
                        Löschen
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {current.length > visible && (
              <Button variant="secondary" onClick={() => setVisible(visible + 20)}>
                Weitere Messungen anzeigen
              </Button>
            )}
          </details>
          <details className="border-t border-line py-2">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">
              Änderungshistorie und Körperkonfiguration
            </summary>
            <p className="my-2 text-sm text-muted">
              Korrekturen und Löschungen sind neue Versionen. Löschen blendet die Messung aus; es
              ist keine vollständige Datenlöschung.
            </p>
            {snapshot.versions.length === 0 && snapshot.settings.length === 0 && (
              <EmptyState>Noch keine Änderungen vorhanden.</EmptyState>
            )}
            <ul className="space-y-3">
              {snapshot.settings.map((s) => (
                <li key={s.id} className="text-sm">
                  Konfiguration {s.revision} ·{' '}
                  {new Date(s.created_at).toLocaleString('de-DE', { timeZone: timezone ?? 'UTC' })}:
                  Größe{' '}
                  {s.height_cm === null ? 'nicht verfügbar' : `${formatNumber(s.height_cm)} cm`}{' '}
                  (gültig ab{' '}
                  {new Date(s.height_valid_from).toLocaleDateString('de-DE', {
                    timeZone: timezone ?? 'UTC',
                  })}
                  ); Ziel{' '}
                  {s.target_weight_kg === null
                    ? 'entfernt / nicht gesetzt'
                    : `${formatNumber(s.target_weight_kg)} kg`}
                  ; Start {s.start_date ?? '—'}, Ausgangsgewicht{' '}
                  {s.baseline_weight_kg === null ? '—' : `${formatNumber(s.baseline_weight_kg)} kg`}
                  , Zieltermin {s.target_date ?? '—'}.
                </li>
              ))}
            </ul>
            <ul className="mt-4 space-y-3">
              {snapshot.versions
                .filter((m) => m.revision > 1 || !current.some((c) => c.id === m.id))
                .map((m) => (
                  <li key={m.id} className="text-sm">
                    {measuredDate(m)} · Version {m.revision} ·{' '}
                    {m.is_deleted ? 'Gelöscht' : `${formatNumber(weight(m)!)} kg`} · Erfasst{' '}
                    {new Date(m.created_at).toLocaleString('de-DE', { timeZone: m.timezone })}
                    {!m.is_deleted && (
                      <span className="block">
                        {m.body_measurement_values
                          .map(
                            (v) =>
                              `${metrics.find((d) => d.code === v.metric_code)?.label}: ${formatNumber(v.value)} ${v.unit} (${v.value_kind === 'estimated' ? 'geschätzt' : 'gemessen'})`,
                          )
                          .join(' · ')}
                        {m.notes && ` · ${m.notes}`}
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          </details>
          <BodyInfo label="Zur Einordnung">
            Deine Messungen und Ziele. Manuelle Erfassung, ohne medizinische Bewertung. Geschätzte
            Waagenwerte sind keine Diagnose. Löschungen blenden Messungen aus der aktiven Ansicht
            aus; die Änderungshistorie bleibt erhalten.
          </BodyInfo>
        </>
      )}
    </div>
  )
}
