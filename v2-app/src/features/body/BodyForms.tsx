import { useRef, useState, type FormEvent } from 'react'
import { Button, ErrorState, Input, Select } from '../../components/ui'
import {
  decimal,
  localInput,
  localInstant,
  metrics,
  parseMetrics,
  type BodySettings,
  type Measurement,
} from './model'
import type { MeasurementInput, SettingsInput } from './service'
import { BodyInfo } from './BodyInfo'

export function MeasurementForm({
  measurement,
  timezone,
  busy,
  onSave,
  onCancel,
}: {
  measurement?: Measurement
  timezone: string
  busy: boolean
  onSave: (input: MeasurementInput) => Promise<void>
  onCancel: () => void
}) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(
      measurement?.body_measurement_values.map((v) => [
        v.metric_code,
        String(v.value).replace('.', ','),
      ]) ?? [],
    ),
  )
  const [kinds, setKinds] = useState<Record<string, string>>(
    Object.fromEntries(
      measurement?.body_measurement_values.map((v) => [v.metric_code, v.value_kind]) ?? [],
    ),
  )
  const [zone, setZone] = useState(measurement?.timezone ?? timezone)
  const [local, setLocal] = useState(
    localInput(measurement?.measured_at ?? new Date().toISOString(), zone),
  )
  const [notes, setNotes] = useState(measurement?.notes ?? '')
  const [error, setError] = useState('')
  const id = useRef(measurement?.measurement_id ?? crypto.randomUUID())
  const request = useRef({ payload: '', id: crypto.randomUUID() })
  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const measured =
        measurement &&
        zone === measurement.timezone &&
        local === localInput(measurement.measured_at, zone)
          ? measurement.measured_at
          : localInstant(local, zone)
      if (
        Date.parse(measured) > Date.now() + 300000 ||
        Date.parse(measured) < Date.parse('1900-01-01')
      )
        throw Error('Bitte einen Messzeitpunkt ab 1900 und nicht in der Zukunft wählen.')
      const input = {
        p_measurement_id: id.current,
        p_expected_revision: measurement?.revision ?? 0,
        p_measured_at: measured,
        p_timezone: zone,
        p_notes: notes.trim(),
        p_values: parseMetrics(values, kinds),
      }
      const payload = JSON.stringify(input)
      if (request.current.payload !== payload)
        request.current = { payload, id: crypto.randomUUID() }
      setError('')
      await onSave({ ...input, p_client_request_id: request.current.id })
    } catch (problem) {
      setError(
        problem instanceof RangeError
          ? 'Diese lokale Uhrzeit ist ungültig oder mehrdeutig. Bitte Zeitzone und Uhrzeit prüfen.'
          : problem instanceof Error
            ? problem.message
            : 'Bitte Eingaben prüfen.',
      )
    }
  }
  function field(metric: (typeof metrics)[number]) {
    return (
      <div key={metric.code} className="grid gap-2 sm:grid-cols-2">
        <label>
          {metric.label} ({metric.unit})
          <Input
            inputMode="decimal"
            required={metric.code === 'weight'}
            value={values[metric.code] ?? ''}
            onChange={(e) => setValues({ ...values, [metric.code]: e.target.value })}
          />
        </label>
        <label>
          Wertart · {metric.label}
          <Select
            value={kinds[metric.code] ?? metric.kind}
            onChange={(e) => setKinds({ ...kinds, [metric.code]: e.target.value })}
          >
            <option value="measured">Gemessen</option>
            <option value="estimated">Geschätzt</option>
          </Select>
        </label>
      </div>
    )
  }
  return (
    <form
      onSubmit={submit}
      className="space-y-4"
      aria-label={measurement ? 'Messung korrigieren' : 'Messung erfassen'}
    >
      <h2 className="text-xl font-semibold">
        {measurement ? 'Messung korrigieren' : 'Messung erfassen'}
      </h2>
      <fieldset disabled={busy} className="space-y-4">
        {field(metrics[0])}
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Messzeitpunkt
            <Input
              type="datetime-local"
              required
              value={local}
              onChange={(e) => setLocal(e.target.value)}
            />
          </label>
          <label>
            Zeitzone der Messung
            <Input required value={zone} onChange={(e) => setZone(e.target.value)} />
          </label>
        </div>
        <details open={undefined}>
          <summary className="min-h-11 cursor-pointer py-3">Weitere Messwerte (optional)</summary>
          <div className="space-y-4">{metrics.slice(1).map(field)}</div>
        </details>
        <label className="block">
          Notiz (optional)
          <textarea
            className="mt-1 w-full rounded-lg border border-line p-3"
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <BodyInfo label="Messwerte">
          Leere Felder bleiben ohne Messwert. Waagenwerte können Schätzungen sein; die Wertart lässt
          sich je Wert festlegen.
        </BodyInfo>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{busy ? 'Wird gespeichert …' : 'Messung speichern'}</Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
      </fieldset>
      {error && <ErrorState>{error}</ErrorState>}
    </form>
  )
}

export function BodySettingsForm({
  settings,
  timezone,
  busy,
  onSave,
  onCancel,
}: {
  settings?: BodySettings
  timezone: string
  busy: boolean
  onSave: (input: SettingsInput) => Promise<void>
  onCancel: () => void
}) {
  const today = localInput(new Date().toISOString(), timezone).slice(0, 10)
  const originalDate = settings
    ? localInput(settings.height_valid_from, timezone).slice(0, 10)
    : today
  const [height, setHeight] = useState(settings?.height_cm?.toString() ?? '')
  const [heightFrom, setHeightFrom] = useState(originalDate)
  const [target, setTarget] = useState(settings?.target_weight_kg?.toString() ?? '')
  const [targetDate, setTargetDate] = useState(settings?.target_date ?? '')
  const [start, setStart] = useState(settings?.start_date ?? today)
  const [baseline, setBaseline] = useState(settings?.baseline_weight_kg?.toString() ?? '')
  const [error, setError] = useState('')
  const request = useRef({ payload: '', id: crypto.randomUUID() })
  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const heightNumber = decimal(height),
        targetNumber = decimal(target),
        baselineNumber = decimal(baseline)
      if (
        heightNumber !== null &&
        (heightNumber <= 0 ||
          heightNumber > 300 ||
          Math.abs(Math.round(heightNumber * 100) - heightNumber * 100) > 1e-8)
      )
        throw Error(
          'Körpergröße: größer als 0 bis 300 cm mit höchstens zwei Nachkommastellen eingeben.',
        )
      if (
        targetNumber !== null &&
        (targetNumber <= 0 ||
          targetNumber > 1000 ||
          baselineNumber === null ||
          baselineNumber <= 0 ||
          baselineNumber > 1000 ||
          !start ||
          (targetDate && targetDate < start))
      )
        throw Error(
          'Bitte Zielgewicht, Ausgangsgewicht, Startdatum und optionalen Zieltermin prüfen.',
        )
      const validFrom =
        settings && heightFrom === originalDate
          ? settings.height_valid_from
          : localInstant(`${heightFrom}T00:00`, timezone)
      if (Date.parse(validFrom) > Date.now())
        throw Error('Die Körpergröße kann nur ab einem vergangenen oder heutigen Datum gelten.')
      const input: SettingsInput = {
        p_expected_revision: settings?.revision ?? 0,
        p_client_request_id: '',
        p_height_cm: heightNumber,
        p_height_valid_from: validFrom,
        p_target_weight_kg: targetNumber,
        p_target_date: targetNumber === null ? null : targetDate || null,
        p_start_date: targetNumber === null ? null : start,
        p_baseline_weight_kg: targetNumber === null ? null : baselineNumber,
      }
      const payload = JSON.stringify(input)
      if (payload !== request.current.payload)
        request.current = { payload, id: crypto.randomUUID() }
      setError('')
      await onSave({ ...input, p_client_request_id: request.current.id })
    } catch (problem) {
      setError(
        problem instanceof RangeError
          ? 'Bitte Datum und Zeitzone prüfen.'
          : problem instanceof Error
            ? problem.message
            : 'Bitte Eingaben prüfen.',
      )
    }
  }
  return (
    <form aria-label="Körpergröße und Gewichtsziel" onSubmit={submit} className="space-y-4">
      <h2 className="text-xl font-semibold">Körpergröße und Gewichtsziel</h2>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <label>
          Körpergröße (cm)
          <Input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
        </label>
        <label>
          Körpergröße gültig ab
          <Input
            required
            type="date"
            value={heightFrom}
            onChange={(e) => setHeightFrom(e.target.value)}
          />
        </label>
        <label>
          Zielgewicht (kg)
          <Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
        <label>
          Zieltermin (optional)
          <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </label>
        <label>
          Startdatum
          <Input
            type="date"
            required={!!target}
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          Ausgangsgewicht (kg)
          <Input
            inputMode="decimal"
            value={baseline}
            onChange={(e) => setBaseline(e.target.value)}
          />
        </label>
        <div className="sm:col-span-2">
          {settings?.target_weight_kg != null && !target.trim() && (
            <p role="status" className="text-sm text-muted">
              Beim Speichern wird das bestehende Ziel entfernt.
            </p>
          )}
          <BodyInfo label="Größe & Ziel">
            Das Ausgangsgewicht wird bewusst eingetragen, nicht aus fehlenden Daten geschätzt. Ein
            leeres Zielgewicht entfernt das aktuelle Ziel. Alte Versionen bleiben nachvollziehbar.
            Eine rückdatierte Körpergröße korrigiert ausdrücklich den daraus berechneten BMI.
          </BodyInfo>
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit">{busy ? 'Wird gespeichert …' : 'Körperdaten speichern'}</Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
      </fieldset>
      {error && <ErrorState>{error}</ErrorState>}
    </form>
  )
}
