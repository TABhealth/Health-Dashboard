export type ImportedValue = {
  metric_code: string
  value: number
  value_kind: 'measured' | 'estimated'
}
export type ImportRecord = {
  external_id: string
  source_modified: number
  source_created: number
  measured_at: string
  timezone: string
  device: string | null
  device_id: string | null
  attribution: number
  values: ImportedValue[]
  issues: string[]
  disposition: 'accepted' | 'quarantined'
}
export type ImportPage = { records: ImportRecord[]; nextOffset: number | null; watermark: number }
export type ImportRequest = { offset: number; since: number }
export interface ImportAdapter {
  readonly provider: string
  readonly environment: 'mock' | 'withings-demo'
  read(request: ImportRequest): Promise<ImportPage>
}
export class ImportFailure extends Error {
  readonly kind: 'network' | 'api' | 'rate_limit' | 'invalid'
  readonly retryAfter: number
  constructor(kind: ImportFailure['kind'], retryAfter = 0) {
    super(`Import ${kind}`)
    this.kind = kind
    this.retryAfter = retryAfter
  }
}
