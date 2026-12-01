import { useState } from 'react'
import { Activity, CalendarDays, HeartPulse, Moon, Plus, Scale } from 'lucide-react'
import { Badge, Card, EmptyState, ProgressBar } from '../components/ui'
import { TrendChart } from '../components/TrendChart'
import { useProfileTimezone } from '../features/auth/useProfileTimezone'

const widgets = [
  { id: 'weight', title: 'Gewicht', icon: Scale, demo: '72,4 kg' },
  { id: 'sleep', title: 'Schlaf', icon: Moon, demo: '7 h 25 min' },
  { id: 'resting-heart-rate', title: 'Ruhepuls', icon: HeartPulse, demo: '62 bpm' },
  { id: 'hrv', title: 'HRV', icon: Activity, demo: '48 ms' },
] as const

export function HomePage() {
  const [preview, setPreview] = useState(false)
  const timezone = useProfileTimezone()
  const hour = Number(
    new Intl.DateTimeFormat('de-DE', {
      hour: 'numeric',
      hourCycle: 'h23',
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(new Date()),
  )
  const greeting = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend'
  return (
    <div className="space-y-4 sm:space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">DEIN ÜBERBLICK</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting} bei Health OS
          </h1>
          <p className="mt-2 text-muted">Ein klarer Blick auf das, was dir wichtig ist.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge>{preview ? 'Synthetische Beispieldaten' : 'Keine Gesundheitsdaten'}</Badge>
          <button
            type="button"
            aria-pressed={preview}
            onClick={() => setPreview(!preview)}
            className="min-h-11 rounded-lg border border-line px-3 text-sm"
          >
            {preview ? 'Vorschau beenden' : 'Beispieldaten ansehen'}
          </button>
        </div>
      </div>
      <Card className="sm:hidden">
        <h2 className="font-semibold">Tagesplan</h2>
        <p className="mt-2 text-sm text-muted">
          {preview ? 'Beispiel: Spaziergang · geplant' : 'Dein Tagesplan ist in Vorbereitung.'}
        </p>
      </Card>
      <section aria-labelledby="today-heading" className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 id="today-heading" className="text-xl font-semibold">
              Deine Tagesübersicht
            </h2>
            <p className="mt-1 text-sm text-muted">Dein Tag auf einen Blick</p>
          </div>
          <span className="text-sm text-muted">Heute</span>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4 [@media(max-width:359px)]:grid-cols-1">
          {widgets.map(({ id, title, icon: Icon, demo }) => (
            <Card key={id} className="p-3 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted">{title}</span>
                <span className="rounded-lg bg-surface p-2 text-primary">
                  <Icon size={19} />
                </span>
              </div>
              <p className="mt-2 text-xl font-semibold sm:mt-5 sm:text-2xl">
                {preview ? demo : '—'}
              </p>
              <p className="mt-1 text-sm text-muted">{preview ? 'Beispielwert' : 'Keine Angabe'}</p>
            </Card>
          ))}
        </div>
      </section>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">Gewichtsverlauf</h2>
              <p className="mt-1 text-sm text-muted">Langfristige Entwicklung</p>
            </div>
            <Badge>Vorschau</Badge>
          </div>
          <div className="mt-6 flex h-48 items-center justify-center rounded-lg border border-dashed border-line bg-surface">
            <TrendChart values={preview ? [72.7, 72.5, 72.8, 72.4, 72.3, 72.4] : []} />
          </div>
        </Card>
        <Card className="hidden sm:block">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Tagesplan</h2>
            <CalendarDays size={19} className="text-primary" />
          </div>
          <div className="mt-8">
            <EmptyState>
              Dein Tagesplan erscheint hier, sobald diese Funktion verfügbar ist.
            </EmptyState>
          </div>
          <div className="mt-6 flex items-center gap-2 text-sm font-medium text-muted">
            <Plus size={16} /> Planung folgt
          </div>
        </Card>
        <Card>
          <h2 className="font-semibold">Ernährungsübersicht</h2>
          <p className="mt-1 text-sm text-muted">Tageswerte und Mahlzeiten</p>
          <div className="mt-7 border-t border-line pt-5">
            <EmptyState>Noch keine Mahlzeiten erfasst.</EmptyState>
          </div>
        </Card>
        <Card>
          <h2 className="font-semibold">Wochenfortschritt</h2>
          <p className="mt-1 text-sm text-muted">Deine Woche im Überblick</p>
          <div className="mt-7 flex gap-2" aria-hidden="true">
            {['M', 'D', 'M', 'D', 'F', 'S', 'S'].map((day, i) => (
              <span
                key={i}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-sm text-muted"
              >
                {day}
              </span>
            ))}
          </div>
          {preview ? (
            <div className="mt-4">
              <ProgressBar label="Beispiel: 3 von 5 Aufgaben" value={3} max={5} />
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Noch keine Einträge.</p>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Jahreszielübersicht</h2>
          <p className="mt-1 text-sm text-muted">Persönliche Ziele</p>
          <div className="mt-7">
            <EmptyState>Du hast noch keine Ziele eingerichtet.</EmptyState>
          </div>
        </Card>
        <Card className="xl:col-span-3">
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <h2 className="font-semibold">Datenquellenstatus</h2>
              <p className="mt-1 text-sm text-muted">Manuelle Eingaben und spätere Integrationen</p>
            </div>
            <Badge>In Vorbereitung</Badge>
          </div>
        </Card>
      </div>
      <p className="text-xs text-muted">
        {preview
          ? 'Vorschaumodus: Alle Werte sind synthetische Beispiele und werden nicht gespeichert.'
          : 'Vorschau: Alle Bereiche zeigen Platzhalter und speichern keine Gesundheitsdaten.'}
      </p>
    </div>
  )
}
