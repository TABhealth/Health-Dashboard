import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, X, Star } from 'lucide-react'
import { Card, Button, ProgressBar, EmptyState } from '../../components/ui'
import { displayDay } from '../body/analytics/prepare'
import {
  keys,
  goalType,
  goalState,
  energyBasis,
  periodFor,
  type Span,
  kinds,
  categories,
  labels,
  unit,
  format,
  totals,
  type Metric,
  type Row,
  type Goals,
} from './presentation'
import { itemsOf, type Item } from './snapshot'
export function Dialog({
  title,
  children,
  busy,
  close,
}: {
  title: string
  children: ReactNode
  busy: boolean
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="food-heading">
        <h2>{title}</h2>
        <button className="food-icon" aria-label="Schließen" onClick={close} disabled={busy}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function DateBar({
  date,
  setDate,
  today,
  span = 'day',
}: {
  date: string
  today: string
  span?: Span
  setDate: (value: string) => void
}) {
  const { start, end } = periodFor(date, span, today)
  const move = (n: number) => setDate(periodFor(date, span, today, n).end)
  const caption =
    span === 'month'
      ? new Date(start + 'T12:00Z').toLocaleDateString('de-DE', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : displayDay(start).slice(0, 6) + ' – ' + displayDay(end)
  return (
    <div className="food-date">
      <button
        disabled={start <= '0001-01-01'}
        aria-label={
          span === 'day'
            ? 'Vorheriger Tag'
            : span === 'month'
              ? 'Vorheriger Monat'
              : 'Vorherige Woche'
        }
        onClick={() => move(-1)}
      >
        <ChevronLeft size={18} />
      </button>
      <label className={span === 'day' ? 'food-day' : 'food-period'}>
        {span !== 'day' && caption}
        <input
          aria-label="Datum"
          type="date"
          min="0001-01-01"
          max="9999-12-31"
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) setDate(e.target.value)
          }}
        />
      </label>
      <button
        disabled={end >= '9999-12-31'}
        aria-label={
          span === 'day' ? 'Nächster Tag' : span === 'month' ? 'Nächster Monat' : 'Nächste Woche'
        }
        onClick={() => move(1)}
      >
        <ChevronRight size={18} />
      </button>
      {(today < start || today > end) && <button onClick={() => setDate(today)}>Heute</button>}
    </div>
  )
}
export function Summary({
  data,
  metrics = keys,
  goals,
}: {
  data: ReturnType<typeof totals>
  metrics?: readonly Metric[]
  goals?: Goals | null
}) {
  return (
    <dl className="food-totals">
      {metrics.map((k) => {
        const { value, complete } = data[k],
          goal = goals?.[k],
          state = complete || k === 'sugar' ? goalState(k, value, goal) : undefined
        return (
          <div key={k} data-key={k} data-state={state}>
            <dt>{labels[k]}</dt>
            <dd>
              {value === null ? '—' : format(value) + ' ' + unit(k)}
              {value !== null && !complete && <small> · unvollständig</small>}
              {value !== null && goal != null && (
                <small>
                  {' '}
                  / {k === 'sugar' ? 'max. ' : goalType(k) === 'Mindestziel' ? 'min. ' : ''}
                  {format(goal)} {unit(k)}
                </small>
              )}
            </dd>
            {goal != null && goal > 0 && value != null && (
              <ProgressBar hideLabel label={labels[k]} max={goal} value={Math.min(goal, value)} />
            )}
            {state && <small className="food-state">{state}</small>}
          </div>
        )
      })}
    </dl>
  )
}
export function DayCards({
  items,
  goals,
  busy,
  drink,
}: {
  items: Item[]
  goals?: Goals | null
  busy: boolean
  drink: (ml: number) => void
}) {
  const [water, setWater] = useState('')
  const data = totals(items)
  return (
    <div className="food-overview">
      <Card>
        <Summary
          data={data}
          metrics={['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fibre']}
          goals={goals}
        />
      </Card>
      <Card>
        <Summary data={data} metrics={['ml']} goals={goals} />
        <div className="food-water">
          {[200, 250, 500].map((n) => (
            <Button variant="secondary" key={n} disabled={busy} onClick={() => drink(n)}>
              + {n} ml
            </Button>
          ))}
        </div>
        <form
          className="food-row"
          onSubmit={(e) => {
            e.preventDefault()
            drink(Number(water))
          }}
        >
          <input
            aria-label="Wassermenge in ml"
            placeholder="Wasser in ml"
            type="number"
            inputMode="decimal"
            min=".01"
            max="100000"
            step="any"
            value={water}
            required
            onChange={(e) => setWater(e.target.value)}
          />
          <Button variant="secondary" disabled={busy}>
            Eintragen
          </Button>
        </form>
      </Card>
    </div>
  )
}
export function Library({ rows, children }: { rows: Row[]; children: (row: Row) => ReactNode }) {
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('')
  const selected = rows
    .filter(
      (r) =>
        (!filter || (filter === 'favorite' ? r.favorite : r.kind === filter)) &&
        r.title.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, 'de'))
  return (
    <>
      <div className="food-filter">
        <input
          type="search"
          aria-label="Bibliothek durchsuchen"
          placeholder="Suchen"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Bibliothek filtern"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Alle</option>
          <option value="favorite">Favoriten</option>
          <option value="food">Lebensmittel</option>
          <option value="template">Mahlzeiten</option>
          <option value="recipe">Rezepte</option>
        </select>
      </div>
      {!selected.length && (
        <EmptyState>
          {rows.length ? 'Keine Treffer.' : 'Noch keine gespeicherten Einträge.'}
        </EmptyState>
      )}
      {selected.map((r) => (
        <div className="food-record" key={r.id}>
          {children(r)}
        </div>
      ))}
    </>
  )
}
export function RecordDetails({
  row,
  children,
  library = false,
}: {
  row: Row
  children: ReactNode
  library?: boolean
}) {
  const items = itemsOf(row),
    data = totals(items),
    energy = data.kcal,
    basis = library ? energyBasis(row.kind, items) : null,
    kcal = basis ? basis.value : energy.value
  return (
    <details className="food-details">
      <summary>
        <span>
          {row.title}
          <small>
            {library
              ? kinds[row.kind as keyof typeof kinds]
              : categories[row.category as keyof typeof categories]}
            {row.kind === 'estimate' ? ' · Geschätzt' : ''}
            {library && row.favorite && (
              <Star size={14} className="inline ml-2" aria-label="Favorit" />
            )}
          </small>
        </span>
        <span>
          {kcal === null ? '—' : format(kcal) + ' kcal'}
          {basis && kcal !== null && <small>{basis.label}</small>}
          {energy.value != null && !energy.complete && <small>unvollständig</small>}
        </span>
      </summary>
      <ul>
        {items.map((i, n) => (
          <li key={n}>
            {i.name} · {format(i.quantity)} {i.unit === 'portion' ? 'Portion' : i.unit}
            {i.preparation === 'raw' ? ' · Roh' : i.preparation === 'cooked' ? ' · Gekocht' : ''}
          </li>
        ))}
      </ul>
      {library && <small>Gespeicherte Portion</small>}
      <Summary data={data} />
      <div className="food-actions">{children}</div>
    </details>
  )
}
