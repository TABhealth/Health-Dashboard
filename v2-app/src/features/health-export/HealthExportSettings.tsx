import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Button, Card } from '../../components/ui'
import { generateImportToken, tokenHash } from './handler'
type Status = {
  tokens: {
    id: string
    source: string
    active: boolean
    failed_at: string | null
    failed_status: number | null
  }[]
  runs: { at: string; added: number; corrected: number; repeated: number }[]
}
export function HealthExportSettings({ zone }: { zone: string }) {
  const { client } = useAuth()
  const [data, setData] = useState<Status | null>(null),
    [source, setSource] = useState(''),
    [kind, setKind] = useState('sample'),
    [version, setVersion] = useState(2)
  const [secret, setSecret] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function refresh() {
    const result = await client.rpc('hae_status')
    if (result.error) throw Error()
    setData(result.data as unknown as Status)
  }
  async function run(action?: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action?.()
      await refresh()
    } catch {
      setData(null)
      setError('Importstatus oder Änderung konnte nicht bestätigt werden.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card>
      <details
        onToggle={(event) => {
          if (event.currentTarget.open) void run()
          else setSecret('')
        }}
      >
        <summary>Health Auto Export</summary>
        <p role="status">{error || (busy ? 'Wird geladen …' : '')}</p>
        {data && (
          <>
            <h3>Importzugänge</h3>
            {data.tokens.map((t) => (
              <p key={t.id}>
                {t.source} · {t.active ? 'Aktiv' : 'Inaktiv'}{' '}
                {t.failed_at && (
                  <span>
                    {' '}
                    · Letzter abgelehnter Import am {new Date(t.failed_at).toLocaleString(
                      'de-DE',
                    )}{' '}
                    (
                    {t.failed_status === 409
                      ? 'Datenkonflikt'
                      : t.failed_status === 413
                        ? 'Datei zu groß'
                        : 'Exportformat prüfen'}
                    )
                  </span>
                )}
                {t.active && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const r = await client.rpc('hae_revoke', { p_id: t.id })
                        if (r.error) throw Error()
                        setSecret('')
                      })
                    }
                  >
                    Widerrufen
                  </Button>
                )}
              </p>
            ))}
            <label>
              Quellname
              <input value={source} maxLength={200} onChange={(e) => setSource(e.target.value)} />
            </label>
            <label>
              Exportversion
              <select value={version} onChange={(e) => setVersion(Number(e.target.value))}>
                <option>2</option>
                <option>1</option>
              </select>
            </label>
            <label>
              Datenart
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="sample">Einzelwerte</option>
                <option value="aggregate">Tageswerte</option>
                <option value="aggregate:minute">Minutenwerte</option>
                <option value="aggregate:hour">Stundenwerte</option>
                <option value="aggregate:week">Wochenwerte</option>
                <option value="aggregate:month">Monatswerte</option>
              </select>
            </label>
            <Button
              disabled={busy || !source.trim()}
              onClick={() =>
                void run(async () => {
                  setSecret('')
                  const token = generateImportToken()
                  const r = await client.rpc('hae_issue', {
                    p_digest: await tokenHash(token),
                    p_source: source.trim(),
                    p_zone: zone,
                    p_kind: kind,
                    p_version: version,
                  })
                  if (r.error) throw Error()
                  setSecret(token)
                })
              }
            >
              Import-Token erstellen
            </Button>
            {secret && (
              <label>
                Einmalig sichtbarer Import-Token
                <input readOnly value={secret} onFocus={(e) => e.target.select()} />
              </label>
            )}
            <h3>Letzte Importe</h3>
            {!data.runs.length && <p>Noch kein Import.</p>}
            {data.runs.map((r, i) => (
              <p key={i}>
                {new Date(r.at).toLocaleString('de-DE')} · {r.added} neu · {r.corrected} korrigiert
                · {r.repeated} unverändert
              </p>
            ))}
            <Button disabled={busy} onClick={() => void run()}>
              Aktualisieren
            </Button>
          </>
        )}
      </details>
    </Card>
  )
}
