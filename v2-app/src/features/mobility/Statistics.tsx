import { Temporal } from '@js-temporal/polyfill'
import { Card } from '../../components/ui'
import { stamp } from '../supplements/model'
import { minutes, totals, type Data } from './model'

export function Statistics({ data, today }: { data: Data; today: string }) {
  const day = Temporal.PlainDate.from(today)
  const rows = Array.from({ length: 6 }, (_, i) => {
    const start = day.subtract({ days: day.dayOfWeek - 1, weeks: 5 - i })
    const end = i === 5 ? today : start.add({ days: 6 }).toString()
    return {
      ...totals(data, start.toString(), end),
      label: stamp(start.toString()).slice(0, 6) + ' – ' + stamp(end).slice(0, 6),
    }
  })
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Letzte sechs Wochen</h2>
      <div className="grid gap-3 lg:grid-cols-3">
        {(['seconds', 'count', 'rate'] as const).map((key) => {
          const max = key === 'rate' ? 100 : Math.max(1, ...rows.map((r) => r[key] ?? 0))
          return (
            <Card key={key} className="space-y-4">
              <h3 className="font-semibold">
                {{ seconds: 'Trainingsdauer', count: 'Einheiten', rate: 'Routinen erfüllt' }[key]}
              </h3>
              {rows.map((r) => (
                <div key={r.label}>
                  <div className="mb-1 flex flex-wrap justify-between gap-1 text-sm tabular-nums">
                    <span className="text-muted">{r.label}</span>
                    <strong>
                      {key === 'seconds'
                        ? minutes(r.seconds)
                        : key === 'count'
                          ? r.count
                          : r.rate === null
                            ? 'Kein Plan'
                            : r.done + '/' + r.planned + ' · ' + r.rate + ' %'}
                    </strong>
                  </div>
                  {r[key] !== null && (
                    <div className="h-2 overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: (100 * (r[key] ?? 0)) / max + '%' }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </Card>
          )
        })}
      </div>
    </section>
  )
}
