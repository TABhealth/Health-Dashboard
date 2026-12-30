import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { Link } from 'react-router-dom'
import { Button, Input, Select, ErrorState } from '../../components/ui'
import { navigationGroups } from '../../config/navigation'
import type { Tables } from '../../lib/database.types'
import { labelRule, weekdays } from './rules'
import { stamp } from '../supplements/model'
type Version = Tables<'routine_versions'>
const modules = navigationGroups
  .flatMap<readonly [string, string]>((g) => g.items)
  .filter(([, path]) =>
    [
      '/koerper',
      '/ernaehrung',
      '/krafttraining',
      '/aktivitaet',
      '/vitalwerte',
      '/schlaf',
      '/supplements',
    ].includes(path),
  )
export function Editor({
  v,
  today,
  first,
  timezone,
  week,
  categories,
  save,
  close,
  error,
  busy,
}: {
  v?: Version
  today: string
  first: boolean
  timezone: string
  week: number
  categories: string[]
  save: (e: FormEvent<HTMLFormElement>, rule: string, categoryOnly: boolean) => void
  close: () => void
  error: string
  busy: boolean
}) {
  const initial = useRef('')
  const [onlyCategory, only] = useState(false)
  const signature = (form: HTMLFormElement) =>
    JSON.stringify([rule, ...Array.from(new FormData(form)).filter(([key]) => key !== 'category')])
  const ref = useRef<HTMLDialogElement>(null)
  const [rule, change] = useState(
    v && v.end_date === v.effective_from ? 'once' : (v?.recurrence_kind ?? 'daily'),
  )
  const [target, setTarget] = useState(v?.daily_target ?? 1)
  const [days, select] = useState(v?.weekdays ?? [])
  const [n, setN] = useState(v?.interval_count ?? v?.weekly_target ?? v?.month_day ?? 1)
  const start = v
    ? Temporal.PlainDate.from(v.effective_from > today ? v.effective_from : today)
        .add({ days: 1 })
        .toString()
    : today
  const [date, setDate] = useState(start)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label="Routine"
      onCancel={(e) => {
        if (busy) e.preventDefault()
        else close()
      }}
      className="routine-editor m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-line bg-surface p-5 text-ink backdrop:bg-black/50"
    >
      <h2 className="text-xl font-semibold">{v ? 'Routine bearbeiten' : 'Neue Routine'}</h2>
      <form
        ref={(form) => {
          if (form && !initial.current) initial.current = signature(form)
        }}
        onChange={(e) => {
          const f = e.currentTarget
          only(
            !!v &&
              new FormData(f).get('category') !== v.category &&
              signature(f) === initial.current,
          )
        }}
        onSubmit={(e) =>
          save(
            e,
            rule,
            !!v &&
              new FormData(e.currentTarget).get('category') !== v.category &&
              signature(e.currentTarget) === initial.current,
          )
        }
      >
        <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            Name
            <Input name="title" required maxLength={160} defaultValue={v?.title} />
          </label>
          <label>
            Gesundheitskategorie
            <Select name="category" required defaultValue={v?.category ?? ''}>
              <option value="" disabled>
                Bereich auswählen
              </option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </label>
          <label>
            Wiederholung
            <Select
              value={rule}
              onChange={(e) => {
                change(e.target.value)
                setN(1)
              }}
            >
              {[
                ['daily', 'Täglich'],
                ['weekdays', 'Bestimmte Wochentage'],
                ['weekly_target', 'Mehrmals pro Woche'],
                ['monthly', 'Monatlich'],
                ['once', 'Einmalig'],
                ['interval_days', 'Alle … Tage'],
                ['interval_weeks', 'Alle … Wochen'],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          {rule !== 'weekly_target' && rule !== 'once' && (
            <label>
              Durchführungen pro Tag
              <Input
                name="dailyTarget"
                type="number"
                step={1}
                min={1}
                max={32767}
                required
                value={target || ''}
                onChange={(e) => setTarget(Number(e.target.value))}
              />
            </label>
          )}
          {rule === 'weekdays' && (
            <fieldset className="sm:col-span-2">
              <legend>Wochentage</legend>
              <div className="flex flex-wrap gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <label
                    key={d}
                    className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg border border-line has-checked:bg-primary has-checked:text-on-primary has-focus-visible:ring"
                  >
                    <input
                      name="weekdays"
                      className="sr-only"
                      type="checkbox"
                      value={d}
                      checked={days.includes(d)}
                      aria-label={weekdays[d]}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...days, d].sort((a, b) => (a || 7) - (b || 7))
                            : days.filter((x) => x !== d),
                        )
                      }
                    />
                    {weekdays[d].slice(0, 2)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {['weekly_target', 'monthly', 'interval_days', 'interval_weeks'].includes(rule) && (
            <label>
              {rule === 'weekly_target'
                ? 'Häufigkeit pro Woche'
                : rule === 'monthly'
                  ? 'Tag im Monat'
                  : 'Abstand'}
              <Input
                name={
                  rule === 'weekly_target' ? 'target' : rule === 'monthly' ? 'month' : 'interval'
                }
                value={n || ''}
                onChange={(e) => setN(Number(e.target.value))}
                type="number"
                min={1}
                required
                max={rule === 'monthly' ? 31 : rule === 'weekly_target' ? 7 : 365}
              />
            </label>
          )}
          <p className="rule-preview sm:col-span-2">
            {labelRule(rule, days, n)}
            {target > 1 && rule !== 'weekly_target' && rule !== 'once'
              ? ' · ' + target + '× pro Tag'
              : ''}
            {rule === 'once' && date ? ' am ' + stamp(date) : ''}
          </p>
          <label>
            {v ? 'Gültig ab (zukünftig)' : 'Startdatum'}
            <Input
              type="date"
              name="start"
              min={v ? start : undefined}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
          {rule !== 'weekly_target' && (
            <label>
              Uhrzeit (optional)
              <Input name="time" type="time" defaultValue={v?.local_time?.slice(0, 5) ?? ''} />
            </label>
          )}
          <label className="sm:col-span-2">
            Modul öffnen (optional)
            <Select name="module" defaultValue={v?.module_path ?? ''}>
              <option value="">Keine Verknüpfung</option>
              {modules.map(([name, path]) => (
                <option key={path} value={path}>
                  {name}
                </option>
              ))}
            </Select>
          </label>
          <details className="sm:col-span-2">
            <summary className="min-h-11 cursor-pointer">Weitere Angaben</summary>
            <label>
              Beschreibung
              <Input name="description" maxLength={2000} defaultValue={v?.description ?? ''} />
            </label>
            <label>
              Dauer in Minuten
              <Input
                name="duration"
                type="number"
                min={1}
                max={1440}
                defaultValue={v?.duration_minutes ?? undefined}
              />
            </label>
          </details>
          {first && (
            <div className="sm:col-span-2">
              <p>
                {timezone} · Woche ab {week === 1 ? 'Montag' : 'Sonntag'}. Spätere Änderungen sind
                eingeschränkt. <Link to="/einstellungen">Einstellungen</Link>
              </p>
              <label>
                <input type="checkbox" required /> Kalender bestätigen
              </label>
            </div>
          )}
          {onlyCategory && (
            <p className="sm:col-span-2 text-sm text-muted">
              Nur die Kategorie ändert sich ab heute. Der Zeitplan bleibt erhalten.
            </p>
          )}
          {error && <ErrorState>{error}</ErrorState>}
          <div className="editor-actions flex flex-wrap gap-2 sm:col-span-2">
            <Button disabled={![0, 1].includes(week)}>Routine speichern</Button>
            <Button type="button" variant="secondary" onClick={close}>
              Abbrechen
            </Button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
