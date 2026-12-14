import { createImportHandler, ImportConflict } from './handler.ts'
import { parseHealthExport } from './parser.ts'
export function importRuntime(base: string, key: string) {
  async function rpc(name: string, args: Record<string, unknown>) {
    const res = await fetch(base + '/rest/v1/rpc/' + name, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        apikey: key,
        authorization: 'Bearer ' + key,
        'content-type': 'application/json',
      },
      body: JSON.stringify(args),
    })
    if (name === 'hae_commit' && res.status === 202) throw Error('REVIEW_PENDING')
    if (res.status === 403) throw Error('SCOPE_DENIED')
    if (res.status === 409) {
      const conflict = await res.json().catch(() => null)
      throw new ImportConflict(conflict?.code, conflict?.message)
    }
    if (!res.ok) throw Error('Importtransaktion fehlgeschlagen.')
    return name === 'hae_lookup' ? res.json() : null
  }
  return createImportHandler(
    {
      rejection: (digest, status, reason) =>
        rpc('hae_rejection', { p_digest: digest, p_status: status, p_reason: reason }),
      authorize: async (digest) => {
        const grant = await rpc('hae_lookup', { p_digest: digest })
        if (grant?.limited) throw Error('RATE_LIMIT')
        return grant && { ...grant, revoked: false }
      },
      commit: (_owner, rows, digest) => rpc('hae_commit', { p_digest: digest, p_rows: rows }),
    },
    (payload, access) => {
      const grant = access as typeof access & {
        kind: string
        version: 1 | 2
        timezone: string
      }
      return parseHealthExport(payload, {
        version: grant.version,
        timezone: grant.timezone,
        kind: grant.kind === 'sample' ? 'sample' : 'aggregate',
        grouping: (grant.kind.split(':')[1] ?? 'day') as Parameters<
          typeof parseHealthExport
        >[1]['grouping'],
      }).map((row) => ({ ...row, kind: grant.kind }))
    },
  )
}
