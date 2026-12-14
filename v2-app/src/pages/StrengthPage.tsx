import { ExerciseLibrary } from '../features/strength/ExerciseLibrary'
import { useSearchParams } from 'react-router-dom'
import { SetLine } from '../features/strength/SetLine'
import { put, get, removeIfUnchanged } from '../features/strength/storage'
import { RoutineLink } from '../features/strength/RoutineLink'
import { CompletedEditor } from '../features/strength/CompletedEditor'
import { StrengthStats } from '../features/strength/StrengthStats'
import { enqueue, enqueueChange, StrengthConflict, flushSets } from '../features/strength/outbox'
import { useEffect, useState } from 'react'
import { useAuth } from '../features/auth/AuthContext'
import type { Tables } from '../lib/database.types'
import { Button, PageHeader } from '../components/ui'

export function StrengthPage() {
  const { session } = useAuth()
  return session && <Diary key={session.user.id} owner={session.user.id} />
}
function Diary({ owner }: { owner: string }) {
  const { client } = useAuth()
  const [params, setParams] = useSearchParams()
  const view = params.get('ansicht') ?? 'start'
  const [picker, showPicker] = useState(false)
  const [query, search] = useState('')
  const [previous, setPrevious] = useState<Tables<'strength_sets'>[]>([])

  const [sessions, setSessions] = useState<Tables<'strength_sessions'>[]>([])
  const [templates, setTemplates] = useState<Tables<'strength_templates'>[]>([])
  const [sets, setSets] = useState<Tables<'strength_sets'>[]>([])
  const [selection, select] = useState('')
  const [editing, edit] = useState<Tables<'strength_sessions'> | null>(null)
  const [library, setLibrary] = useState<Tables<'strength_exercises'>[]>([])
  const [conflict, setConflict] = useState<StrengthConflict | null>(null)
  const [message, setMessage] = useState('')
  const [refresh, reload] = useState(0)
  const [error, fail] = useState('')
  const [ready, loaded] = useState(false)
  const [busy, saving] = useState(false)
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    let active = true
    async function load() {
      const cache = owner + '/active-cache'
      const fallback = async () => {
        const raw = await get<string>(cache)
        if (!active) return
        if (raw) {
          const stored = JSON.parse(raw)
          setSessions(stored.sessions)
          setSets(stored.sets)
          select(stored.id)
          loaded(true)
        }
      }
      if (!navigator.onLine) {
        await fallback()
        if (active) fail('Offline. Änderungen werden bei Verbindung übertragen.')
        return
      }
      try {
        await flushSets(client, owner)
        if (active) setConflict(null)
      } catch (issue) {
        if (active && issue instanceof StrengthConflict) setConflict(issue)
        if (active) setMessage('Ausstehende Sätze werden bei Verbindung übertragen.')
      }
      if (!active) return
      const s = await client
        .from('strength_sessions')
        .select('*')
        .eq('user_id', owner)
        .order('started_at', { ascending: false })
      if (!active) return
      if (s.error) {
        await fallback()
        fail('Offline oder Ladefehler. Angezeigte Werte können veraltet sein.')
        return
      }
      const id = selection || s.data[0]?.id
      const rows = id
        ? await client
            .from('strength_sets')
            .select('*')
            .eq('user_id', owner)
            .eq('session_id', id)
            .order('position')
            .order('id')
        : { data: [], error: null }
      if (!active) return
      if (rows.error) {
        fail('Sätze konnten nicht geladen werden.')
        return
      }
      const lib = await client
        .from('strength_exercises')
        .select('*')
        .eq('user_id', owner)
        .order('name')
      if (!active) return
      setLibrary(lib.data ?? [])
      await put(cache, JSON.stringify({ sessions: s.data, sets: rows.data, id: id ?? '' }))
      fail('')
      if (!active) return
      const selected = s.data.find((item) => item.id === id)
      const plans = await client
        .from('strength_templates')
        .select('*')
        .eq('user_id', owner)
        .order('created_at', { ascending: false })
      if (!active) return
      setTemplates(plans.data ?? [])
      if (plans.error) fail('Vorlagen konnten nicht geladen werden.')
      if (selected) {
        const old = await client
          .from('strength_sets')
          .select('*,strength_sessions!inner(started_at,state)')
          .eq('user_id', owner)
          .eq('done', true)
          .eq('strength_sessions.state', 'completed')
          .lt('strength_sessions.started_at', selected.started_at)
          .order('strength_sessions(started_at)', { ascending: false })
          .order('position')
        if (!active) return
        setPrevious(old.data ?? [])
      } else setPrevious([])
      setSessions(s.data)
      setSets(rows.data)
      loaded(true)
    }
    void load()
    return () => {
      active = false
    }
  }, [client, owner, selection, refresh])
  const current = sessions.find((s) => s.id === (selection || sessions[0]?.id))
  useEffect(() => {
    const retry = () => reload((n) => n + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [])
  async function save(action: () => PromiseLike<{ error: unknown }>) {
    saving(true)
    fail('')
    try {
      const r = await action()
      if (r.error) throw Error()
      loaded(false)
      reload((n) => n + 1)
    } catch (issue) {
      if (issue instanceof StrengthConflict) {
        setConflict(issue)
        reload((n) => n + 1)
      }
      fail('Speichern fehlgeschlagen. Bitte Verbindung und aktuellen Stand prüfen.')
    } finally {
      saving(false)
    }
  }
  const duration = current
    ? current.elapsed_seconds +
      (current.running_since
        ? Math.max(0, Math.floor((now - Date.parse(current.running_since)) / 1000))
        : 0)
    : 0
  function reorder(index: number, delta: number, group: boolean) {
    if (!current) return
    const ordered = sets.map((s) => s.id)
    let result: string[]
    if (group) {
      const names = [...new Set(sets.map((s) => s.exercise))]
      const at = names.indexOf(sets[index].exercise),
        target = at + delta
      if (target < 0 || target >= names.length) return
      ;[names[at], names[target]] = [names[target], names[at]]
      result = names.flatMap((name) => sets.filter((s) => s.exercise === name).map((s) => s.id))
    } else {
      const target = index + delta
      if (target < 0 || target >= sets.length) return
      result = [...ordered]
      ;[result[index], result[target]] = [result[target], result[index]]
    }
    void save(() =>
      client.rpc('strength_reorder', { p_session: current.id, p_before: ordered, p_after: result }),
    )
  }
  function transition(state: string) {
    if (current)
      void save(() =>
        client
          .from('strength_sessions')
          .update({
            state,
            elapsed_seconds: duration,
            running_since: state === 'active' ? new Date().toISOString() : null,
            revision: current.revision + 1,
          })
          .eq('id', current.id)
          .eq('user_id', owner)
          .eq('revision', current.revision)
          .select('id')
          .single(),
      )
  }
  function addRow(name: string, previousRow?: Tables<'strength_sets'>) {
    if (!current) return
    void save(async () => {
      await enqueue(owner, {
        session_id: current.id,
        request_id: crypto.randomUUID(),
        exercise: name,
        position: Math.max(-1, ...sets.map((s) => s.position)) + 1,
        kg: previousRow?.kg ?? null,
        reps: previousRow?.reps ?? null,
        seconds: previousRow?.seconds ?? null,
        side: previousRow?.side ?? null,
      })
      await flushSets(client, owner)
      return { error: null }
    })
  }
  return (
    <main className="min-w-0 space-y-5">
      <PageHeader title="Krafttraining" />
      {editing && (
        <CompletedEditor
          workout={editing}
          close={() => edit(null)}
          refresh={(notice) => {
            edit(null)
            select('')
            setSessions([])
            setSets([])
            setPrevious([])
            loaded(false)
            setMessage(notice)
            setParams({ ansicht: 'history' })
            reload((n) => n + 1)
          }}
        />
      )}
      {view !== 'active' && (
        <nav aria-label="Krafttraining" className="flex flex-wrap gap-x-4 border-b border-line">
          {Object.entries({
            start: 'Start',
            templates: 'Vorlagen',
            library: 'Übungen',
            history: 'Historie',
            stats: 'Statistiken',
          }).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setParams({ ansicht: v })}
              aria-current={view === v ? 'page' : undefined}
              className="inline-flex min-h-11 items-center border-b-2 border-transparent aria-[current=page]:border-primary aria-[current=page]:font-semibold"
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {view === 'start' && sessions.some((s) => s.state !== 'completed') && (
        <Button
          onClick={() => {
            select(sessions.find((s) => s.state !== 'completed')!.id)
            setParams({ ansicht: 'active' })
          }}
        >
          Training fortsetzen
        </Button>
      )}
      {(view === 'start' || view === 'history') && (
        <div className="grid gap-3">
          {sessions
            .filter((s) => s.state === 'completed')
            .slice(0, view === 'start' ? 3 : undefined)
            .map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-current/10 p-3"
              >
                <button
                  className="min-w-0 flex-1 break-words text-left"
                  onClick={() => {
                    select(s.id)
                    setParams({ ansicht: 'active' })
                  }}
                >
                  <strong className="block">{s.title}</strong>
                  <span className="text-sm opacity-60">
                    {new Date(s.started_at).toLocaleDateString('de-DE', { timeZone: s.timezone })} ·{' '}
                    {Math.floor(s.elapsed_seconds / 60)} min{' '}
                    {s.elapsed_seconds % 60 ? (s.elapsed_seconds % 60) + ' s' : ''}
                    {s.calories_kcal != null &&
                      ' · ' + s.calories_kcal.toLocaleString('de-DE') + ' kcal'}
                  </span>
                </button>
                {view === 'history' && (
                  <Button
                    variant="secondary"
                    disabled={!ready || busy || !!conflict}
                    aria-label={s.title + ' bearbeiten'}
                    onClick={() => edit(s)}
                  >
                    Bearbeiten
                  </Button>
                )}
              </div>
            ))}
        </div>
      )}

      {view === 'active' && current && (
        <Button
          onClick={() =>
            void save(() =>
              client
                .from('strength_sessions')
                .update({
                  template_name: current.template_name ? null : current.title,
                  revision: current.revision + 1,
                })
                .eq('id', current.id)
                .eq('revision', current.revision)
                .select('id')
                .single(),
            )
          }
        >
          {current.template_name ? 'Vorlage entfernen' : 'Als Vorlage speichern'}
        </Button>
      )}
      {message && <p role="status">{message}</p>}
      {conflict && (
        <div role="alert">
          {conflict.message}{' '}
          <Button
            onClick={async () => {
              await removeIfUnchanged(conflict.key, conflict.pending)
              setConflict(null)
              setMessage('Aktueller Serverstand wird geladen.')
              reload((n) => n + 1)
            }}
          >
            Lokale Änderung verwerfen
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!ready && <p>Training wird geladen …</p>}
      <fieldset disabled={!ready || busy} className="space-y-4">
        {(view === 'start' || view === 'templates') &&
          !sessions.some((s) => s.state !== 'completed') && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const title = String(new FormData(e.currentTarget).get('title')).trim()
                select('')
                setParams({ ansicht: 'active' })
                void save(() =>
                  client
                    .from('strength_sessions')
                    .insert({ title, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
                )
              }}
            >
              <label>
                Training <input name="title" required maxLength={150} />
              </label>
              <Button>Starten</Button>
            </form>
          )}
        {(view === 'start' || view === 'templates') &&
          !sessions.some((s) => s.state !== 'completed') &&
          templates.map((s) => (
            <div key={s.id} className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  void save(async () => {
                    const result = await client.rpc('strength_start_template', {
                      p_source: s.source_id,
                      p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    })
                    if (result.data) {
                      select(result.data)
                      setParams({ ansicht: 'active' })
                    }
                    return result
                  })
                }}
              >
                {s.name} starten
              </Button>
              {view === 'templates' && !sessions.some((w) => w.id === s.source_id) && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (window.confirm('Vorlage „' + s.name + '“ endgültig entfernen?'))
                      void save(() => client.rpc('strength_remove_template', { p_id: s.id }))
                  }}
                >
                  Vorlage entfernen
                </Button>
              )}
            </div>
          ))}
        {view === 'library' && <ExerciseLibrary />}
        {current && view === 'active' && (
          <>
            <div className="sticky top-0 z-10 rounded-2xl border border-current/10 bg-[var(--color-surface,#fff)] p-4 shadow-sm dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl">{current.title}</h2>
                {current.state === 'completed' ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setParams({ ansicht: 'history' })}>
                      Historie
                    </Button>
                    <Button disabled={!!conflict} onClick={() => edit(current)}>
                      Bearbeiten
                    </Button>
                  </div>
                ) : (
                  <Button
                    onClick={() => {
                      transition('completed')
                      setParams({ ansicht: 'history' })
                    }}
                  >
                    Beenden
                  </Button>
                )}
              </div>
              <div className="mt-2 flex gap-6 text-sm tabular-nums">
                <span>
                  {Math.floor(duration / 60)}:{String(duration % 60).padStart(2, '0')}
                </span>
                <span>
                  {sets.filter((s) => s.done).length}/{sets.length} Sätze
                </span>
                <span>
                  {sets
                    .filter((s) => s.done && s.kg !== null && s.reps !== null)
                    .reduce((sum, s) => sum + s.kg! * s.reps!, 0)
                    .toLocaleString('de-DE')}{' '}
                  kg
                </span>
              </div>
            </div>

            {current.state === 'completed' && (
              <RoutineLink
                key={current.id}
                workout={current}
                onLinked={() => reload((n) => n + 1)}
              />
            )}
            {[...new Set(sets.map((s) => s.exercise))].map((name) => {
              const group = sets.filter((s) => s.exercise === name)
              const exercise = library.find((e) => e.name === name)
              const timed = exercise?.modality === 'timed'
              return (
                <section key={name} className="space-y-2 border-b border-current/10 pb-5 pt-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-[var(--color-accent)]">{name}</h2>
                      <p className="text-sm opacity-60">{exercise?.primary_muscle}</p>
                    </div>
                    <details className="relative">
                      <summary
                        aria-label={'Aktionen für ' + name}
                        className="cursor-pointer rounded-lg px-4 py-2"
                      >
                        •••
                      </summary>
                      <div className="absolute right-0 z-20 grid min-w-44 gap-2 rounded-xl border border-current/20 bg-white p-3 shadow-xl dark:bg-slate-900">
                        <Button onClick={() => reorder(sets.indexOf(group[0]), -1, true)}>
                          Übung hoch
                        </Button>
                        <Button onClick={() => reorder(sets.indexOf(group[0]), 1, true)}>
                          Übung runter
                        </Button>
                        <Button
                          onClick={() =>
                            void save(async () => {
                              for (const row of group) await enqueueChange(owner, row, null)
                              await flushSets(client, owner)
                              return { error: null }
                            })
                          }
                        >
                          Übung entfernen
                        </Button>
                      </div>
                    </details>
                  </div>
                  <div className="grid grid-cols-[2rem_1fr_1fr_1fr_2.75rem] gap-2 px-2 text-center text-xs opacity-60">
                    <span>Satz</span>
                    <span>Vorher</span>
                    <span>{timed ? '' : 'kg'}</span>
                    <span>{timed ? 'Sek.' : 'Wdh.'}</span>
                    <span>✓</span>
                  </div>
                  {group.map((row, index) => (
                    <div key={row.id}>
                      <SetLine
                        key={
                          row.id +
                          ':' +
                          row.kg +
                          ':' +
                          row.reps +
                          ':' +
                          row.seconds +
                          ':' +
                          row.done
                        }
                        row={row}
                        index={index}
                        timed={timed}
                        previous={
                          previous.filter((x) => x.exercise === name && x.side === row.side)[index]
                        }
                        commit={async (patch) => {
                          await save(async () => {
                            await enqueueChange(owner, row, patch)
                            await flushSets(client, owner)
                            return { error: null }
                          })
                        }}
                      />
                      <details className="text-xs opacity-60">
                        <summary
                          className="cursor-pointer px-3 py-1 text-right"
                          aria-label={'Satz ' + (index + 1) + ' verwalten'}
                        >
                          Satzaktionen
                        </summary>
                        <div className="flex gap-2">
                          <Button onClick={() => reorder(sets.indexOf(row), -1, false)}>
                            Hoch
                          </Button>
                          <Button onClick={() => reorder(sets.indexOf(row), 1, false)}>
                            Runter
                          </Button>
                          <Button
                            onClick={() =>
                              void save(async () => {
                                await enqueueChange(owner, row, null)
                                await flushSets(client, owner)
                                return { error: null }
                              })
                            }
                          >
                            Entfernen
                          </Button>
                        </div>
                      </details>
                    </div>
                  ))}
                  <button
                    className="w-full rounded-xl bg-current/5 py-3 text-sm font-medium"
                    onClick={() => addRow(name, group.at(-1))}
                  >
                    + Satz hinzufügen
                  </button>
                </section>
              )
            })}
            <button
              className="w-full rounded-xl bg-teal-600/10 py-4 font-semibold text-teal-800 dark:text-teal-200"
              onClick={() => showPicker(true)}
            >
              + Übung hinzufügen
            </button>
            {picker && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Übung auswählen"
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
              >
                <div className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-5 dark:bg-slate-900">
                  <div className="flex justify-between">
                    <h2>Übung auswählen</h2>
                    <Button onClick={() => showPicker(false)}>Schließen</Button>
                  </div>
                  <input
                    autoFocus
                    aria-label="Übung suchen"
                    placeholder="Übung suchen"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    className="my-4 w-full rounded-xl border bg-transparent p-3"
                  />
                  {library
                    .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
                    .map((e) => (
                      <button
                        key={e.name}
                        className="block w-full border-b border-current/10 py-4 text-left"
                        onClick={() => {
                          addRow(e.name)
                          showPicker(false)
                        }}
                      >
                        <strong>{e.name}</strong>
                        <span className="block text-sm opacity-60">{e.primary_muscle}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </>
        )}
      </fieldset>
      {view === 'stats' && <StrengthStats refresh={refresh} />}
    </main>
  )
}
