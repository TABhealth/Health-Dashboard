import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Input, Select } from '../../components/ui'
import {
  categories,
  weekdays,
  duration,
  type Program,
  type Exercise,
  type Session,
  type Step,
} from './model'

export function Modal({
  title,
  children,
  close,
  busy,
  error,
}: {
  title: string
  children: ReactNode
  close: () => void
  busy: boolean
  error: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-line bg-surface p-5 text-ink backdrop:bg-black/50"
    >
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        {children}
        {error && <p role="alert">{error}</p>}
        <Button variant="secondary" onClick={close}>
          Abbrechen
        </Button>
      </fieldset>
    </dialog>
  )
}

export function ExerciseEditor({
  item,
  save,
}: {
  item?: Exercise
  save: (value: Exercise) => void
}) {
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const read = (k: string) => String(f.get(k)).trim()
        save({
          name: read('name'),
          category: read('category'),
          region: read('region'),
          instruction: read('instruction'),
          id: item?.id ?? crypto.randomUUID(),
          revision: (item?.revision ?? 0) + 1,
        })
      }}
    >
      <label>
        Name
        <Input name="name" required pattern=".*\S.*" maxLength={100} defaultValue={item?.name} />
      </label>
      <label>
        Körperregion
        <Input name="region" pattern=".*\S.*" required maxLength={60} defaultValue={item?.region} />
      </label>
      <label>
        Kategorie
        <Select name="category" defaultValue={item?.category}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
      </label>
      <label>
        Anleitung
        <textarea
          className="w-full rounded-lg border border-line bg-surface p-3"
          name="instruction"
          required
          maxLength={800}
          defaultValue={item?.instruction}
        />
      </label>
      <Button>Übung speichern</Button>
    </form>
  )
}
export function ProgramEditor({
  item,
  exercises,
  save,
}: {
  item?: Program
  exercises: Exercise[]
  save: (value: Omit<Program, 'starts_on'>) => void
}) {
  const fresh = () => ({
    exercise: exercises[0].id,
    seconds: 30,
    reps: 1,
    key: crypto.randomUUID(),
  })
  const [steps, set] = useState(
    () => item?.steps.map((s) => ({ ...s, key: crypto.randomUUID() })) ?? [fresh()],
  )
  const update = (at: number, patch: Partial<Step>) =>
    set(steps.map((s, i) => (i === at ? { ...s, ...patch } : s)))
  function move(i: number, to: number) {
    const copy = [...steps]
    copy.splice(to, 0, ...copy.splice(i, 1))
    set(copy)
  }
  return (
    <form
      className="grid min-w-0 gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        save({
          id: item?.id ?? crypto.randomUUID(),
          name: String(f.get('name')).trim(),
          revision: (item?.revision ?? 0) + 1,
          weekdays: f.getAll('day').map(Number),
          steps: steps.map(({ exercise, seconds, reps }) => ({ exercise, seconds, reps })),
        })
      }}
    >
      <label>
        Programmname
        <Input name="name" required pattern=".*\S.*" maxLength={100} defaultValue={item?.name} />
      </label>
      <fieldset>
        <legend>Routine · Wochentage optional</legend>
        <div className="flex flex-wrap gap-1">
          {weekdays.map((d, i) => (
            <label
              className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg border border-line has-checked:bg-primary has-checked:text-on-primary has-focus-visible:ring-2"
              key={d}
            >
              <input
                className="sr-only"
                type="checkbox"
                name="day"
                value={i + 1}
                defaultChecked={item?.weekdays.includes(i + 1)}
              />
              {d}
            </label>
          ))}
        </div>
      </fieldset>
      {steps.map((s, i) => (
        <fieldset key={s.key} className="grid min-w-0 gap-2 border-t border-line pt-3">
          <label>
            Übung {i + 1}
            <Select value={s.exercise} onChange={(e) => update(i, { exercise: e.target.value })}>
              {exercises.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} · {x.region}
                </option>
              ))}
            </Select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label>
              Dauer (Sek.)
              <Input
                type="number"
                min={1}
                max={3600}
                required
                value={s.seconds || ''}
                onChange={(e) => update(i, { seconds: Number(e.target.value) })}
              />
            </label>
            <label>
              Wiederholungen
              <Input
                type="number"
                min={1}
                max={999}
                required
                value={s.reps || ''}
                onChange={(e) => update(i, { reps: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              variant="secondary"
              aria-label="Nach oben"
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              ↑
            </Button>
            <Button
              type="button"
              variant="secondary"
              aria-label="Nach unten"
              disabled={i === steps.length - 1}
              onClick={() => move(i, i + 1)}
            >
              ↓
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={steps.length === 1}
              onClick={() => set(steps.filter((_, k) => k !== i))}
            >
              Entfernen
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={steps.length >= 100}
        onClick={() => set([...steps, fresh()])}
      >
        Übung hinzufügen
      </Button>
      {steps.reduce((n, s) => n + s.seconds, 0) > 86400 ? (
        <p role="alert">Maximal 24 Stunden pro Programm.</p>
      ) : (
        <Button>Programm speichern</Button>
      )}
    </form>
  )
}
export function SessionEditor({
  programs,
  item,
  today,
  save,
}: {
  programs: Program[]
  item?: Session
  today: string
  save: (value: Session) => void
}) {
  const [p, select] = useState(programs.find((x) => x.id === item?.program_id) ?? programs[0])
  const [error, setError] = useState(false)
  const secs = item && p.id === item.program_id ? item.seconds : duration(p)
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const seconds = Number(f.get('min')) * 60 + Number(f.get('sec'))
        if (seconds < 1 || seconds > 86400) {
          e.currentTarget.querySelector('input[name=min]')?.setAttribute('aria-invalid', 'true')
          setError(true)
          return
        }
        const retain = p.id === item?.program_id
        save({
          program_id: p.id,
          program_revision: retain ? item.program_revision : p.revision,
          id: item?.id ?? crypto.randomUUID(),
          revision: (item?.revision ?? 0) + 1,
          local_date: String(f.get('day')),
          seconds,
          skipped: retain ? item.skipped : [],
        })
      }}
    >
      <label>
        Programm
        <Select
          value={p.id}
          onChange={(e) => select(programs.find((x) => x.id === e.target.value)!)}
        >
          {programs.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </Select>
      </label>
      <label>
        Datum
        <Input
          name="day"
          type="date"
          min="1900-01-01"
          max={today}
          defaultValue={item?.local_date ?? today}
          required
        />
      </label>
      <div key={p.id} className="grid grid-cols-2 gap-2">
        <label>
          Minuten
          <Input
            name="min"
            required
            type="number"
            min={0}
            max={1440}
            defaultValue={Math.floor(secs / 60)}
          />
        </label>
        <label>
          Sekunden
          <Input name="sec" required type="number" min={0} max={59} defaultValue={secs % 60} />
        </label>
      </div>
      {error && <p role="alert">Dauer zwischen einer Sekunde und 24 Stunden eingeben.</p>}
      <Button>Einheit speichern</Button>
    </form>
  )
}
