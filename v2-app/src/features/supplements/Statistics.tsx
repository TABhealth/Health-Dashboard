import { useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { Card, Select, Input, ProgressBar } from '../../components/ui'
import { indexPlan, daysBetween, summary, stamp, fmt, type Snapshot, type Entry } from './model'
const symbols: Record<string, string> = {
  Vollständig: '✓',
  Teilweise: '◐',
  Ausgelassen: '×',
  'Ohne Eintrag': '?',
  'Nicht vorgesehen': '–',
  'Offen und ausgelassen': '×?',
}
const states = ['Vollständig', 'Teilweise', 'Ausgelassen', 'Ohne Eintrag', 'Nicht vorgesehen']
export function Statistics({
  data,
  today,
  open,
}: {
  data: Snapshot
  today: string
  open: (day: string) => void
}) {
  const [period, choose] = useState('30'),
    [from, start] = useState(today),
    [to, end] = useState(today)
  const first =
    period === 'all'
      ? data.versions.reduce((d, v) => (v.starts_on < d ? v.starts_on : d), today)
      : period === 'year'
        ? today.slice(0, 4) + '-01-01'
        : period === 'custom'
          ? from
          : Temporal.PlainDate.from(today)
              .subtract({ days: Number(period) - 1 })
              .toString()
  const last = period === 'custom' ? to : today
  const plan = indexPlan(data)
  const dates = first >= '1900-01-01' && last <= today ? daysBetween(first, last) : []
  const groups = new Map<string, Entry[]>()
  const months = new Map<string, string[]>()
  const series = new Map<
    string,
    { name: string; unit: string; points: { first: string; last: string; value: number }[] }
  >()
  const days = dates.map((date, index) => {
    const entries = plan(date)
    const month = date.slice(0, 7)
    if (!months.has(month)) months.set(month, [])
    months.get(month)!.push(date)
    for (const x of entries) {
      const p = x.plan
      if (!groups.has(p.supplement_id)) groups.set(p.supplement_id, [])
      groups.get(p.supplement_id)!.push(x)
      for (const ing of p.ingredients) {
        const key = JSON.stringify([p.supplement_id, p.name, ing.name, ing.unit])
        if (!series.has(key))
          series.set(key, { name: p.name + ' · ' + ing.name, unit: ing.unit, points: [] })
        const list = series.get(key)!.points
        const prev = list.at(-1)
        if (prev && prev.value === ing.dose && prev.last === dates[index - 1]) prev.last = date
        else list.push({ first: date, last: date, value: ing.dose })
      }
    }
    return { date, entries }
  })
  const byDay = new Map(days.map((d) => [d.date, d.entries]))
  const all = days.flatMap((d) => d.entries)
  const total = summary(all)
  const [month, selectMonth] = useState('')
  const visible = months.has(month) ? month : dates.at(-1)?.slice(0, 7)
  return (
    <div className="practice-grid">
      <Card className="space-y-4">
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="text-xl font-semibold">Einnahmequote</h2>
          <label>
            <Select
              aria-label="Zeitraum"
              value={period}
              onChange={(e) => {
                choose(e.target.value)
                selectMonth('')
              }}
            >
              {[7, 30, 90, 180].map((n) => (
                <option key={n} value={n}>
                  {n} Tage
                </option>
              ))}
              <option value="year">Dieses Jahr</option>
              <option value="all">Gesamt</option>
              <option value="custom">Benutzerdefiniert</option>
            </Select>
          </label>
        </div>
        {period === 'custom' && (
          <div className="flex flex-wrap gap-3">
            <label>
              Von
              <Input
                type="date"
                min="1900-01-01"
                max={last}
                value={from}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Bis
              <Input
                type="date"
                value={to}
                min={first}
                max={today}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </div>
        )}
        {!dates.length ? (
          <p role="alert">Zeitraum bis einschließlich heute wählen.</p>
        ) : (
          <>
            <p className="text-3xl dose-total font-semibold tabular-nums">{total.rate}</p>
            <p>
              {total.taken} von {all.length} · {total.skipped} ausgelassen · {total.open} ohne
              Eintrag
            </p>
            {[...groups].map(([id, rows]) => {
              const s = summary(rows)
              return (
                <ProgressBar
                  key={id}
                  value={s.taken}
                  max={rows.length}
                  label={
                    rows.at(-1)!.plan.name +
                    ' · ' +
                    s.taken +
                    ' von ' +
                    rows.length +
                    ' · ' +
                    s.rate
                  }
                />
              )
            })}
          </>
        )}
      </Card>
      {visible && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Kalender</h2>
            <Select
              aria-label="Monat"
              className="!w-auto"
              value={visible}
              onChange={(e) => selectMonth(e.target.value)}
            >
              {[...months.keys()].map((m) => (
                <option key={m} value={m}>
                  {Temporal.PlainDate.from(m + '-01').toLocaleString('de-DE', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </option>
              ))}
            </Select>
          </div>
          <div className="dose-map">
            {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => (
              <span key={d}>{d}</span>
            ))}
            {months.get(visible)!.map((date, i) => {
              const entries = byDay.get(date)!,
                s = summary(entries)
              return (
                <button
                  key={date}
                  style={
                    i === 0
                      ? { gridColumnStart: Temporal.PlainDate.from(date).dayOfWeek }
                      : undefined
                  }
                  data-state={s.state}
                  title={stamp(date) + ' · ' + s.state + ' · ' + s.taken + ' von ' + entries.length}
                  aria-label={
                    stamp(date) + ' · ' + s.state + ' · ' + s.taken + ' von ' + entries.length
                  }
                  onClick={() => open(date)}
                >
                  {Number(date.slice(-2))}
                  <span aria-hidden>{symbols[s.state]}</span>
                </button>
              )
            })}
          </div>
          <div className="dose-legend">
            {states.map((state) => (
              <span key={state}>
                <i aria-hidden data-state={state}>
                  {symbols[state]}
                </i>
                {state}
              </span>
            ))}
            {months
              .get(visible)!
              .some((d) => summary(byDay.get(d)!).state === 'Offen und ausgelassen') && (
              <span>
                <i aria-hidden data-state="Offen und ausgelassen">
                  ×?
                </i>
                Offen und ausgelassen
              </span>
            )}
          </div>
        </Card>
      )}
      <Card className="col-span-full min-w-0 space-y-3">
        <h2 className="text-xl font-semibold">Geplante Wirkstoffdosis pro Tag</h2>
        {!series.size && <p>Keine Dosierungen im Zeitraum.</p>}
        {[...series].map(([key, { name, unit, points }]) => (
          <div className="dose-history" key={key}>
            <h3>{name}</h3>
            <div>
              {points.map(({ first, last, value }) => (
                <div key={first}>
                  <small>
                    {stamp(first)}
                    {first !== last && ' – ' + stamp(last)}
                  </small>
                  <strong>
                    {fmt(value)} {unit}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Card>
    </div>
  )
}
