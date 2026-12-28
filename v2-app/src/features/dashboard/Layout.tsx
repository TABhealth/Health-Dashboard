import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowDown } from 'lucide-react'
import { Button, IconButton, ErrorState } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { type Layout, titles, defaultLayout } from './preferences'

export function LayoutEditor({
  layout,
  owner,
  close,
}: {
  layout: Layout
  owner: string
  close: (notice?: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { client } = useAuth()
  const [draft, set] = useState(layout),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  useEffect(() => ref.current?.showModal(), [])
  async function save() {
    wait(true)
    try {
      const {
        data: { session },
      } = await client.auth.getSession()
      if (!session || session.user.id !== owner) throw Error()
      const row = { ...draft, revision: draft.revision + 1 }
      const table = client.from('dashboard_layouts')
      const result = await (
        draft.revision
          ? table.update(row).eq('user_id', owner).eq('revision', draft.revision)
          : table.insert(row)
      )
        .select('revision')
        .setHeader('Authorization', 'Bearer ' + session.access_token)
        .maybeSingle()
      if (result.error && result.error.code !== '23505') throw Error()
      close(
        result.data
          ? 'Dashboard gespeichert.'
          : 'Auf einem anderen Gerät geändert. Stand neu geladen.',
      )
    } catch {
      fail('Speichern fehlgeschlagen. Bitte erneut versuchen.')
    } finally {
      wait(false)
    }
  }
  const valid = draft.sections.some(
    (s) =>
      !draft.hidden.includes(s) &&
      (s !== 'metrics' || draft.metrics.some((m) => !draft.hidden.includes(m))),
  )
  return (
    <dialog
      ref={ref}
      aria-label="Dashboard anpassen"
      className="m-auto max-h-[88dvh] w-[min(94vw,560px)] rounded-2xl bg-card p-5 text-ink"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <h2 className="text-xl font-semibold">Dashboard anpassen</h2>
        {(['sections', 'metrics'] as const).map((group) => (
          <fieldset key={group}>
            <legend className="mb-2 font-semibold text-primary">
              {group === 'sections' ? 'Bereiche' : 'Kennzahlen'}
            </legend>
            {draft[group].map((id, i) => {
              const visible = !draft.hidden.includes(id)
              function move(delta: number) {
                const order = [...draft[group]]
                order.splice(i + delta, 0, ...order.splice(i, 1))
                set({ ...draft, [group]: order })
              }
              return (
                <div key={id} className="flex items-center gap-1 border-t border-line py-1">
                  <label className="flex min-h-11 flex-1 items-center gap-2">
                    <input
                      className="size-5 shrink-0 accent-primary"
                      type="checkbox"
                      checked={visible}
                      onChange={() =>
                        set({
                          ...draft,
                          hidden: visible
                            ? [...draft.hidden, id]
                            : draft.hidden.filter((x) => x !== id),
                        })
                      }
                    />
                    {titles[id]}
                  </label>
                  <IconButton
                    label={titles[id] + ' nach oben'}
                    disabled={!i}
                    onClick={() => move(-1)}
                  >
                    <ArrowUp size={17} />
                  </IconButton>
                  <IconButton
                    label={titles[id] + ' nach unten'}
                    disabled={i === draft[group].length - 1}
                    onClick={() => move(1)}
                  >
                    <ArrowDown size={17} />
                  </IconButton>
                </div>
              )
            })}
          </fieldset>
        ))}
        {!valid && <ErrorState>Mindestens einen Bereich mit Inhalt auswählen.</ErrorState>}
        {error && <ErrorState>{error}</ErrorState>}
        <div className="sticky bottom-0 flex flex-wrap gap-2 bg-card py-2">
          <Button disabled={!valid} onClick={() => void save()}>
            Speichern
          </Button>
          <Button variant="secondary" onClick={() => close()}>
            Abbrechen
          </Button>
          <Button
            variant="secondary"
            onClick={() => set({ ...defaultLayout, revision: draft.revision })}
          >
            Standard
          </Button>
        </div>
      </fieldset>
    </dialog>
  )
}
