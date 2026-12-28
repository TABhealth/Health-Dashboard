import { useEffect, useState } from 'react'
import { Button, Card, ProgressBar } from '../../components/ui'
import { clock, type Exercise, type Program } from './model'
export type Timer = {
  index: number
  remaining: number
  until: number | null

  skipped: number[]
}
function advance(t: Timer, skip = false): Timer {
  return {
    index: t.index + 1,
    remaining: 0,
    until: null,

    skipped: skip ? [...t.skipped, t.index] : t.skipped,
  }
}
export function Training({
  storage,
  initial,
  program: p,
  exercises,
  close,
  finish,
  busy,
  error,
}: {
  storage: { key: string; id: string; day: string }
  initial?: Timer
  program: Program
  exercises: Exercise[]
  close: () => void
  finish: (seconds: number, skipped: number[]) => void
  busy: boolean
  error: string
}) {
  const [timer, set] = useState<Timer>(
    () =>
      initial ?? {
        index: 0,
        remaining: p.steps[0].seconds * 1000,
        until: Date.now() + p.steps[0].seconds * 1000,

        skipped: [],
      },
  )
  const [storageError, warn] = useState(false)
  const { id, key, day } = storage
  useEffect(() => {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ id, day, programId: p.id, revision: p.revision, timer }),
      )
    } catch {
      queueMicrotask(() => warn(true))
    }
  }, [id, day, key, p.id, p.revision, timer])
  const [now, tick] = useState(() => Date.now())
  const elapsed = p.steps
    .slice(0, timer.index)
    .reduce((sum, s, i) => sum + (timer.skipped.includes(i) ? 0 : s.seconds), 0)
  const step = p.steps[timer.index]
  const exercise = exercises.find((x) => x.id === step?.exercise)
  const remaining = timer.until === null ? timer.remaining : Math.max(0, timer.until - now)
  function next() {
    set(advance(timer, true))
  }
  useEffect(() => {
    if (timer.until === null) return
    const id = setInterval(() => {
      const at = Date.now()
      tick(at)
      set((t) => (t.until !== null && t.until <= at ? advance(t) : t))
    }, 200)
    return () => clearInterval(id)
  }, [timer.until])
  const start = () => {
    const at = Date.now()
    tick(at)
    const ms = timer.remaining || step.seconds * 1000
    set({ ...timer, remaining: ms, until: at + ms })
  }
  const pause = () => {
    const at = Date.now()
    tick(at)
    set({
      ...timer,
      remaining: Math.max(1, timer.until! - at),
      until: null,
    })
  }
  return (
    <Card className="space-y-5">
      <h2 className="text-xl font-semibold">{p.name}</h2>
      <ProgressBar label="Programmfortschritt" value={timer.index} max={p.steps.length} />
      {step && exercise ? (
        <div className="space-y-4">
          <div aria-live="polite">
            <p className="text-sm text-muted">
              Übung {timer.index + 1} von {p.steps.length} · {step.reps} ×
            </p>
            <h3 className="text-2xl font-semibold">{exercise.name}</h3>
            <p className="mt-2 max-w-prose">{exercise.instruction}</p>
          </div>
          <p role="timer" className="text-5xl font-semibold tabular-nums text-primary">
            {clock(Math.ceil(remaining / 1000) || step.seconds)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={timer.until === null ? start : pause}>
              {timer.until !== null
                ? 'Pausieren'
                : timer.remaining
                  ? 'Fortsetzen'
                  : 'Übung starten'}
            </Button>
            <Button variant="secondary" onClick={() => next()}>
              Überspringen
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p>
            {p.steps.length - timer.skipped.length} von {p.steps.length} Übungen · {clock(elapsed)}
          </p>
          {timer.skipped.length < p.steps.length && (
            <Button disabled={busy} onClick={() => finish(Math.max(1, elapsed), timer.skipped)}>
              Training speichern
            </Button>
          )}
        </div>
      )}
      {storageError && (
        <p role="alert">Zwischenspeichern nicht möglich. Bitte Seite geöffnet lassen.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <Button
        disabled={busy}
        variant="secondary"
        onClick={() => {
          if (window.confirm('Training ohne Speichern beenden?')) close()
        }}
      >
        Abbrechen
      </Button>
    </Card>
  )
}
