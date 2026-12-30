import { AmountRow } from '../features/dashboard/Elements'
import { GoalHistory } from '../features/goals/GoalHistory'
import { goalsOn, useGoalHistory } from '../features/goals/history'
import {
  Button,
  PageHeader,
  Card,
  ModuleTabs,
  ErrorState,
  EmptyState,
  LoadingState,
} from '../components/ui'
import { itemsOf, valuesOf, type Item } from '../features/nutrition/snapshot'
import { AuthContext, useAuth } from '../features/auth/AuthContext'
import { createBodyService } from '../features/body/service'
import { representativeMeasurements } from '../features/body/analytics/prepare'
import { useContext, useEffect, useState, useRef } from 'react'
import { useProfileTimezone } from '../features/auth/useProfileTimezone'
import { dayInZone } from '../features/body/analytics/prepare'
import {
  amounts,
  nutrientKeys,
  nutrients,
  summarize,
  type Amounts,
} from '../features/nutrition/model'

import '../features/nutrition/nutrition.css'
import { Star, Plus } from 'lucide-react'
import {
  categories,
  goalType,
  unit,
  type Row,
  type Goals,
} from '../features/nutrition/presentation'
import { Analysis } from '../features/nutrition/Analysis'
import { Editor, type Draft } from '../features/nutrition/Editor'
import { DateBar, Library, Dialog, DayCards, RecordDetails } from '../features/nutrition/Views'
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
  const [tab, setTab] = useState('Tagebuch')
  const [date, setDate] = useState(() => dayInZone(new Date().toISOString(), zone))
  const [rows, setRows] = useState<Row[]>()
  const [refresh, reload] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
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
  const saving = useRef(false)
  async function write(fn: (token: string) => Promise<void>) {
    if (busy || saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const { data } = await client.auth.getSession()
      if (data.session?.user.id !== owner) throw Error()
      await fn('Bearer ' + data.session.access_token)
    } catch {
      setError('Änderung fehlgeschlagen. Bitte aktuellen Stand prüfen.')
    } finally {
      saving.current = false
      setBusy(false)
      setRows(undefined)
      reload((v) => v + 1)
    }
  }
  const [goals, setGoals] = useState<Goals | null>()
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
    return () => {
      active = false
    }
  }, [client, owner, refresh])
  useEffect(() => {
    let active = true
    if (tab !== 'Analyse') return
    void createBodyService(client, owner)
      .load()
      .then((snapshot) => {
        if (active)
          setWeights(
            Object.fromEntries(
              representativeMeasurements(snapshot.versions, zone)
                .filter((m) =>
                  m.body_measurement_values.some(
                    (v) => v.metric_code === 'weight' && v.value_kind === 'measured',
                  ),
                )
                .map((m) => [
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
  }, [client, owner, zone, tab])
  function save(list: Item[], name: string, type: string, cat: string, row?: Row) {
    return write(async (token) => {
      const fields = {
        title: name.trim(),
        items: list,
        category: cat,
        local_date: draft?.library && row ? row.local_date : draft ? entryDate : date,
      }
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
      if (draft) {
        setDraft(undefined)
        if (!draft.library) {
          setDate(entryDate)
          setTab('Tagebuch')
        }
      }
    })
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
  const goalFor = (day: string) =>
    goalHistory && !goalHistory.failed ? goalsOn(goals, goalHistory.rows, day, zone) : null
  const [draft, setDraft] = useState<Draft>()
  const [goalDialog, setGoalDialog] = useState(false)
  const [entryDate, setEntryDate] = useState(date)
  const nextSearchRef = useRef(0)
  function open(value: Draft) {
    setError('')
    setEntryDate(date)
    setDraft(value)
  }
  function actions(r: Row, isLibrary: boolean) {
    return (
      <>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => open({ row: r, library: isLibrary })}
        >
          Bearbeiten
        </Button>
        {!isLibrary && (
          <Button variant="secondary" disabled={busy} onClick={() => open({ copy: r })}>
            Kopieren
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            if (confirm('„' + r.title + '“ löschen?'))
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
      </>
    )
  }
  function toggleFavorite(r: Row) {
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
  const dateBar = (
    <DateBar date={date} setDate={setDate} today={dayInZone(new Date().toISOString(), zone)} />
  )
  const notice = error && <ErrorState>{error}</ErrorState>
  return (
    <div className="food-page">
      <div className="food-heading">
        <PageHeader title="Ernährung" />
        <div className="food-actions">
          <Button
            variant="secondary"
            disabled={busy || goals === undefined}
            onClick={() => {
              setError('')
              setGoalDialog(true)
            }}
          >
            Tagesziele
          </Button>
          <Button disabled={busy || !rows} onClick={() => open({})}>
            <Plus size={18} aria-hidden />
            Eintrag erfassen
          </Button>
        </div>
      </div>
      <ModuleTabs label="Ernährung">
        {['Tagebuch', 'Bibliothek', 'Analyse'].map((t) => (
          <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </ModuleTabs>
      {!draft && !goalDialog && notice}
      {!rows ? (
        error ? (
          <Button
            variant="secondary"
            onClick={() => {
              setError('')
              reload((v) => v + 1)
            }}
          >
            Erneut laden
          </Button>
        ) : (
          <LoadingState />
        )
      ) : tab === 'Tagebuch' ? (
        <>
          {dateBar}
          <DayCards
            items={today.flatMap(itemsOf)}
            goals={goalFor(date)}
            busy={busy}
            drink={drink}
          />
          <Card>
            <h2>Mahlzeiten</h2>
            {!today.length && <EmptyState>Noch keine Mahlzeiten.</EmptyState>}
            {Object.keys(categories).flatMap((cat) =>
              today
                .filter((r) => r.category === cat)
                .map((r) => (
                  <RecordDetails key={r.id} row={r}>
                    {actions(r, false)}
                  </RecordDetails>
                )),
            )}
          </Card>
        </>
      ) : tab === 'Bibliothek' ? (
        <Card>
          <div className="food-heading">
            <h2>Meine Bibliothek</h2>
            <Button variant="secondary" onClick={() => open({ library: true })}>
              <Plus size={16} />
              Neu
            </Button>
          </div>
          <Library rows={library}>
            {(r) => (
              <>
                <RecordDetails row={r} library>
                  {actions(r, true)}
                </RecordDetails>
                <button
                  className="food-icon"
                  disabled={busy}
                  aria-label={'Favorit ' + r.title}
                  aria-pressed={r.favorite}
                  onClick={() => toggleFavorite(r)}
                >
                  <Star size={18} fill={r.favorite ? 'currentColor' : 'none'} />
                </button>
                <button
                  className="food-icon"
                  disabled={busy}
                  aria-label={r.title + ' ins Tagebuch übernehmen'}
                  title="Ins Tagebuch übernehmen"
                  onClick={() => open({ copy: r })}
                >
                  <Plus size={20} />
                </button>
              </>
            )}
          </Library>
        </Card>
      ) : (
        <>
          <Analysis
            today={dayInZone(new Date().toISOString(), zone)}
            setDate={setDate}
            date={date}
            rows={daily}
            weights={weights}
            goalFor={goalFor}
          />
        </>
      )}
      {draft && (
        <Dialog
          title={
            draft.row
              ? 'Eintrag bearbeiten'
              : draft.library
                ? 'Bibliothekseintrag'
                : 'Eintrag erfassen'
          }
          busy={busy}
          close={() => setDraft(undefined)}
        >
          {notice}
          <Editor
            draft={draft}
            library={library}
            date={entryDate}
            setDate={setEntryDate}
            busy={busy}
            nextSearchRef={nextSearchRef}
            save={save}
          />
        </Dialog>
      )}
      {goalDialog && (
        <Dialog title="Tagesziele" busy={busy} close={() => setGoalDialog(false)}>
          {notice}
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
                  setGoalDialog(false)
                  setGoals(undefined)
                })
              }}
              className="grid grid-cols-2 gap-2"
            >
              {([...nutrientKeys, 'ml'] as const).map((k) => (
                <label key={k}>
                  {k === 'ml' ? 'Flüssigkeit (ml)' : nutrients[k] + ' (' + unit(k) + ')'}
                  {goalType(k) !== 'Ziel' && <small> · {goalType(k)}</small>}
                  <input
                    name={k}
                    type="number"
                    step="any"
                    min=".01"
                    max={k === 'kcal' || k === 'ml' ? 100000 : 10000}
                    defaultValue={goals?.[k] ?? ''}
                  />
                </label>
              ))}
              <Button disabled={busy}>Ziele speichern</Button>
            </form>
          )}

          <GoalHistory result={goalHistory} />
        </Dialog>
      )}
    </div>
  )
}
