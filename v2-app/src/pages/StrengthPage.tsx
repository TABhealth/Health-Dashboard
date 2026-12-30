import { Actions, History, Sheet } from '../features/strength/TrainingParts'
import { PlanEditor, type Plan } from '../features/strength/PlanEditor'
import { catalog } from '../features/strength/catalog'
import '../features/strength/strength.css'
import { ModuleTabs, Card } from '../components/ui'
import { ExerciseLibrary } from '../features/strength/ExerciseLibrary'
import { useSearchParams } from 'react-router-dom'
import { SetLine } from '../features/strength/SetLine'
import { put, get, removeIfUnchanged } from '../features/strength/storage'
import { RoutineLink } from '../features/strength/RoutineLink'
import { CompletedEditor } from '../features/strength/CompletedEditor'
import { StrengthStats } from '../features/strength/StrengthStats'
import { enqueue, enqueueChange, StrengthConflict, flushSets } from '../features/strength/outbox'
import { useEffect, useState, useRef } from 'react'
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
  const [templates, setTemplates] = useState<Plan[]>([])
  const [plan, manage] = useState<Plan | 'new' | null>(null)
  const [history, archive] = useState<Tables<'strength_sets'>[]>([])
  const [rename, naming] = useState(false)
  const [sets, setSets] = useState<Tables<'strength_sets'>[]>([])
  const [selection, select] = useState('')
  const [editing, edit] = useState<Tables<'strength_sessions'> | null>(null)
  const [library, setLibrary] = useState<Tables<'strength_exercises'>[]>([])
  const [conflict, setConflict] = useState<StrengthConflict | null>(null)
  const [message, setMessage] = useState('')
  const [success, notify] = useState<{ text: string } | null>(null)
  useEffect(() => {
    if (!success) return
    const timer = window.setTimeout(() => notify(null), 4000)
    return () => window.clearTimeout(timer)
  }, [success])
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
        if (active) {
          setConflict(null)
          setMessage((m) => (m.startsWith('Ausstehende') ? '' : m))
        }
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
      const id = selection || s.data.find((w) => w.state !== 'completed')?.id || s.data[0]?.id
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
        .select('*,strength_template_sets(*)')
        .order('ordinal', { referencedTable: 'strength_template_sets' })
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
  const ongoing = sessions.find((w) => w.state !== 'completed')
  const current = sessions.find((s) => s.id === (selection || ongoing?.id || sessions[0]?.id))
  const exercises = [
    ...library,
    ...catalog.filter((c) => !library.some((e) => e.name === c.name)),
  ].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const completed = sessions.filter((w) => w.state === 'completed')
  const [historyError, setHistoryError] = useState(false)
  useEffect(() => {
    if (view !== 'history' && view !== 'start') return
    let active = true
    async function read() {
      const data: Tables<'strength_sets'>[] = []
      for (let i = 0; ; i += 500) {
        const result = await client
          .from('strength_sets')
          .select('*')
          .eq('user_id', owner)
          .eq('done', true)
          .order('position')
          .order('id')
          .range(i, i + 499)
        if (!active) return
        setHistoryError(!!result.error)
        if (result.error) return
        data.push(...result.data)
        if (result.data.length < 500) break
      }
      archive(data)
    }
    void read()
    return () => {
      active = false
    }
  }, [view, owner, client, refresh])
  useEffect(() => {
    const retry = () => reload((n) => n + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [])
  // Inline edits must not disable or remount the field receiving the next tap.
  const pending = useRef(Promise.resolve())
  function updateLine(row: Tables<'strength_sets'>, patch: Partial<Tables<'strength_sets'>>) {
    if (conflict) return Promise.resolve()
    const next = sets.map((item) => (item.id === row.id ? { ...row, ...patch } : item))
    setSets(next)
    pending.current = pending.current
      .then(async () => {
        await enqueueChange(owner, row, patch)
        await put(
          owner + '/active-cache',
          JSON.stringify({ sessions, sets: next, id: row.session_id }),
        )
        await flushSets(client, owner)
        fail('')
      })
      .catch((issue) => {
        if (issue instanceof StrengthConflict) setConflict(issue)
        fail('Satz noch nicht synchronisiert. Bitte Verbindung und aktuellen Stand prüfen.')
      })
    return pending.current
  }
  async function save(action: () => PromiseLike<{ error: unknown }>) {
    saving(true)
    fail('')
    try {
      await pending.current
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
      const group = sets.filter((r) => r.exercise === sets[index].exercise)
      const target = sets.indexOf(group[group.indexOf(sets[index]) + delta])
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
      void save(async () => {
        await flushSets(client, owner)
        const result = await client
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
          .single()
        if (!result.error) setParams({ ansicht: 'history' })
        return result
      })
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
  function removePlan(p: Plan) {
    if (!confirm('Vorlage „' + p.name + '“ löschen? Trainings bleiben erhalten.')) return
    const source = sessions.find((w) => w.id === p.source_id)
    void save(() =>
      source
        ? client
            .from('strength_sessions')
            .update({ template_name: null, revision: source.revision + 1 })
            .eq('id', source.id)
            .eq('revision', source.revision)
            .select('id')
            .single()
        : client.rpc('strength_remove_template', { p_id: p.id }),
    )
  }
  function start(p?: Plan) {
    notify(null)
    void save(async () => {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const result = p
        ? await client.rpc('strength_start_template', { p_source: p.source_id, p_zone: zone })
        : await client
            .from('strength_sessions')
            .insert({ title: 'Freies Training', timezone: zone })
            .select('id')
            .single()
      if (result.data) {
        select(typeof result.data === 'string' ? result.data : result.data.id)
        setParams({ ansicht: 'active' })
      }
      return result
    })
  }
  const currentPlan = templates.find((p) => p.source_id === current?.id)
  return (
    <div className="lift-page">
      {view !== 'active' && (
        <div className="lift-row">
          <PageHeader title="Krafttraining" />
          {view === 'start' && (
            <Button
              disabled={!ready || busy}
              onClick={() => {
                if (!ongoing) return start()
                notify(null)
                select(ongoing.id)
                setParams({ ansicht: 'active' })
              }}
            >
              {ongoing ? 'Training fortsetzen' : 'Training starten'}
            </Button>
          )}
          {view === 'templates' && (
            <Button disabled={!ready || busy} onClick={() => manage('new')}>
              + Neue Vorlage
            </Button>
          )}
        </div>
      )}
      {plan && (
        <PlanEditor
          plan={plan === 'new' ? undefined : plan}
          library={exercises}
          close={() => manage(null)}
          refresh={() => reload((n) => n + 1)}
        />
      )}

      {editing && (
        <CompletedEditor
          workout={editing}
          close={() => edit(null)}
          refresh={(notice, ok) => {
            edit(null)
            select('')
            setSessions([])
            setSets([])
            setPrevious([])
            loaded(false)
            notify(ok ? { text: notice } : null)
            setMessage(ok ? '' : notice)
            setParams({ ansicht: 'history' })
            reload((n) => n + 1)
          }}
        />
      )}
      {view !== 'active' && (
        <ModuleTabs label="Krafttraining">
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
            >
              {label}
            </button>
          ))}
        </ModuleTabs>
      )}
      {success && (
        <p role="status" className="lift-notice">
          {success.text}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {conflict && (
        <div role="alert">
          {conflict.message}{' '}
          <Button
            onClick={async () => {
              await removeIfUnchanged(conflict.key, conflict.pending)
              setConflict(null)
              setMessage('')
              loaded(false)
              reload((n) => n + 1)
            }}
          >
            Lokale Änderung verwerfen
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!ready && <p>Training wird geladen …</p>}
      <fieldset className="lift-stack" disabled={!ready || busy || !!conflict}>
        {(view === 'start' || view === 'templates') && (
          <Card className="lift-list">
            <h2>Trainingsvorlagen</h2>
            {ready && !templates.length && <p>Noch keine Vorlagen.</p>}
            {templates.map((p) => {
              const names = [...new Set(p.strength_template_sets.map((r) => r.exercise))]
              return (
                <div key={p.id} className="lift-row">
                  <div className="grow">
                    <strong>{p.name}</strong>
                    <small>
                      {names.length} {names.length === 1 ? 'Übung' : 'Übungen'} ·{' '}
                      {p.strength_template_sets.length} Sätze
                    </small>
                    {view === 'templates' && <small>{names.join(' · ')}</small>}
                  </div>
                  <Button
                    variant="secondary"
                    disabled={!!ongoing}
                    aria-label={p.name + ' starten'}
                    onClick={() => start(p)}
                  >
                    Starten
                  </Button>
                  {view === 'templates' && (
                    <Actions label={p.name + ' verwalten'}>
                      <button onClick={() => manage(p)}>Bearbeiten</button>
                      <button onClick={() => removePlan(p)}>Vorlage löschen</button>
                    </Actions>
                  )}
                </div>
              )
            })}
          </Card>
        )}
        {(view === 'start' || view === 'history') &&
          (historyError ? (
            <p role="alert">Trainingsdetails konnten nicht geladen werden.</p>
          ) : (
            ready && (
              <History
                sessions={completed.slice(0, view === 'start' ? 1 : undefined)}
                latest={view === 'start'}
                rows={history}
                open={(s) => {
                  select(s.id)
                  setParams({ ansicht: 'active' })
                }}
                edit={edit}
              />
            )
          ))}
        {view === 'library' && <ExerciseLibrary onChange={() => reload((n) => n + 1)} />}
        {current && view === 'active' && (
          <>
            <div className="lift-head">
              <div className="flex items-center justify-between gap-3">
                <h2 className="grow">{current.title}</h2>
                <Actions label="Trainingsaktionen">
                  <button onClick={() => setParams({ ansicht: 'start' })}>Zur Übersicht</button>
                  {current.state === 'completed' && (
                    <button onClick={() => setParams({ ansicht: 'history' })}>Historie</button>
                  )}
                  <button onClick={() => naming(true)}>Umbenennen</button>
                  <button
                    onClick={() => {
                      if (currentPlan) return removePlan(currentPlan)
                      void save(() =>
                        client
                          .from('strength_sessions')
                          .update({ template_name: current.title, revision: current.revision + 1 })
                          .eq('id', current.id)
                          .eq('revision', current.revision)
                          .select('id')
                          .single(),
                      )
                    }}
                  >
                    {currentPlan ? 'Vorlage entfernen' : 'Als Vorlage speichern'}
                  </button>
                </Actions>
                {rename && (
                  <Sheet title="Training umbenennen" close={() => naming(false)}>
                    <form
                      className="lift-stack"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const title = String(new FormData(e.currentTarget).get('name')).trim()
                        if (!title) return
                        void save(() =>
                          client
                            .from('strength_sessions')
                            .update({ title, revision: current.revision + 1 })
                            .eq('id', current.id)
                            .eq('revision', current.revision)
                            .select('id')
                            .single(),
                        )
                        naming(false)
                      }}
                    >
                      <label>
                        Trainingsname
                        <input name="name" defaultValue={current.title} required maxLength={150} />
                      </label>
                      <Button>Speichern</Button>
                    </form>
                  </Sheet>
                )}
                {current.state === 'completed' ? (
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={!!conflict} onClick={() => edit(current)}>
                      Bearbeiten
                    </Button>
                  </div>
                ) : (
                  <Button
                    onClick={() => {
                      transition('completed')
                    }}
                  >
                    Beenden
                  </Button>
                )}
              </div>
              <div className="lift-time">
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
              const exercise = exercises.find((e) => e.name === name)
              const timed = exercise?.modality === 'timed'
              return (
                <Card key={name} className="lift-exercise">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-[var(--color-accent)]">{name}</h2>
                      <p className="text-sm opacity-60">{exercise?.primary_muscle}</p>
                    </div>
                    <Actions label={'Aktionen für ' + name}>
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
                    </Actions>
                  </div>
                  <div className="lift-columns lift-labels">
                    <span>Satz</span>
                    <span>Vorher</span>
                    <span>{timed ? '' : 'kg'}</span>
                    <span>{timed ? 'Sek.' : 'Wdh.'}</span>
                    <span>✓</span>
                  </div>
                  {group.map((row, index) => (
                    <div className="lift-line" key={row.id}>
                      <SetLine
                        key={row.id}
                        row={row}
                        index={index}
                        timed={timed}
                        previous={
                          previous.filter((x) => x.exercise === name && x.side === row.side)[index]
                        }
                        commit={(patch) => updateLine(row, patch)}
                      />
                      <Actions label={'Satz ' + (index + 1) + ' verwalten'}>
                        <Button onClick={() => reorder(sets.indexOf(row), -1, false)}>Hoch</Button>
                        <Button onClick={() => reorder(sets.indexOf(row), 1, false)}>Runter</Button>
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
                      </Actions>
                    </div>
                  ))}
                  <button className="lift-add" onClick={() => addRow(name, group.at(-1))}>
                    + Satz hinzufügen
                  </button>
                </Card>
              )
            })}
            <button className="lift-add" onClick={() => showPicker(true)}>
              + Übung hinzufügen
            </button>
            {picker && (
              <Sheet title="Übung auswählen" close={() => showPicker(false)}>
                <input
                  autoFocus
                  aria-label="Übung suchen"
                  placeholder="Übung suchen"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  className="my-4 w-full rounded-xl border bg-transparent p-3"
                />
                {exercises
                  .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
                  .map((e) => (
                    <button
                      key={e.name}
                      className="block w-full border-b border-current/10 py-4 text-left"
                      onClick={() => {
                        addRow(
                          e.name,
                          previous.find((r) => r.exercise === e.name),
                        )
                        showPicker(false)
                      }}
                    >
                      <strong>{e.name}</strong>
                      <span className="block text-sm opacity-60">{e.primary_muscle}</span>
                    </button>
                  ))}
              </Sheet>
            )}{' '}
          </>
        )}
      </fieldset>
      {view === 'stats' && <StrengthStats refresh={refresh} />}
    </div>
  )
}
