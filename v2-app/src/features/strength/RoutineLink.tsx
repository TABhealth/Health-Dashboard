import { useEffect, useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import type { Tables } from '../../lib/database.types'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../../components/ui'
export function RoutineLink({
  workout,
  onLinked,
}: {
  workout: Tables<'strength_sessions'>
  onLinked: () => void
}) {
  const { client } = useAuth()
  const [options, setOptions] = useState<{ id: string; title: string }[]>([])
  const [linked, setLinked] = useState(false),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      const date = Temporal.Instant.from(workout.started_at)
        .toZonedDateTimeISO(workout.timezone)
        .toPlainDate()
        .toString()
      const link = await client
        .from('strength_routine_links')
        .select('instance_id')
        .eq('session_id', workout.id)
        .maybeSingle()
      const instances = await client
        .from('routine_instances')
        .select('id,routine_versions(title)')
        .eq('user_id', workout.user_id)
        .eq('local_date', date)
      if (link.error || instances.error) throw Error()
      if (active) {
        setLinked(!!link.data)
        setOptions(instances.data.map((i) => ({ id: i.id, title: i.routine_versions.title })))
      }
    }
    void load().catch(() => {
      if (active) fail('Routineplan konnte nicht geladen werden.')
    })
    return () => {
      active = false
    }
  }, [client, workout])
  return (
    <details>
      <summary>Geplantes Training zuordnen</summary>
      {error && <p role="alert">{error}</p>}
      {linked ? (
        <p>Routine zugeordnet</p>
      ) : options.length ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const instance_id = String(new FormData(e.currentTarget).get('instance'))
            wait(true)
            const result = await client
              .from('strength_routine_links')
              .insert({ instance_id, session_id: workout.id })
            wait(false)
            if (result.error) fail('Zuordnung fehlgeschlagen. Prüfe den aktuellen Routineplan.')
            else {
              fail('')
              setLinked(true)
              onLinked()
            }
          }}
        >
          <select name="instance" required aria-label="Geplante Einheit" defaultValue="">
            <option disabled value="">
              Routine wählen
            </option>
            {options.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
          <Button disabled={busy}>Zuordnen und abhaken</Button>
        </form>
      ) : (
        <p>Keine materialisierte Routine an diesem Tag.</p>
      )}
    </details>
  )
}
