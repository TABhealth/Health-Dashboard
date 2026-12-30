import { useState, useRef, type FormEvent } from 'react'
import { Button, ErrorState } from '../../components/ui'
import { amounts, nutrientKeys, nutrients } from './model'
import { itemsOf, type Item } from './snapshot'
import { categories, kinds, totals, type Row } from './presentation'
import { Summary, Library } from './Views'

const field = 'w-full'
export type Draft = { row?: Row; copy?: Row; library?: boolean }
export function Editor({
  draft,
  library,
  date,
  setDate,
  save,
  busy,
  nextSearchRef,
}: {
  draft: Draft
  library: Row[]
  date: string
  setDate: (date: string) => void
  busy: boolean
  nextSearchRef: { current: number }
  save: (list: Item[], name: string, kind: string, category: string, row?: Row) => void
}) {
  const { row, copy } = draft
  const initial = row ?? copy
  const [kind, setKind] = useState(
    row?.kind ?? (draft.library ? 'food' : copy?.kind === 'estimate' ? 'estimate' : 'meal'),
  )
  const [category, setCategory] = useState(initial?.category ?? 'breakfast'),
    [title, setTitle] = useState(initial?.title ?? '')
  const [items, setItems] = useState<Item[]>(initial ? itemsOf(initial) : [])
  const [error, setError] = useState(''),
    [mode, setMode] = useState(
      initial ? 'preview' : !draft.library && library.length ? 'saved' : 'manual',
    )
  const [index, setIndex] = useState<number>()
  const item = index == null ? undefined : items[index]
  const [searching, setSearching] = useState(false)
  const request = useRef(0)
  const [products, setProducts] = useState<
    { code: string; product_name: string; nutriments: Record<string, number> }[]
  >([])
  const [productQuery, setProductQuery] = useState('')
  async function searchProducts() {
    if (Date.now() < nextSearchRef.current) {
      setError('Bitte kurz bis zur nächsten Suche warten.')
      return
    }
    nextSearchRef.current = Date.now() + 6100
    const id = ++request.current
    setSearching(true)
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
          /^[0-9]{4,24}$/.test(p.code ?? '') &&
          typeof p.product_name === 'string' &&
          p.product_name.trim() &&
          p.nutriments,
      )
      if (request.current !== id) return
      setProducts(list)
      if (!list.length) setError('Keine Produkte gefunden.')
    } catch {
      if (request.current === id)
        setError('Produktsuche nicht verfügbar. Manuelle Eingabe möglich.')
    } finally {
      if (request.current === id) setSearching(false)
    }
  }

  function addItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const estimate = kind === 'estimate'
    const entry: Item = {
      ...item,
      ...amounts((k) => (f.get(k) === '' ? null : Number(f.get(k)))),
      name: String(f.get('name')).trim(),
      unit: estimate ? 'portion' : (f.get('unit') as Item['unit']),
      quantity: estimate ? 1 : Number(f.get('quantity')),
      preparation: String(f.get('preparation') ?? 'unspecified'),
    }
    if (!entry.name) {
      setError('Bitte eine Bezeichnung eingeben.')
      return
    }
    setItems(
      estimate
        ? [entry]
        : index == null
          ? [...items, entry]
          : items.map((v, j) => (j === index ? entry : v)),
    )
    if (!title || title === item?.name) setTitle(entry.name)
    setIndex(undefined)
    setError('')
    setMode('preview')
  }

  const choose = (value: string) => {
    setError('')
    setIndex(undefined)
    if (value === 'estimate' && kind !== 'estimate') {
      if (items.length && !confirm('Vorschau durch eine Schätzung ersetzen?')) return
      setItems([])
      setTitle('')
      setKind('estimate')
    } else if (value !== 'estimate' && value !== 'preview' && kind === 'estimate') {
      if (items.length && !confirm('Schätzung verwerfen?')) return
      setItems([])
      setTitle('')
      setKind('meal')
    }
    setMode(value)
  }
  const modes = [
    ['saved', 'Gespeichert'],
    ['product', 'Produktsuche'],
    ['manual', 'Manuell'],
    ['estimate', 'Schätzung'],
  ]
  return (
    <fieldset disabled={busy} className="food-stack">
      {draft.library && !row && (
        <label>
          Eintragsart
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {['food', 'template', 'recipe'].map((k) => (
              <option key={k} value={k}>
                {kinds[k as keyof typeof kinds]}
              </option>
            ))}
          </select>
        </label>
      )}
      {!draft.library && (
        <div className="food-pair">
          <label>
            Datum
            <input
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value)
              }}
            />
          </label>
          <label>
            Mahlzeit
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(categories).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && <ErrorState>{error}</ErrorState>}
      {mode !== 'preview' && index == null && !(row && row.kind === 'estimate') && (
        <div className="food-modes">
          {modes
            .filter(([id]) => id !== 'estimate' || (!draft.library && !row))
            .map(([id, label]) => (
              <button
                type="button"
                className="food-tab"
                key={id}
                aria-pressed={mode === id}
                onClick={() => choose(id)}
              >
                {label}
              </button>
            ))}
        </div>
      )}
      {mode === 'saved' && (
        <Library rows={library}>
          {(r) => (
            <button
              className="food-choice"
              onClick={() => {
                setItems([...items, ...itemsOf(r)])
                if (!title) {
                  setTitle(r.title)
                  setCategory(r.category)
                }
                setMode('preview')
              }}
            >
              {r.title}
              <small>{kinds[r.kind as keyof typeof kinds]} · Hinzufügen</small>
            </button>
          )}
        </Library>
      )}
      {mode === 'product' && (
        <div className="food-stack">
          <label>
            Produktname
            <input
              className={field}
              value={productQuery}
              onChange={(e) => {
                setProductQuery(e.target.value)
                setProducts([])
                request.current++
                setSearching(false)
              }}
            />
          </label>
          <Button
            disabled={searching || productQuery.trim().length < 2 || kind === 'estimate'}
            onClick={() => void searchProducts()}
          >
            {searching ? 'Suche …' : 'Bei Open Food Facts suchen'}
          </Button>
          <a href="https://world.openfoodfacts.org/data" target="_blank" rel="noreferrer">
            Open Food Facts · ODbL
          </a>
          {products.map((p) => (
            <button
              className="food-choice"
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
                    return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : null
                  }),
                  externalCode: p.code,
                  importedAt: new Date().toISOString(),
                  name: p.product_name.trim().slice(0, 120),
                  quantity: 100,
                  unit: 'g',
                  preparation: 'unspecified',
                }
                setItems((old) => [...old, item])
                if (!title) setTitle(item.name)
                setProducts([])
                setError('')
                setMode('preview')
              }}
            >
              {p.product_name}
            </button>
          ))}
        </div>
      )}
      {(mode === 'manual' || mode === 'estimate') && (
        <>
          {' '}
          <form key={kind} onSubmit={addItem} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label>
              Bezeichnung
              <input
                name="name"
                defaultValue={item?.name}
                required
                maxLength={120}
                className={field}
              />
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
                    defaultValue={item?.quantity ?? 100}
                  />
                </label>
                <label>
                  Einheit
                  <select className={field} name="unit" defaultValue={item?.unit}>
                    <option>g</option>
                    <option>ml</option>
                  </select>
                </label>
                <label>
                  Zustand
                  <select name="preparation" defaultValue={item?.preparation} className={field}>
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
                  defaultValue={item?.[k] ?? ''}
                  className={field}
                  type="number"
                  min="0"
                  max="100000"
                  step="any"
                  required={kind === 'estimate'}
                />
              </label>
            ))}
            <Button className="col-span-full">In Vorschau übernehmen</Button>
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
                  setIndex(undefined)
                  setMode('preview')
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
        </>
      )}
      {mode !== 'preview' && items.length > 0 && (
        <Button variant="secondary" onClick={() => choose('preview')}>
          Zurück zur Vorschau
        </Button>
      )}
      {mode === 'preview' && (
        <>
          <h3>Vorschau</h3>
          <label>
            Titel
            <input maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {items.map((i, n) => (
            <div key={n} className="food-item">
              <span>
                {i.name}
                {i.preparation === 'raw'
                  ? ' · Roh'
                  : i.preparation === 'cooked'
                    ? ' · Gekocht'
                    : ''}
                {i.externalCode && (
                  <a
                    href={'https://world.openfoodfacts.org/product/' + i.externalCode}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {' '}
                    · Open Food Facts
                  </a>
                )}
              </span>
              <div className="food-row">
                {i.unit === 'portion' ? (
                  '1 Portion'
                ) : (
                  <>
                    <input
                      type="number"
                      step="any"
                      min=".01"
                      max="100000"
                      aria-label={'Menge für ' + i.name}
                      value={i.quantity || ''}
                      onChange={(e) => {
                        const quantity = Number(e.target.value)
                        setItems(items.map((v, j) => (j === n ? { ...v, quantity } : v)))
                      }}
                    />
                    <select
                      aria-label={'Bezugsgröße für ' + i.name}
                      value={i.unit}
                      onChange={(e) =>
                        setItems(
                          items.map((v, j) =>
                            j === n ? { ...v, unit: e.target.value as 'g' | 'ml' } : v,
                          ),
                        )
                      }
                    >
                      <option>g</option>
                      <option>ml</option>
                    </select>
                  </>
                )}
                <button
                  className="food-link"
                  onClick={() => {
                    setIndex(n)
                    setMode(kind === 'estimate' ? 'estimate' : 'manual')
                  }}
                >
                  Bearbeiten
                </button>
                <button
                  className="food-link"
                  onClick={() => {
                    setItems(items.filter((_, j) => j !== n))
                    if (items.length === 1) {
                      setTitle('')
                      setMode(kind === 'estimate' ? 'estimate' : 'manual')
                    }
                  }}
                >
                  Entfernen
                </button>
              </div>
            </div>
          ))}
          {items.every((i) => i.quantity >= 0.01 && i.quantity <= 100000) && items.length <= 100 ? (
            <Summary data={totals(items)} />
          ) : (
            <ErrorState>Mengen und Anzahl prüfen (max. 100 Positionen).</ErrorState>
          )}
          {kind !== 'estimate' && (
            <Button variant="secondary" onClick={() => choose(library.length ? 'saved' : 'manual')}>
              Weitere Zutat
            </Button>
          )}
          <Button
            disabled={
              !title.trim() ||
              items.length === 0 ||
              items.length > 100 ||
              items.some((i) => !(i.quantity >= 0.01 && i.quantity <= 100000))
            }
            onClick={() => save(items, title, kind, category, row)}
          >
            {busy ? 'Speichert …' : 'Bestätigen und speichern'}
          </Button>
        </>
      )}
    </fieldset>
  )
}
