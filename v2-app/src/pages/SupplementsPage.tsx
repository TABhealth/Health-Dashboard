import { Pencil, Power, Plus } from 'lucide-react'
import { DayPicker } from '../features/apple-health/DayPicker'
import '../styles/practice.css'
import { ModuleTabs } from '../components/ui'
import { useEffect, useRef, useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { Button, Card, Input, LoadingState, ErrorState, PageHeader } from '../components/ui'
import {
  indexPlan,
  doseLabel,
  stamp,
  fmt,
  type Snapshot,
  type Version,
} from '../features/supplements/model'
import { Statistics } from '../features/supplements/Statistics'
import { Checklist } from '../features/supplements/Checklist'

export function SupplementsPage() {
  const { session } = useAuth()
  return session && <Workspace key={session.user.id} owner={session.user.id} />
}
function Workspace({ owner }: { owner: string }) {
  const { client } = useAuth()
  const location = useLocation()
  const [tab, setTab] = useState('Übersicht'),
    [chosen, choose] = useState(
      typeof location.state?.day === 'string' ? (location.state.day as string) : '',
    )
  const [state, set] = useState<{ data: Snapshot; today: string }>(),
    [error, fail] = useState(''),
    [revision, refresh] = useState(0)
  const [edit, show] = useState<Version | null>()
  useEffect(() => {
    let active = true,
      seq = 0
    async function load() {
      const n = ++seq
      const [result, profile] = await Promise.all([
        client.rpc('supplement_snapshot', {}),
        client.from('profiles').select('timezone').eq('id', owner).single(),
      ])
      if (!active || seq !== n) return
      if (result.error || !result.data || !profile.data) {
        set(undefined)
        fail('Supplements konnten nicht geladen werden.')
        return
      }
      set({
        data: result.data as unknown as Snapshot,
        today: Temporal.Now.plainDateISO(profile.data.timezone).toString(),
      })
    }
    const sync = () => void load()
    sync()
    window.addEventListener('focus', sync)
    return () => {
      active = false
      window.removeEventListener('focus', sync)
    }
  }, [client, owner, revision])
  const data = state?.data,
    today = state?.today ?? ''
  const day = chosen && chosen <= today && /^\d{4}-\d{2}-\d{2}$/.test(chosen) ? chosen : today
  const entries = data ? indexPlan(data)(day) : []
  const latest = new Map(data?.versions.map((v) => [v.supplement_id, v]))
  const reload = () => {
    set(undefined)
    refresh((n) => n + 1)
  }
  const earliest = (v: Version) =>
    [
      today,
      v.starts_on,
      data?.events.some((e) => e.supplement_id === v.supplement_id && e.local_date === today)
        ? Temporal.PlainDate.from(today).add({ days: 1 }).toString()
        : today,
    ]
      .sort()
      .at(-1)!
  async function disable(v: Version) {
    const start = earliest(v)
    if (!confirm(v.name + ' ab ' + stamp(start) + ' deaktivieren?')) return
    const r = await client.from('supplement_versions').insert({
      supplement_id: v.supplement_id,
      revision: v.revision + 1,
      starts_on: start,
      active: false,
      name: v.name,
      ingredients: v.ingredients,
      amount: v.amount,
      form: v.form,
    })
    fail(r.error ? 'Änderung nicht bestätigt. Bitte Stand prüfen.' : '')
    reload()
  }
  return (
    <div className="practice supplements-page">
      <header>
        <PageHeader title="Supplements" />
        {tab === 'Verwaltung' && data && (
          <Button onClick={() => show(null)}>
            <Plus aria-hidden size={17} />
            Supplement hinzufügen
          </Button>
        )}
      </header>
      <ModuleTabs label="Supplements">
        {['Übersicht', 'Verwaltung', 'Statistiken'].map((t) => (
          <button
            key={t}

            aria-current={tab === t ? 'page' : undefined}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </ModuleTabs>
      {error && (
        <ErrorState>
          {error}{' '}
          <button
            onClick={() => {
              fail('')
              reload()
            }}
          >
            Neu laden
          </button>
        </ErrorState>
      )}
      {!data && !error && <LoadingState />}
      {data && tab === 'Übersicht' && (
        <Card className="space-y-4">
          <div className="practice-date">
            <DayPicker
              period={{ start: '1900-01-01', end: today }}
              day={day}
              setSelected={choose}
              label="Einnahmedatum"
            />
            {day !== today && (
              <Button variant="secondary" onClick={() => choose('')}>
                Heute
              </Button>
            )}
          </div>
          {entries.length ? (
            <Checklist
              stacked
              key={day}
              entries={entries}
              date={day}
              refresh={(message) => {
                fail(message)
                reload()
              }}
            />
          ) : (
            <div className="space-y-3">
              <p>Keine Einnahme vorgesehen.</p>
              <Button onClick={() => setTab('Verwaltung')}>Zur Verwaltung</Button>
            </div>
          )}
        </Card>
      )}
      {data && tab === 'Verwaltung' && (
        <>
          {!latest.size && <Card>Noch keine Supplements.</Card>}
          {[true, false].map((active) => {
            const items = [...latest.values()].filter((v) => v.active === active)
            return (
              items.length > 0 && (
                <Card key={String(active)}>
                  {[...latest.values()].some((v) => !v.active) && (
                    <h2>{active ? 'Aktiv' : 'Deaktiviert'}</h2>
                  )}
                  {items.map((v) => (
                    <div key={v.supplement_id} className="practice-row">
                      <div className="min-w-0 flex-1">
                        <h3>{v.name}</h3>
                        <small>{doseLabel(v)}</small>
                        <p>
                          {v.ingredients
                            .map((i) => i.name + ' ' + fmt(i.dose) + ' ' + i.unit)
                            .join(' · ')}
                        </p>
                        <p className="text-sm text-muted">
                          {v.active ? 'Gültig' : 'Deaktiviert'} ab {stamp(v.starts_on)}
                        </p>
                      </div>
                      {v.active && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            aria-label="Bearbeiten"
                            title="Bearbeiten"
                            onClick={() => show(v)}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            aria-label="Deaktivieren"
                            title="Deaktivieren"
                            onClick={() => void disable(v)}
                          >
                            <Power size={17} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </Card>
              )
            )
          })}
        </>
      )}
      {data && tab === 'Statistiken' && (
        <Statistics
          data={data}
          today={today}
          open={(d) => {
            choose(d)
            setTab('Übersicht')
          }}
        />
      )}
      {edit !== undefined && state && (
        <Editor
          initial={edit}
          start={edit ? earliest(edit) : today}
          close={() => {
            show(undefined)
            reload()
          }}
        />
      )}
    </div>
  )
}
function Editor({
  initial,
  start,
  close,
}: {
  initial: Version | null
  start: string
  close: () => void
}) {
  const { client } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const [rows, update] = useState(
    () =>
      initial?.ingredients.map((i) => ({ ...i, id: crypto.randomUUID() })) ?? [
        { name: '', unit: '', dose: 0, id: crypto.randomUUID() },
      ],
  )
  const [busy, wait] = useState(false),
    [error, fail] = useState('')
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog
      aria-label="Supplement"
      ref={dialog}
      onCancel={(e) => {
        if (busy) e.preventDefault()
        else close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-line bg-surface p-5 text-ink backdrop:bg-black/50"
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const read = (k: string) => String(f.get(k) ?? '').trim()
          const ingredients = rows.map(({ id }) => ({
            name: read('n' + id),
            dose: Number(read('d' + id).replace(',', '.')),
            unit: read('u' + id),
          }))
          if (new Set(ingredients.map((i) => i.name.toLowerCase())).size !== ingredients.length)
            return fail('Bitte jeden Wirkstoff nur einmal angeben.')
          wait(true)
          const result = await client.from('supplement_versions').insert({
            supplement_id: initial?.supplement_id,
            revision: (initial?.revision ?? 0) + 1,
            name: read('name'),
            amount: Number(read('amount').replace(',', '.')),
            form: read('form'),
            starts_on: read('day'),
            ingredients,
          })
          wait(false)
          if (result.error)
            fail(
              ['40001', '23505', '22023'].includes(result.error.code)
                ? 'Stand geändert oder Einnahme erfasst. Dialog schließen und neu öffnen.'
                : 'Nicht gespeichert. Eingaben und Verbindung prüfen.',
            )
          else close()
        }}
      >
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <h2 className="text-xl font-semibold">
            {initial ? 'Supplement bearbeiten' : 'Neues Supplement'}
          </h2>
          <label>
            Name
            <Input name="name" required maxLength={120} defaultValue={initial?.name} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Tagesmenge
              <Input
                required
                name="amount"
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]+)?"
                defaultValue={initial?.amount}
              />
            </label>
            <label>
              Darreichungsform
              <Input
                required
                name="form"
                maxLength={50}
                placeholder="z. B. Kapseln"
                defaultValue={initial?.form}
              />
            </label>
          </div>
          <label>
            {initial ? 'Gültig ab' : 'Einnahmebeginn'}
            <Input
              required
              type="date"
              min={initial ? start : '1900-01-01'}
              name="day"
              defaultValue={start}
            />
          </label>
          {rows.map((r) => (
            <div
              key={r.id}
              className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4"
            >
              <label className="col-span-2">
                Wirkstoff
                <Input required name={'n' + r.id} maxLength={120} defaultValue={r.name} />
              </label>
              <label>
                Tagesdosis
                <Input
                  required
                  name={'d' + r.id}
                  inputMode="decimal"
                  pattern="[0-9]+([.,][0-9]+)?"
                  defaultValue={r.dose || ''}
                />
              </label>
              <label>
                Einheit
                <Input required name={'u' + r.id} maxLength={24} defaultValue={r.unit} />
              </label>
              {rows.length > 1 && (
                <button
                  type="button"
                  className="col-span-2 min-h-11 text-left"
                  onClick={() => update(rows.filter((x) => x.id !== r.id))}
                >
                  Wirkstoff entfernen
                </button>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              update([...rows, { id: crypto.randomUUID(), name: '', unit: '', dose: 0 }])
            }
          >
            Wirkstoff hinzufügen
          </Button>
          {error && <ErrorState>{error}</ErrorState>}
          <div className="flex flex-wrap gap-2">
            <Button>Speichern</Button>
            <Button type="button" variant="secondary" onClick={close}>
              Abbrechen
            </Button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
