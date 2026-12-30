import { useEffect, useRef, useState } from 'react'
import { catalog, muscles, equipment } from './catalog'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../../components/ui'
import type { Tables } from '../../lib/database.types'
export function ExerciseLibrary({ onChange }: { onChange: () => void }) {
  const { client, session } = useAuth()
  return (
    session && (
      <Library onChange={onChange} key={session.user.id} owner={session.user.id} client={client} />
    )
  )
}
function Library({
  onChange,
  owner,
  client,
}: {
  onChange: () => void
  owner: string
  client: ReturnType<typeof useAuth>['client']
}) {
  const [custom, setCustom] = useState<Tables<'strength_exercises'>[]>([])
  const [query, search] = useState(''),
    [muscle, filter] = useState('')
  const [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const [edit, setEdit] = useState<(typeof catalog)[number] | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let active = true
    void client
      .from('strength_exercises')
      .select('*')
      .eq('user_id', owner)
      .then((r) => {
        if (active) {
          if (r.error) fail('Übungen konnten nicht geladen werden.')
          else setCustom(r.data)
        }
      })
    return () => {
      active = false
    }
  }, [client, owner])
  const merged = [
    ...catalog.filter((c) => !custom.some((x) => x.name === c.name)),
    ...custom.map((c) => ({
      ...c,
      primary_muscle: c.primary_muscle ?? '',
      secondary_muscle: c.secondary_muscle ?? '',
      device: c.device,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const results = merged.filter(
    (c) =>
      c.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
      (!muscle || c.primary_muscle === muscle || c.secondary_muscle === muscle),
  )
  function open(value: typeof edit) {
    setEdit(value)
    dialog.current?.showModal()
  }
  return (
    <section className="lift-stack">
      <div className="flex items-center justify-between">
        <h2>Übungsbibliothek</h2>
        <Button onClick={() => open(null)}>+ Eigene Übung</Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="lift-filters">
        <input
          className="min-w-0 flex-1 rounded-xl border border-line bg-transparent p-3"
          aria-label="Übung suchen"
          placeholder="Übung suchen"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Muskelgruppe"
          className="rounded-xl border border-line bg-transparent p-3"
          value={muscle}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Alle Muskelgruppen</option>
          {muscles.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div data-panel="" className="lift-library">
        {results.map((c) => (
          <button key={c.name} className="lift-row text-left" onClick={() => open(c)}>
            <strong className="block">{c.name}</strong>
            <span className="text-sm text-muted">
              {c.primary_muscle} · {c.device}
            </span>
          </button>
        ))}
      </div>
      {!results.length && <p>Keine passende Übung gefunden.</p>}
      <dialog
        ref={dialog}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-surface p-6 text-ink backdrop:bg-black/50  "
      >
        <form
          key={edit?.name ?? 'new'}
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            wait(true)
            const f = new FormData(e.currentTarget)
            const name = String(f.get('name')).trim()
            const fields = {
              device: String(f.get('device')),
              modality: String(f.get('modality')),
              primary_muscle: String(f.get('primary')),
              secondary_muscle: String(f.get('secondary')),
            }
            const old = custom.find((c) => c.name === name)
            const r = await (
              old
                ? client
                    .from('strength_exercises')
                    .update(fields)
                    .eq('user_id', owner)
                    .eq('name', name)
                : client.from('strength_exercises').insert({ name, ...fields })
            )
              .select()
              .single()
            wait(false)
            if (r.error) {
              fail('Übung konnte nicht gespeichert werden.')
              return
            }
            onChange()
            setCustom((xs) => [...xs.filter((x) => x.name !== name), r.data])
            dialog.current?.close()
          }}
        >
          <h2>{edit ? 'Übung bearbeiten' : 'Eigene Übung'}</h2>
          <label>
            Name
            <input
              name="name"
              required
              maxLength={150}
              readOnly={!!edit}
              defaultValue={edit?.name}
              className="block w-full rounded-lg border bg-transparent p-3"
            />
          </label>
          {[
            ['primary', 'Primärer Muskel', muscles, edit?.primary_muscle],
            ['secondary', 'Sekundärer Muskel', ['', ...muscles], edit?.secondary_muscle],
            ['device', 'Gerät', equipment, edit?.device],
          ].map(([key, title, values, value]) => (
            <label key={String(key)}>
              {title}
              <select
                name={String(key)}
                defaultValue={String(value ?? '')}
                className="block w-full rounded-lg border bg-transparent p-3"
              >
                {(values as string[]).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Erfassung
            <select
              name="modality"
              defaultValue={edit?.modality ?? 'external'}
              className="block w-full rounded-lg border bg-transparent p-3"
            >
              <option value="external">Gewicht und Wiederholungen</option>
              <option value="body">Körpergewicht</option>
              <option value="assisted">Unterstütztes Körpergewicht</option>
              <option value="timed">Haltedauer</option>
            </select>
          </label>
          <div className="flex gap-3">
            <Button disabled={busy}>Speichern</Button>
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              Abbrechen
            </Button>
          </div>
        </form>
      </dialog>
    </section>
  )
}
