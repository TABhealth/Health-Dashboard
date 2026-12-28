import type { Activity } from './engine'
export function DailyCounter({
  a,
  busy,
  change,
}: {
  a: Activity
  busy: boolean
  change: (status: 'completed' | 'planned') => void
}) {
  const value = a.executions ?? 0
  return (
    <div className="inline-flex items-center gap-1 text-sm tabular-nums">
      <button
        className="size-11 rounded-xl bg-surface disabled:opacity-40"
        aria-label={'Eine Durchführung zurücknehmen: ' + a.title}
        disabled={busy || value <= Number(!!a.linkedCredit)}
        onClick={() => change('planned')}
      >
        −
      </button>
      <span aria-live="polite">
        {value}/{a.dailyTarget}
      </span>
      <button
        className="size-11 rounded-xl bg-surface disabled:opacity-40"
        aria-label={'Eine Durchführung bestätigen: ' + a.title}
        disabled={busy || value >= a.dailyTarget!}
        onClick={() => change('completed')}
      >
        +
      </button>
    </div>
  )
}
