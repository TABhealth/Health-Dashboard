import { useState } from 'react'
import { Card } from '../../components/ui'
import { DailyBars } from './DailyBars'
import { displayDay, dayNumber, addDays } from '../body/analytics/prepare'
import {
  totals,
  periodFor,
  goalState,
  type Span,
  keys,
  labels,
  statistics,
  unit,
  format,
  type Metric,
  type Goals,
  type Row,
} from './presentation'
import { nutrientKeys } from './model'
import { itemsOf, type Item } from './snapshot'
import { DateBar, Summary } from './Views'
export function Analysis({
  rows,
  date,
  today,
  setDate,
  goalFor,
  weights,
}: {
  rows: Row[]
  date: string
  today: string
  setDate: (date: string) => void
  goalFor: (day: string) => Goals | null | undefined
  weights: Record<string, number>
}) {
  const [metric, setMetric] = useState<Metric>('kcal'),
    [span, setSpan] = useState<Span>('month')
  const { start, end } = periodFor(date, span, today)
  const grouped = new Map<string, Item[]>()
  for (const r of rows) {
    if (r.local_date < start || r.local_date > end) continue
    const list = grouped.get(r.local_date) ?? []
    list.push(...itemsOf(r))
    grouped.set(r.local_date, list)
  }
  const days = Array.from({ length: dayNumber(end) - dayNumber(start) + 1 }, (_, i) => {
    const day = addDays(start, i),
      data = totals(grouped.get(day) ?? [])
    const reading = data[metric]
    const waterOnly =
      metric !== 'ml' &&
      grouped
        .get(day)
        ?.every(
          (i) => i.unit === 'ml' && i.name === 'Wasser' && nutrientKeys.every((k) => i[k] === 0),
        )
    return {
      day,
      data,
      ...reading,
      complete: reading.complete && !waterOnly,
      goal: goalFor(day)?.[metric],
    }
  })
  const stats = statistics(days)
  const entries = days.filter((d) => grouped.has(d.day)).reverse()
  const [page, setPage] = useState(0)
  const position = Math.min(page, Math.max(0, Math.ceil(entries.length / 7) - 1))
  const state = goalState(metric, stats.percent, 100)
  return (
    <>
      <DateBar
        span={span}
        date={date}
        today={today}
        setDate={(day) => {
          setPage(0)
          setDate(day)
        }}
      />
      <Card>
        <div className="food-filter">
          <select
            aria-label="Nährwert"
            value={metric}
            onChange={(e) => setMetric(e.target.value as Metric)}
          >
            {keys.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
          <select
            aria-label="Zeitraum"
            value={span}
            onChange={(e) => {
              setPage(0)
              setSpan(e.target.value as Span)
            }}
          >
            <option value="day">Tag</option>
            <option value="week">Woche</option>
            <option value="month">Monat</option>
          </select>
        </div>
        <dl className="food-totals food-stats">
          <div>
            <dt>Tagesmittel</dt>
            <dd>{stats.average == null ? '—' : format(stats.average) + ' ' + unit(metric)}</dd>
          </div>
          <div>
            <dt>Zielerreichung</dt>
            <dd data-state={state}>
              {stats.percent == null ? '—' : format(stats.percent) + ' %'}
              {state && <small> · {state}</small>}
            </dd>
          </div>
          <div>
            <dt>Ausgewertete Tage</dt>
            <dd>
              {stats.count} / {days.length}
            </dd>
          </div>
        </dl>
        {stats.goalDays > 0 && stats.goalDays !== stats.count && (
          <small>
            Mit Tagesziel: {stats.goalDays} von {stats.count}
          </small>
        )}
        {days.some((d) => d.value !== null && !d.complete) && (
          <p className="text-sm text-muted">Unvollständige Summen nur im Tagesvergleich.</p>
        )}
        {stats.count > 0 ? (
          <DailyBars key={metric + start + end} days={days} metric={metric} />
        ) : (
          <p className="text-muted">Keine vollständigen Tageswerte.</p>
        )}
      </Card>
      <Card>
        <h2>Tagesvergleich</h2>
        {entries.length === 0 && <p className="text-muted">Keine Einträge.</p>}
        {entries.slice(position * 7, position * 7 + 7).map(({ day, data, complete }) => (
          <details key={day} className="food-details">
            <summary>
              <span>
                {displayDay(day)}
                {weights[day] != null && <small>Gewicht {format(weights[day])} kg</small>}
              </span>
              <span>
                {data[metric].value === null
                  ? '—'
                  : format(data[metric].value) + ' ' + unit(metric)}
                {data[metric].value != null && !complete && <small>unvollständig</small>}
              </span>
            </summary>
            <Summary data={data} goals={goalFor(day)} />
          </details>
        ))}
        {entries.length > 7 && (
          <div className="food-pagination">
            <button
              className="food-link"
              disabled={!position}
              onClick={() => setPage(position - 1)}
            >
              Neuere
            </button>
            <span>
              {position + 1} / {Math.ceil(entries.length / 7)}
            </span>
            <button
              className="food-link"
              disabled={(position + 1) * 7 >= entries.length}
              onClick={() => setPage(position + 1)}
            >
              Ältere
            </button>
          </div>
        )}
      </Card>
    </>
  )
}
