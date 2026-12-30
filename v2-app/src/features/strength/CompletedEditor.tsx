import { useEffect, useRef, useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { Button, Input } from '../../components/ui'
import type { Tables } from '../../lib/database.types'
import { useAuth } from '../auth/AuthContext'
import { flushSets } from './outbox'
import { get, removeIfUnchanged } from './storage'

export function CompletedEditor({
  workout,
  close,
  refresh,
}: {
  workout: Tables<'strength_sessions'>
  close: () => void
  refresh: (message: string, success: boolean) => void
}) {
  const { client } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const original = Temporal.Instant.from(workout.started_at)
    .toZonedDateTimeISO(workout.timezone)
    .toPlainDate()
    .toString()
  const [day, changeDay] = useState(original)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  async function submit(
    deleting: boolean,
    seconds = workout.elapsed_seconds,
    kcal = workout.calories_kcal,
  ) {
    if (busy) return
    if (
      deleting &&
      !window.confirm(
        'Training „' +
          workout.title +
          '“ mit allen Sätzen endgültig löschen? Die Routinezuordnung entfällt.' +
          (workout.template_name ? ' Die Vorlage bleibt erhalten.' : ''),
      )
    )
      return
    wait(true)
    fail('')
    try {
      if (!navigator.onLine)
        return fail('Zum Ändern der Historie ist eine Verbindung erforderlich.')
      await flushSets(client, workout.user_id)
      const cache = workout.user_id + '/active-cache'
      const snapshot = await get<string>(cache)
      const { error } = await client.rpc('strength_correct_completed', {
        p_session: workout.id,
        p_revision: workout.revision,
        p_day: deleting ? original : day,
        p_seconds: seconds,
        p_kcal: kcal ?? undefined,
        p_delete: deleting,
      })
      if (snapshot && (!error || error.code === '40001'))
        await removeIfUnchanged(cache, snapshot).catch(() => undefined)
      if (error?.code === '40001')
        return refresh('Training inzwischen geändert oder gelöscht. Bitte neu prüfen.', false)
      if (error?.code === '22023') return fail('Datum oder lokale Startzeit ungültig.')
      if (error) throw error
      refresh(deleting ? 'Training gelöscht.' : 'Training aktualisiert.', true)
    } catch {
      fail('Änderung nicht bestätigt. Verbindung und aktuellen Trainingsstand prüfen.')
    } finally {
      wait(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Training bearbeiten"
      onCancel={(e) => {
        if (busy) e.preventDefault()
        else close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-surface p-6 text-ink backdrop:bg-black/50"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const seconds = Number(data.get('minutes')) * 60 + Number(data.get('seconds'))
          const raw = String(data.get('kcal')).trim().replace(',', '.')
          if (!Number.isInteger(seconds) || seconds < 0 || seconds > 2147483647)
            return fail('Ungültige Trainingsdauer.')
          if (raw && !/^\d{1,6}(\.\d{1,2})?$/.test(raw))
            return fail('Kalorien mit höchstens zwei Nachkommastellen eingeben.')
          void submit(false, seconds, raw ? Number(raw) : null)
        }}
      >
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <h2 className="break-words text-xl">{workout.title}</h2>
          <label>
            Trainingsdatum
            <Input
              type="date"
              required
              value={day}
              onChange={(e) => changeDay(e.target.value)}
              max={Temporal.Now.plainDateISO(workout.timezone).toString()}
            />
          </label>
          {day !== original && <p role="status">Die bisherige Routinezuordnung entfällt.</p>}
          <div className="grid grid-cols-2 gap-3">
            <label>
              Minuten
              <Input
                name="minutes"
                required
                type="number"
                inputMode="numeric"
                min={0}
                defaultValue={Math.floor(workout.elapsed_seconds / 60)}
              />
            </label>
            <label>
              Sekunden
              <Input
                name="seconds"
                required
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                defaultValue={workout.elapsed_seconds % 60}
              />
            </label>
          </div>
          <label>
            Verbrauch (kcal, optional)
            <Input
              name="kcal"
              inputMode="decimal"
              defaultValue={
                workout.calories_kcal?.toLocaleString('de-DE', { useGrouping: false }) ?? ''
              }
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button>Speichern</Button>
            <Button type="button" variant="secondary" onClick={close}>
              Abbrechen
            </Button>
          </div>
          <button
            type="button"
            className="min-h-11 text-left text-[var(--error)]"
            onClick={() => void submit(true)}
          >
            Training löschen
          </button>
        </fieldset>
      </form>
    </dialog>
  )
}
