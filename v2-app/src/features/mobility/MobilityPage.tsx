import { keyFor, recover } from './resume'
import type { Timer } from './Training'
import { useEffect, useRef, useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { useAuth } from '../auth/AuthContext'
import { Button, Card, PageHeader, Input, LoadingState, ErrorState } from '../../components/ui'
import { stamp } from '../supplements/model'
import {
  duration,
  latest,
  minutes,
  library,
  weekdays,
  totals,
  type Exercise,
  type Program,
  type Session,
} from './model'
import { readMobility, record, type Change } from './service'
import { ExerciseEditor, ProgramEditor, SessionEditor, Modal } from './Editors'
import { Training } from './Training'
import { Statistics } from './Statistics'

type Edit =
  | { kind: 'Programm'; program?: Program }
  | { kind: 'Übung'; exercise?: Exercise }
  | { kind: 'Einheit'; session?: Session }
const tabs = ['Übersicht', 'Programme', 'Übungen', 'Historie', 'Statistiken']
export function MobilityPage() {
  const { session } = useAuth()
  return session && <Workspace key={session.user.id} owner={session.user.id} />
}
function Workspace({ owner }: { owner: string }) {
  const { client } = useAuth()
  const [state, set] = useState<Awaited<ReturnType<typeof readMobility>>>()
  const [tab, go] = useState(tabs[0]),
    [edit, show] = useState<Edit>(),
    [run, start] = useState<{
      program: Program
      timer?: Timer
      id: string
      day: string
      exercises: Exercise[]
    }>()
  const [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [notice, say] = useState(''),
    [query, search] = useState('')
  const [revision, reload] = useState(0)
  const lock = useRef(false)
  const draft = useRef(false)
  useEffect(() => {
    draft.current = !!(edit || run)
  }, [edit, run])
  useEffect(() => {
    let alive = true,
      seq = 0
    const load = () => {
      if (lock.current || draft.current) return
      const id = ++seq
      readMobility(client, owner)
        .then((s) => {
          if (alive && id === seq && !lock.current) {
            const pending = recover(owner, s.data)
            if (pending) start({ ...pending, exercises: [...s.data.exercises, ...library] })
            set(s)
          }
        })
        .catch(() => {
          if (alive && id === seq && !draft.current && !lock.current) {
            set(undefined)
            fail('Daten konnten nicht geladen werden.')
          }
        })
    }
    load()
    window.addEventListener('focus', load)
    return () => {
      alive = false
      window.removeEventListener('focus', load)
    }
  }, [client, owner, revision])
  const close = () => {
    show(undefined)
    if (run) {
      try {
        sessionStorage.removeItem(keyFor(owner))
      } catch {
        /* Browser storage disabled. */
      }
    }
    start(undefined)
    fail('')
    say('')
  }
  async function save(change: Change) {
    if (lock.current) return
    lock.current = true
    wait(true)
    say('')
    fail('')
    try {
      const result = await record(client, owner, change)
      if (result.error) {
        if (['40001', '23505'].includes(result.error.code)) {
          close()
          fail('Stand geändert. Bitte den aktuellen Eintrag prüfen.')
        } else {
          fail('Speichern fehlgeschlagen. Eingaben und Verbindung prüfen.')
          return
        }
      } else {
        close()
        say('session' in change && change.deleted ? 'Einheit gelöscht.' : 'Gespeichert.')
      }
      set(undefined)
      reload((n) => n + 1)
    } catch {
      fail('Speichern nicht bestätigt. Bitte Verbindung prüfen.')
    } finally {
      lock.current = false
      wait(false)
    }
  }
  const retry = () => {
    fail('')
    reload((n) => n + 1)
  }
  if (!state && !run && !edit)
    return error ? (
      <>
        <ErrorState>{error}</ErrorState>
        <Button onClick={retry}>Neu laden</Button>
      </>
    ) : (
      <LoadingState />
    )
  if (run)
    return (
      <Training
        storage={{ id: run.id, day: run.day, key: keyFor(owner) }}
        initial={run.timer}
        program={run.program}
        exercises={run.exercises}
        busy={busy}
        error={error}
        close={close}
        finish={(seconds, skipped) =>
          void save({
            session: {
              id: run.id,
              revision: 1,
              program_id: run.program.id,
              program_revision: run.program.revision,
              local_date: run.day,
              seconds,
              skipped,
            },
          })
        }
      />
    )
  if (!state)
    return (
      <>
        <ErrorState>{error}</ErrorState>
        <Button onClick={retry}>Neu laden</Button>
      </>
    )
  const { today, data } = state
  const date = Temporal.PlainDate.from(today)
  const exercises = [...data.exercises, ...library]
  const filtered = exercises.filter((x) =>
    [x.name, x.category, x.region].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const programs = latest(data.programs, today)
  const week = totals(data, date.subtract({ days: date.dayOfWeek - 1 }).toString(), today)
  const scheduled = programs.filter((p) => p.weekdays.includes(date.dayOfWeek))
  const done = data.sessions.filter((s) => s.local_date === today)
  const history = [...data.sessions].sort((a, b) => b.local_date.localeCompare(a.local_date))
  function row(p: Program, manage = false) {
    const completed = done.some((s) => s.program_id === p.id)
    return (
      <div key={p.id} className="flex flex-wrap items-center gap-3 border-t border-line py-3">
        <details className="min-w-0 flex-auto basis-44">
          <summary className="min-h-11 cursor-pointer font-semibold">
            {p.name}
            <span className="block text-sm font-normal text-muted">
              {minutes(duration(p))} ·{' '}
              {p.weekdays.map((d) => weekdays[d - 1]).join(', ') || 'Flexibel'}
              {completed ? ' · Erledigt' : ''}
            </span>
          </summary>
          <ol className="list-inside list-decimal text-sm">
            {p.steps.map((s, i) => (
              <li key={i}>
                {exercises.find((x) => x.id === s.exercise)?.name} · {s.seconds} s · {s.reps} ×
              </li>
            ))}
          </ol>
        </details>
        {manage && (
          <Button variant="secondary" onClick={() => show({ kind: 'Programm', program: p })}>
            Bearbeiten
          </Button>
        )}
        <Button
          variant={completed ? 'secondary' : 'primary'}
          onClick={() => {
            close()
            start({ program: p, id: crypto.randomUUID(), day: today, exercises })
          }}
        >
          {completed ? 'Erneut starten' : 'Starten'}
        </Button>
      </div>
    )
  }
  return (
    <div className="min-w-0 space-y-5 break-words">
      <PageHeader title="Mobilität & Haltung" />
      <nav aria-label="Mobilitätsmodul" className="flex flex-wrap gap-x-4 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t}
            aria-current={tab === t ? 'page' : undefined}
            className="inline-flex min-h-11 items-center border-b-2 border-transparent aria-[current=page]:border-primary aria-[current=page]:font-semibold"
            onClick={() => {
              close()
              go(t)
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      {!edit && error && <ErrorState>{error}</ErrorState>}
      {notice && <p role="status">{notice}</p>}
      {tab === 'Übersicht' && (
        <>
          <div className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3">
            {[
              ['Heute erledigt', weekdays[date.dayOfWeek - 1] + ' · ' + done.length],
              ['Einheiten diese Woche', week.count],
              ['Wochenminuten', minutes(week.seconds)],
            ].map(([label, value]) => (
              <Card key={label}>
                <p className="text-sm text-muted">{label}</p>
                <p className="mt-1 text-3xl font-semibold">{value}</p>
              </Card>
            ))}
          </div>
          <Card className="space-y-3">
            <h2 className="text-xl font-semibold">Heute · {stamp(today)}</h2>
            {scheduled.map((p) => row(p))}
            {!scheduled.length && <p>Heute kein Programm geplant.</p>}
            {done.map((s) => (
              <p key={s.id} className="text-sm text-muted">
                ✓{' '}
                {
                  data.programs.find(
                    (p) => p.id === s.program_id && p.revision === s.program_revision,
                  )?.name
                }{' '}
                · {minutes(s.seconds)}
              </p>
            ))}
            {!programs.length && (
              <Button onClick={() => show({ kind: 'Programm' })}>Programm erstellen</Button>
            )}
          </Card>
          {scheduled.length < programs.length && (
            <Card>
              <h2 className="mb-3 text-xl font-semibold">Weitere Programme</h2>
              {programs.filter((p) => !scheduled.includes(p)).map((p) => row(p))}
            </Card>
          )}
        </>
      )}
      {tab === 'Programme' && (
        <Card className="space-y-3">
          <Button onClick={() => show({ kind: 'Programm' })}>Programm erstellen</Button>
          {programs.map((p) => row(p, true))}
          {!programs.length && <p>Noch keine Programme.</p>}
        </Card>
      )}
      {tab === 'Übungen' && (
        <Card className="space-y-3">
          <Button onClick={() => show({ kind: 'Übung' })}>Eigene Übung</Button>
          <Input
            type="search"
            aria-label="Übung suchen"
            placeholder="Übung, Kategorie oder Körperregion"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {!filtered.length && <p>Keine passende Übung.</p>}
          {filtered.map((x) => (
            <div key={x.id} className="flex flex-wrap items-center gap-3 border-t border-line py-2">
              <details className="min-w-0 flex-auto basis-48">
                <summary className="min-h-11 cursor-pointer font-semibold">
                  {x.name}
                  <span className="block text-sm font-normal text-muted">
                    {x.region} · {x.category}
                  </span>
                </summary>
                <p className="max-w-prose">{x.instruction}</p>
              </details>
              {x.revision > 0 && (
                <Button variant="secondary" onClick={() => show({ kind: 'Übung', exercise: x })}>
                  Bearbeiten
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
      {tab === 'Historie' && (
        <Card className="space-y-3">
          {programs.length ? (
            <Button onClick={() => show({ kind: 'Einheit' })}>Einheit nachtragen</Button>
          ) : (
            <Button onClick={() => show({ kind: 'Programm' })}>Programm erstellen</Button>
          )}
          {!history.length && <p>Noch keine abgeschlossenen Einheiten.</p>}
          {history.map((s) => {
            const p = data.programs.find(
              (x) => x.id === s.program_id && x.revision === s.program_revision,
            )!
            return (
              <div
                key={s.id}
                className="flex flex-wrap items-center gap-2 border-t border-line py-3"
              >
                <div className="min-w-0 flex-auto basis-48">
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-sm text-muted">
                    {stamp(s.local_date)} · {minutes(s.seconds)}
                    {s.skipped.length ? ' · ' + s.skipped.length + ' übersprungen' : ''}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => show({ kind: 'Einheit', session: s })}>
                  Bearbeiten
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Diese Einheit löschen? Das Programm bleibt erhalten.'))
                      void save({ session: { ...s, revision: s.revision + 1 }, deleted: true })
                  }}
                >
                  Löschen
                </Button>
              </div>
            )
          })}
        </Card>
      )}
      {tab === 'Statistiken' && <Statistics data={data} today={today} />}
      {edit && (
        <Modal title={edit.kind} close={close} error={error} busy={busy}>
          {edit.kind === 'Programm' ? (
            <ProgramEditor
              exercises={exercises}
              item={edit.program}
              save={(program) => void save({ program })}
            />
          ) : edit.kind === 'Übung' ? (
            <ExerciseEditor item={edit.exercise} save={(exercise) => void save({ exercise })} />
          ) : (
            <SessionEditor
              programs={programs.map((p) =>
                p.id === edit.session?.program_id
                  ? (data.programs.find(
                      (x) => x.id === p.id && x.revision === edit.session?.program_revision,
                    ) ?? p)
                  : p,
              )}
              item={edit.session}
              today={today}
              save={(session) => void save({ session })}
            />
          )}
        </Modal>
      )}
    </div>
  )
}
