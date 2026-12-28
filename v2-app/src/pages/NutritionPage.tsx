import { AmountRow } from '../features/dashboard/Elements'
import { GoalHistory } from '../features/goals/GoalHistory'
import { goalsOn, useGoalHistory } from '../features/goals/history'
import { PageHeader } from '../components/ui'
import { itemsOf, valuesOf, type Item } from '../features/nutrition/snapshot'
import { useContext } from 'react'
import { AuthContext } from '../features/auth/AuthContext'
import { createBodyService } from '../features/body/service'
import { representativeMeasurements } from '../features/body/analytics/prepare'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../features/auth/AuthContext'
import { useProfileTimezone } from '../features/auth/useProfileTimezone'
import { dayInZone, displayDay } from '../features/body/analytics/prepare'
import {
  amounts,
  nutrientKeys,
  nutrients,
  summarize,
  type Amounts,
} from '../features/nutrition/model'
import type { Database } from '../lib/database.types'
import { Button } from '../components/ui'

type Row = Database['public']['Tables']['nutrition_records']['Row']
const categories = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
  snack: 'Snacks',
  drink: 'Getränke',
}
const kinds = {
  meal: 'Mahlzeit',
  estimate: 'Geschätzte Mahlzeit',
  food: 'Lebensmittel',
  recipe: 'Rezept',
  template: 'Gespeicherte Mahlzeit',
}
const format = (n: number | null) =>
  n === null ? '–' : n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
const field = 'rounded border px-2 py-2 min-w-0 w-full'
type Goals = Database['public']['Tables']['nutrition_goals']['Row']
function Totals({ items, goals }: { items: Item[]; goals?: Goals | null }) {
  const values = items.map(valuesOf)
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {nutrientKeys.map((key) => {
        const total = summarize(values, key)
        return (
          <div key={key}>
            <dt>{nutrients[key]}</dt>
            <dd>
              {format(total.value)} {key === 'kcal' ? 'kcal' : 'g'}
              {goals?.[key] ? ' / ' + format(goals[key]) + (key === 'kcal' ? ' kcal' : ' g') : ''}
              {total.value !== null && !total.complete ? ' · unvollständig' : ''}
            </dd>
          </div>
        )
      })}
      <div>
        <dt>Flüssigkeit</dt>
        <dd>
          {items.length
            ? format(items.reduce((sum, i) => sum + (i.unit === 'ml' ? i.quantity : 0), 0))
            : '–'}{' '}
          ml {goals?.ml ? ' / ' + format(goals.ml) + ' ml' : ''}
        </dd>
      </div>
    </dl>
  )
}
export function NutritionSummary({ zone }: { zone?: string }) {
  const auth = useContext(AuthContext)
  return auth?.session && zone ? (
    <SummaryRows key={auth.session.user.id} owner={auth.session.user.id} zone={zone} />
  ) : null
}
function SummaryRows({ owner, zone }: { owner: string; zone: string }) {
  const { client } = useAuth()
  const [data, setData] = useState<Item[]>()
  const [goals, setGoals] = useState<Goals | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      const items: Item[] = []
      for (let offset = 0; ; offset += 200) {
        const result = await client
          .from('nutrition_records')
          .select('items')
          .eq('user_id', owner)
          .eq('local_date', dayInZone(new Date().toISOString(), zone))
          .in('kind', ['meal', 'estimate'])
          .order('id')
          .range(offset, offset + 199)
        if (result.error) throw result.error
        items.push(...result.data.flatMap((r) => r.items as unknown as Item[]))
        if (result.data.length < 200) break
      }
      const response = await client
        .from('nutrition_goals')
        .select('*')
        .eq('user_id', owner)
        .maybeSingle()
      if (response.error) throw response.error
      if (active) {
        setGoals(response.data)
        setData(items)
      }
    }
    void load().catch(() => {
      if (active) setFailed(true)
    })
    return () => {
      active = false
    }
  }, [client, owner, zone])
  return failed ? (
    <p role="alert">Tageswerte nicht verfügbar.</p>
  ) : data ? (
    <div className="dash-food">
      {nutrientKeys.map((key) => {
        const total = summarize(data.map(valuesOf), key)
        return (
          <AmountRow
            key={key}
            label={nutrients[key]}
            value={total.value}
            unit={key === 'kcal' ? 'kcal' : 'g'}
            goal={goals?.[key]}
            partial={total.value !== null && !total.complete}
          />
        )
      })}
      <AmountRow
        label="Flüssigkeit"
        value={
          data.some((i) => i.unit === 'ml')
            ? data.reduce((sum, i) => sum + (i.unit === 'ml' ? i.quantity : 0), 0)
            : null
        }
        unit="ml"
        goal={goals?.ml}
      />
    </div>
  ) : (
    <p>Tageswerte werden geladen …</p>
  )
}
export function NutritionPage() {
  const { session } = useAuth()
  const zone = useProfileTimezone()
  return session && zone ? (
    <Diary key={session.user.id} owner={session.user.id} zone={zone} />
  ) : (
    <p>Ernährung wird geladen …</p>
  )
}
function Diary({ owner, zone }: { owner: string; zone: string }) {
  const { client } = useAuth()
  const [date, setDate] = useState(() => dayInZone(new Date().toISOString(), zone))
  const [rows, setRows] = useState<Row[]>()
  const [refresh, reload] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [kind, setKind] = useState('meal'),
    [category, setCategory] = useState('breakfast'),
    [title, setTitle] = useState('')
  const [items, setItems] = useState<Item[]>([]),
    [editing, setEditing] = useState<Row>(),
    [search, setSearch] = useState('')
  const [water, setWater] = useState('250'),
    [span, setSpan] = useState('day')
  useEffect(() => {
    let active = true
    async function load() {
      const all: Row[] = []
      for (let offset = 0; ; offset += 200) {
        const q = await client
          .from('nutrition_records')
          .select('*')
          .eq('user_id', owner)
          .order('id')
          .range(offset, offset + 199)
        if (q.error) throw q.error
        all.push(...q.data)
        if (q.data.length < 200) break
      }
      if (active) setRows(all)
    }
    void load().catch(() => {
      if (active) setError('Tagebuch konnte nicht geladen werden.')
    })
    return () => {
      active = false
    }
  }, [client, owner, refresh])
  async function write(fn: (token: string) => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { data } = await client.auth.getSession()
      if (data.session?.user.id !== owner) throw Error()
      await fn('Bearer ' + data.session.access_token)
    } catch {
      setError('Änderung fehlgeschlagen. Bitte aktuellen Stand prüfen.')
    } finally {
      setBusy(false)
      setRows(undefined)
      reload((v) => v + 1)
    }
  }
  const [goals, setGoals] = useState<
    Database['public']['Tables']['nutrition_goals']['Row'] | null
  >()
  const goalHistory = useGoalHistory('nutrition_goals', goals)
  const [weights, setWeights] = useState<Record<string, number>>({})
  useEffect(() => {
    let active = true
    void client
      .from('nutrition_goals')
      .select('*')
      .eq('user_id', owner)
      .maybeSingle()
      .then(({ data, error }) => {
        if (active) {
          if (error) setError('Ziele konnten nicht geladen werden.')
          else setGoals(data)
        }
      })
    void createBodyService(client, owner)
      .load()
      .then((snapshot) => {
        if (active)
          setWeights(
            Object.fromEntries(
              representativeMeasurements(snapshot.versions, zone).map((m) => [
                dayInZone(m.measured_at, zone),
                m.body_measurement_values.find((v) => v.metric_code === 'weight')!.value,
              ]),
            ),
          )
      })
      .catch(() => {
        if (active) setError('Gewichtsverlauf nicht verfügbar.')
      })
    return () => {
      active = false
    }
  }, [client, owner, zone, refresh])
  const [products, setProducts] = useState<
    { code: string; product_name: string; nutriments: Record<string, number> }[]
  >([])
  const [productQuery, setProductQuery] = useState(''),
    [nextSearch, setNextSearch] = useState(0)
  async function searchProducts() {
    if (Date.now() < nextSearch) {
      setError('Bitte kurz bis zur nächsten Suche warten.')
      return
    }
    setNextSearch(Date.now() + 6100)
    setProducts([])
    setError('')
    try {
      const params = new URLSearchParams({
        search_terms: productQuery,
        search_simple: '1',
        action: 'process',
        json: '1',
        page_size: '12',
        fields: 'code,product_name,nutriments',
      })
      const res = await fetch('https://world.openfoodfacts.org/cgi/search.pl?' + params, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) throw Error()
      const list = (await res.json()).products.filter(
        (p: { code?: string; product_name?: string; nutriments?: object }) =>
          /^[0-9]{4,24}$/.test(p.code ?? '') && typeof p.product_name === 'string' && p.nutriments,
      )
      setProducts(list)
      if (!list.length) setError('Keine Produkte gefunden.')
    } catch {
      setError('Produktsuche nicht verfügbar. Manuelle Eingabe möglich.')
    }
  }
  function clear() {
    setEditing(undefined)
    setTitle('')
    setItems([])
    setKind('meal')
  }
  function save(list: Item[], name: string, type: string, cat: string, row?: Row) {
    return write(async (token) => {
      const fields = { title: name.trim(), items: list, category: cat, local_date: date }
      const q = row
        ? client
            .from('nutrition_records')
            .update({ ...fields, revision: crypto.randomUUID() })
            .eq('id', row.id)
            .eq('revision', row.revision)
        : client
            .from('nutrition_records')
            .insert({ ...fields, id: crypto.randomUUID(), kind: type, timezone: zone })
      const result = await q.setHeader('Authorization', token).select('id').single()
      if (result.error) throw result.error
      clear()
    })
  }
  function addItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const estimate = kind === 'estimate'
    const item: Item = {
      ...amounts((k) => (f.get(k) === '' ? null : Number(f.get(k)))),
      name: String(f.get('name')).trim(),
      unit: estimate ? 'portion' : (f.get('unit') as Item['unit']),
      quantity: estimate ? 1 : Number(f.get('quantity')),
      preparation: String(f.get('preparation') ?? 'unspecified'),
    }
    setItems((old) => (estimate ? [item] : [...old, item]))
    if (!title) setTitle(item.name)
    e.currentTarget.reset()
  }
  function drink(ml: number) {
    if (ml > 0 && ml <= 100000)
      void save(
        [
          {
            ...amounts(() => 0),
            quantity: ml,
            unit: 'ml',
            name: 'Wasser',
            preparation: 'unspecified',
          },
        ],
        'Wasser',
        'meal',
        'drink',
      )
  }
  const daily = (rows ?? []).filter((r) => ['meal', 'estimate'].includes(r.kind))
  const today = daily.filter((r) => r.local_date === date)
  const library = (rows ?? []).filter((r) => !['meal', 'estimate'].includes(r.kind))
  const start = new Date(date + 'T12:00:00Z')
  if (span === 'week') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
  if (span === 'month') start.setUTCDate(1)
  const days: string[] = []
  for (
    let d = new Date(start);
    d.toISOString().slice(0, 10) <= date;
    d.setUTCDate(d.getUTCDate() + 1)
  )
    days.push(d.toISOString().slice(0, 10))
  return (
    <div className="nutrition min-w-0 space-y-5">
      <PageHeader title="Ernährung" />
      <label>
        Datum{' '}
        <input
          type="date"
          value={date}
          onChange={(e) => {
            if (e.target.value) setDate(e.target.value)
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {!rows ? (
        <p role="status">Tagebuch wird geladen …</p>
      ) : (
        <Totals
          items={today.flatMap(itemsOf)}
          goals={
            goalHistory && !goalHistory.failed ? goalsOn(goals, goalHistory.rows, date, zone) : null
          }
        />
      )}
      <section>
        <h2>Wasser</h2>
        <div className="flex flex-wrap gap-2">
          {[200, 250, 500].map((n) => (
            <Button key={n} disabled={busy} onClick={() => drink(n)}>
              {n} ml
            </Button>
          ))}
          <input
            aria-label="Wassermenge in ml"
            type="number"
            className="w-24"
            value={water}
            onChange={(e) => setWater(e.target.value)}
          />
          <Button
            disabled={busy || !(Number(water) > 0 && Number(water) <= 100000)}
            onClick={() => drink(Number(water))}
          >
            Eintragen
          </Button>
        </div>
      </section>
      <section>
        <h2>Tagebuch</h2>
        {rows && !today.length && <p>Noch keine Mahlzeiten.</p>}
        {today.map((r) => (
          <details key={r.id}>
            <summary className="py-2">
              {categories[r.category as keyof typeof categories]} · {r.title}
              {r.kind === 'estimate' ? ' · Geschätzt' : ''}
            </summary>
            <Totals items={itemsOf(r)} />
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  setEditing(r)
                  setItems(itemsOf(r))
                  setKind(r.kind)
                  setTitle(r.title)
                  setCategory(r.category)
                }}
              >
                Bearbeiten
              </Button>
              <Button
                onClick={() => {
                  setEditing(undefined)
                  setItems(itemsOf(r))
                  setKind(r.kind)
                  setTitle(r.title)
                  setCategory(r.category)
                }}
              >
                Kopieren
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  if (confirm('Eintrag löschen?'))
                    void write(async (token) => {
                      const q = await client
                        .from('nutrition_records')
                        .delete()
                        .eq('id', r.id)
                        .eq('revision', r.revision)
                        .setHeader('Authorization', token)
                        .select('id')
                        .single()
                      if (q.error) throw q.error
                    })
                }}
              >
                Löschen
              </Button>
            </div>
          </details>
        ))}
      </section>
      <section className="space-y-3">
        <h2>{editing ? 'Eintrag bearbeiten' : 'Erfassen'}</h2>
        <select
          aria-label="Eintragsart"
          value={kind}
          disabled={!!editing}
          onChange={(e) => {
            setKind(e.target.value)
            setItems([])
          }}
        >
          {Object.entries(kinds).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
        <form onSubmit={addItem} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <label>
            Bezeichnung
            <input name="name" required maxLength={120} className={field} />
          </label>
          {kind !== 'estimate' && (
            <>
              <label>
                Menge
                <input
                  className={field}
                  name="quantity"
                  type="number"
                  required
                  min=".01"
                  max="100000"
                  step=".01"
                  defaultValue="100"
                />
              </label>
              <label>
                Einheit
                <select className={field} name="unit">
                  <option>g</option>
                  <option>ml</option>
                </select>
              </label>
              <label>
                Zustand
                <select name="preparation" className={field}>
                  <option value="unspecified">Ohne Angabe</option>
                  <option value="raw">Roh</option>
                  <option value="cooked">Gekocht</option>
                </select>
              </label>
            </>
          )}
          <p className="col-span-full">
            {kind === 'estimate' ? 'Geschätzte Gesamtwerte' : 'Werte je 100 g / ml'}
          </p>
          {nutrientKeys.map((k) => (
            <label key={k}>
              {nutrients[k]} ({k === 'kcal' ? 'kcal' : 'g'})
              <input
                name={k}
                className={field}
                type="number"
                min="0"
                max="100000"
                step="any"
                required={kind === 'estimate'}
              />
            </label>
          ))}
          <Button>In Vorschau übernehmen</Button>
        </form>
        {kind === 'estimate' && (
          <details>
            <summary>KI-Text einfügen</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const lines = String(new FormData(e.currentTarget).get('estimate'))
                  .trim()
                  .split(/\r?\n/)
                const name = lines.shift()?.trim()
                const parsed = new Map(
                  lines.map((line) => line.split(':').map((v) => v.trim())) as [string, string][],
                )
                const values = amounts((k) => {
                  const v = parsed.get(nutrients[k])
                  return v && /^\d+(?:[.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : null
                })
                if (
                  !name ||
                  name.length > 120 ||
                  lines.length !== 6 ||
                  Object.values(values).some((v) => v === null || v > 100000)
                ) {
                  setError('Bezeichnung und sechs Zahlen wie im Beispiel einfügen.')
                  return
                }
                setItems([
                  { ...values, name, quantity: 1, unit: 'portion', preparation: 'unspecified' },
                ])
                setTitle(name)
                setError('')
              }}
            >
              <textarea
                className={field}
                name="estimate"
                aria-label="KI-Text"
                placeholder={
                  'Bezeichnung\nKalorien: 520\nProtein: 24\nKohlenhydrate: 64\nFett: 18\nZucker: 6\nBallaststoffe: 7'
                }
              />
              <Button>Werte prüfen</Button>
            </form>
          </details>
        )}
        {items.length > 0 && (
          <>
            <h3>Vorschau</h3>
            {items.map((i, n) => (
              <div key={n}>
                {i.name} ·{' '}
                <input
                  aria-label={`Menge für ${i.name}`}
                  className="w-24"
                  type="number"
                  min=".01"
                  max="100000"
                  step=".01"
                  disabled={i.unit === 'portion'}
                  value={i.quantity}
                  onChange={(e) => {
                    const quantity = Number(e.target.value)
                    if (quantity > 0 && quantity <= 100000)
                      setItems((old) =>
                        old.map((v, index) => (index === n ? { ...v, quantity } : v)),
                      )
                  }}
                />{' '}
                {i.unit === 'portion' ? (
                  'Portion'
                ) : (
                  <select
                    aria-label={`Bezugsgröße für ${i.name}`}
                    value={i.unit}
                    onChange={(e) =>
                      setItems((old) =>
                        old.map((v, index) =>
                          index === n ? { ...v, unit: e.target.value as 'g' | 'ml' } : v,
                        ),
                      )
                    }
                  >
                    <option>g</option>
                    <option>ml</option>
                  </select>
                )}{' '}
                {i.externalCode && (
                  <a
                    href={`https://world.openfoodfacts.org/product/${i.externalCode}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Food Facts
                  </a>
                )}
                <button onClick={() => setItems(items.filter((_, index) => index !== n))}>
                  Entfernen
                </button>
              </div>
            ))}
            <Totals items={items} />
            <label>
              Titel
              <input
                className={field}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <select
              aria-label="Mahlzeit"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {Object.entries(categories).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
            <Button
              disabled={busy || !title.trim()}
              onClick={() => void save(items, title, kind, category, editing)}
            >
              Bestätigen und speichern
            </Button>
            <Button onClick={clear}>Verwerfen</Button>
          </>
        )}
      </section>
      <section>
        <h2>Produktsuche</h2>
        <label>
          Produktname
          <input
            className={field}
            value={productQuery}
            onChange={(e) => setProductQuery(e.target.value)}
          />
        </label>
        <Button
          disabled={productQuery.trim().length < 2 || kind === 'estimate'}
          onClick={() => void searchProducts()}
        >
          Bei Open Food Facts suchen
        </Button>
        <a href="https://world.openfoodfacts.org/data" target="_blank" rel="noreferrer">
          Open Food Facts · ODbL
        </a>
        {products.map((p) => (
          <button
            key={p.code}
            onClick={() => {
              const mapping = {
                kcal: 'energy-kcal',
                protein: 'proteins',
                carbs: 'carbohydrates',
                fat: 'fat',
                sugar: 'sugars',
                fibre: 'fiber',
              }
              const item: Item = {
                ...amounts((k) => {
                  const n = p.nutriments[mapping[k] + '_100g']
                  return Number.isFinite(n) && n >= 0 ? n : null
                }),
                externalCode: p.code,
                importedAt: new Date().toISOString(),
                name: p.product_name.slice(0, 120),
                quantity: 100,
                unit: 'g',
                preparation: 'unspecified',
              }
              setItems((old) => [...old, item])
              if (!title) setTitle(item.name)
              setProducts([])
            }}
          >
            {p.product_name}
          </button>
        ))}
        <h2>Meine Bibliothek</h2>
        <input
          placeholder="Suchen"
          aria-label="Bibliothek durchsuchen"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {library
          .filter((r) => r.title.toLowerCase().includes(search.toLowerCase()))
          .sort((a, b) => Number(b.favorite) - Number(a.favorite))
          .map((r) => (
            <div key={r.id}>
              <button
                onClick={() => {
                  if (kind === 'estimate') return
                  setItems((old) => [...old, ...itemsOf(r)])
                  if (!title) setTitle(r.title)
                }}
              >
                {r.title} hinzufügen
              </button>{' '}
              <button
                aria-pressed={r.favorite}
                disabled={busy}
                onClick={() =>
                  void write(async (token) => {
                    const q = await client
                      .from('nutrition_records')
                      .update({ favorite: !r.favorite, revision: crypto.randomUUID() })
                      .eq('id', r.id)
                      .eq('revision', r.revision)
                      .setHeader('Authorization', token)
                      .select('id')
                      .single()
                    if (q.error) throw q.error
                  })
                }
              >
                Favorit
              </button>
            </div>
          ))}
      </section>
      <section>
        <details>
          <summary>Tagesziele</summary>
          {goals !== undefined && (
            <form
              key={refresh}
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                const fields = Object.fromEntries(
                  [...nutrientKeys, 'ml'].map((k) => [
                    k,
                    f.get(k) === '' ? null : Number(f.get(k)),
                  ]),
                ) as Amounts & { ml: number | null }
                void write(async (token) => {
                  let q
                  if (goals) {
                    let update = client.from('nutrition_goals').update(fields).eq('user_id', owner)
                    for (const key of [...nutrientKeys, 'ml'] as const) {
                      const old = goals[key]
                      update = old === null ? update.is(key, null) : update.eq(key, old)
                    }
                    q = update
                  } else q = client.from('nutrition_goals').insert(fields)
                  const r = await q.setHeader('Authorization', token).select('user_id').single()
                  if (r.error) throw r.error
                })
              }}
              className="grid grid-cols-2 gap-2"
            >
              {([...nutrientKeys, 'ml'] as const).map((k) => (
                <label key={k}>
                  {k === 'ml' ? 'Flüssigkeit (ml)' : nutrients[k]}
                  <input
                    name={k}
                    type="number"
                    step="any"
                    min=".01"
                    className={field}
                    defaultValue={goals?.[k] ?? ''}
                  />
                </label>
              ))}
              <Button disabled={busy}>Ziele speichern</Button>
            </form>
          )}
        </details>
        <GoalHistory result={goalHistory} />
        <h2>Verlauf</h2>
        <select aria-label="Zeitraum" value={span} onChange={(e) => setSpan(e.target.value)}>
          <option value="day">Tag</option>
          <option value="week">Woche</option>
          <option value="month">Monat</option>
        </select>
        {days.map((d) => (
          <div key={d}>
            <h3>
              {displayDay(d)} · Gewicht {format(weights[d] ?? null)} kg
            </h3>
            <Totals items={daily.filter((r) => r.local_date === d).flatMap(itemsOf)} />
          </div>
        ))}
      </section>
    </div>
  )
}
