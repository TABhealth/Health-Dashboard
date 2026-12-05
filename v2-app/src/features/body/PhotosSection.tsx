import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { dayInZone } from './analytics/prepare'
import { createPhotoService, perspectives, validMonth, type Perspective } from './progressPhotos'

const slots = Object.keys(perspectives) as Perspective[]
const monthFormat = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const describeMonth = (month: string) => monthFormat.format(new Date(month + '-01T00:00:00Z'))
type PhotoService = ReturnType<typeof createPhotoService>

function PrivateImage({
  service,
  month,
  side,
  version,
}: {
  service: PhotoService
  month: string
  side: Perspective
  version: number
}) {
  const [url, setUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let objectUrl: string | undefined
    void service
      .download(month, side)
      .then((blob) => {
        if (active) {
          objectUrl = URL.createObjectURL(blob)
          setUrl(objectUrl)
        }
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [service, month, side, version])
  if (failed) return <ErrorState>Foto konnte nicht geladen werden.</ErrorState>
  if (!url) return <LoadingState>Foto wird geladen …</LoadingState>
  return (
    <img
      src={url}
      alt={`${perspectives[side]} · ${describeMonth(month)}`}
      className="max-h-96 w-full rounded object-contain"
      onError={() => setFailed(true)}
    />
  )
}

export function PhotosSection({ owner, timezone }: { owner: string; timezone?: string }) {
  const { client } = useAuth()
  const service = useMemo(() => createPhotoService(client, owner), [client, owner])
  const thisMonth = timezone ? dayInZone(new Date().toISOString(), timezone).slice(0, 7) : ''
  const [months, setMonths] = useState<string[]>()
  const [monthChoice, setMonth] = useState('')
  const [second, setSecond] = useState('')
  const [compare, setCompare] = useState(false)
  const [perspective, setPerspective] = useState<Perspective>('front')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [gallery, setGallery] = useState<{ month: string; slots: Perspective[]; version: number }>()
  const [against, setAgainst] = useState<{ month: string; slots: Perspective[]; version: number }>()
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const locked = useRef(false)
  const month = monthChoice || months?.[0] || thisMonth
  const current =
    gallery?.month === month && gallery.version === version ? gallery.slots : undefined
  const comparison =
    against?.month === second && against.version === version ? against.slots : undefined
  useEffect(() => {
    let active = true
    void service
      .months()
      .then((list) => {
        if (active) setMonths(list)
      })
      .catch(() => {
        if (active) setError('Die Galerie konnte nicht geladen werden.')
      })
    return () => {
      active = false
    }
  }, [service, version])
  useEffect(() => {
    let active = true
    if (validMonth(month))
      void service
        .slots(month)
        .then((slots) => {
          if (active) setGallery({ month, slots, version })
        })
        .catch(() => {
          if (active) setError('Fotos konnten nicht geladen werden.')
        })
    return () => {
      active = false
    }
  }, [service, month, version])
  useEffect(() => {
    let active = true
    if (compare && validMonth(second))
      void service
        .slots(second)
        .then((slots) => {
          if (active) setAgainst({ month: second, slots, version })
        })
        .catch(() => {
          if (active) setError('Der Vergleich konnte nicht geladen werden.')
        })
    return () => {
      active = false
    }
  }, [service, second, compare, version])
  async function change(action: () => Promise<void>, success: string) {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(success)
      setVersion((n) => n + 1)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Aktion fehlgeschlagen.')
      setVersion((n) => n + 1)
    } finally {
      locked.current = false
      setBusy(false)
    }
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get('photo'),
      side = String(form.get('perspective')) as Perspective
    const target = String(form.get('month'))
    if (
      !(file instanceof File) ||
      !file.size ||
      !validMonth(target) ||
      !thisMonth ||
      target > thisMonth
    ) {
      setError('Bitte einen gültigen Monat und ein Foto auswählen.')
      return
    }
    await change(async () => {
      await service.upload(target, side, file)
      setMonth(target)
      setUploadOpen(false)
    }, 'Foto gespeichert.')
  }
  const options = [...new Set([thisMonth, month, ...(months ?? [])].filter(validMonth))]
    .sort()
    .reverse()
  const compareOptions = options.filter((value) => value !== month && months?.includes(value))
  const renderImage = (selectedMonth: string, side: Perspective) => (
    <PrivateImage
      key={`${selectedMonth}-${side}-${version}`}
      service={service}
      month={selectedMonth}
      side={side}
      version={version}
    />
  )
  return (
    <section aria-label="Fortschrittsfotos" className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          Fotomonat
          <select
            className="min-h-11 rounded border px-3"
            value={month}
            disabled={busy || !options.length}
            onChange={(event) => {
              setMonth(event.target.value)
              if (event.target.value === second) setSecond('')
              setError('')
            }}
          >
            {options.map((value) => (
              <option key={value} value={value}>
                {describeMonth(value)}
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={busy || !thisMonth}
          onClick={() => setUploadOpen((value) => !value)}
          aria-expanded={uploadOpen}
        >
          Foto hinzufügen
        </Button>
        <Button
          variant="secondary"
          disabled={busy || (!compare && compareOptions.length === 0)}
          aria-expanded={compare}
          onClick={() => {
            if (!compare) setSecond(compareOptions[0] ?? '')
            setCompare((value) => !value)
          }}
        >
          {compare ? 'Vergleich schließen' : 'Monate vergleichen'}
        </Button>
      </div>
      {uploadOpen && (
        <form
          className="flex flex-wrap items-end gap-3 border-y border-line py-3"
          onSubmit={upload}
        >
          <label className="grid gap-1">
            Monat für Upload
            <input
              className="min-h-11 rounded border px-3"
              type="month"
              name="month"
              defaultValue={month}
              max={thisMonth}
              pattern="[0-9]{4}-(0[1-9]|1[0-2])"
              required
            />
          </label>
          <label className="grid gap-1">
            Perspektive
            <select className="min-h-11 rounded border px-3" name="perspective">
              {slots.map((side) => (
                <option key={side} value={side}>
                  {perspectives[side]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 max-w-full gap-1">
            Bilddatei
            <input
              className="min-h-11 max-w-full"
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,.heic,.heif"
              required
            />
          </label>
          <Button disabled={busy}>{busy ? 'Foto wird verarbeitet …' : 'Privat speichern'}</Button>
        </form>
      )}
      {error && (
        <>
          <ErrorState>{error}</ErrorState>
          <Button
            variant="secondary"
            onClick={() => {
              setError('')
              setVersion((n) => n + 1)
            }}
          >
            Neu laden
          </Button>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {!current && !error && <LoadingState>Fotos werden geladen …</LoadingState>}
      {compare ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <label className="grid gap-1">
              Vergleichsmonat
              <select
                className="min-h-11 rounded border px-3"
                value={second}
                onChange={(event) => setSecond(event.target.value)}
              >
                <option value="">Monat auswählen</option>
                {compareOptions.map((value) => (
                  <option key={value} value={value}>
                    {describeMonth(value)}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              Vergleichsperspektive
              <select
                className="min-h-11 rounded border px-3"
                value={perspective}
                onChange={(event) => setPerspective(event.target.value as Perspective)}
              >
                {slots.map((side) => (
                  <option key={side} value={side}>
                    {perspectives[side]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { value: month, items: current },
              { value: second, items: comparison },
            ]
              .filter(({ value }) => validMonth(value))
              .sort((a, b) => a.value.localeCompare(b.value))
              .map(({ value, items }) => (
                <figure className="min-w-0 space-y-2" key={value}>
                  <figcaption className="font-semibold">{describeMonth(value)}</figcaption>
                  {items?.includes(perspective) ? (
                    renderImage(value, perspective)
                  ) : items ? (
                    <p className="text-sm text-muted">Kein Foto</p>
                  ) : (
                    <LoadingState />
                  )}
                </figure>
              ))}
          </div>
        </div>
      ) : (
        current &&
        (current.length === 0 ? (
          <EmptyState>Noch keine Fotos für diesen Monat.</EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {slots.map((side) => (
              <figure className="min-w-0 space-y-2" key={side}>
                <figcaption className="font-semibold">{perspectives[side]}</figcaption>
                {current.includes(side) ? (
                  <>
                    {renderImage(month, side)}
                    <Button
                      variant="secondary"
                      disabled={busy}
                      aria-label={`Foto ${perspectives[side]} löschen`}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Foto „${perspectives[side]}“ für ${describeMonth(month)} dauerhaft löschen?`,
                          )
                        )
                          void change(() => service.remove(month, side), 'Foto gelöscht.')
                      }}
                    >
                      Löschen
                    </Button>
                  </>
                ) : (
                  <p className="text-sm text-muted">Kein Foto</p>
                )}
              </figure>
            ))}
          </div>
        ))
      )}
    </section>
  )
}
