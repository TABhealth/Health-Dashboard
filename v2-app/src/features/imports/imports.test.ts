import { describe, expect, it, vi } from 'vitest'
import { decode, mapWithings, type WithingsResponse } from './withings'
import { syntheticWithingsHistory } from './synthetic'
import { ImportFailure } from './contracts'
import { runImport, type ImportStore } from './engine'
import { createMockWithingsAdapter } from './mockAdapter'
const now = Date.parse('2026-12-03T12:00:00Z')
const payload = (): WithingsResponse => ({
  status: 0,
  body: {
    timezone: 'Europe/Berlin',
    updatetime: now / 1000,
    more: 0,
    measuregrps: syntheticWithingsHistory(1),
  },
})
describe('Withings mapping', () => {
  it('accepts a documented decimal timestamp string without coercing other fields', () => {
    const p = payload()
    p.body.updatetime = String(p.body.updatetime)
    expect(mapWithings(p, 0, now).watermark).toBe(now / 1000)
  })
  it.each([
    [82340, -3, 82.34],
    [1800, -2, 18],
    [0, 0, 0],
    [20, -1, 2],
    [100000, -5, 1],
  ])('decodes %s × 10^%s exactly', (v, e, x) => expect(decode(v, e)).toBe(x))
  it.each([
    [1, -5],
    [NaN, 0],
    [Infinity, 0],
    [1, 20],
    [Number.MAX_SAFE_INTEGER + 1, 0],
  ])('rejects invalid/unrepresentable value %s', (v, e) => expect(() => decode(v, e)).toThrow())
  it('maps all eight confirmed types, estimates composition and never changes water kg to %', () => {
    const p = payload()
    p.body.measuregrps[0].measures = [1, 5, 6, 8, 11, 76, 77, 88].map((type) => ({
      type,
      value: type === 11 ? 60 : type === 6 ? 18 : 80,
      unit: 0,
    }))
    const r = mapWithings(p, 0, now).records[0]
    expect(r.values).toHaveLength(8)
    expect(r.values.find((v) => v.metric_code === 'water_mass')?.value).toBe(80)
    expect(r.values.find((v) => v.metric_code === 'fat_free_mass')?.value_kind).toBe('estimated')
    expect(r.values.some((v) => v.metric_code === 'water_percent')).toBe(false)
  })
  it('keeps large IDs losslessly as strings, rejecting already-rounded JSON numbers', () => {
    const p = payload()
    p.body.measuregrps[0].grpid = '9223372036854775807'
    expect(mapWithings(p, 0, now).records[0].external_id).toBe('9223372036854775807')
    p.body.measuregrps[0].grpid = Number.MAX_SAFE_INTEGER + 1
    expect(() => mapWithings(p, 0, now)).toThrow()
  })
  it.each([170, 226, 999])('does not assume unsupported type %s or its unit', (type) => {
    const p = payload()
    p.body.measuregrps[0].measures.push({ type, value: 50, unit: 0 })
    const r = mapWithings(p, 0, now).records[0]
    expect(r.disposition).toBe('accepted')
    expect(r.issues.length).toBe(1)
    expect(r.values).toHaveLength(3)
  })
  it.each(['missing', 'ambiguous', 'goal', 'invalid', 'duplicate'])(
    'quarantines %s groups without fabricated measurements',
    (kind) => {
      const p = payload(),
        g = p.body.measuregrps[0]
      if (kind === 'missing') g.measures = g.measures.filter((x) => x.type !== 1)
      if (kind === 'ambiguous') g.attrib = 1
      if (kind === 'goal') g.category = 2
      if (kind === 'invalid') g.measures[0].value = -1
      if (kind === 'duplicate') g.measures.push(g.measures[0])
      const r = mapWithings(p, 0, now).records[0]
      expect(r.disposition).toBe('quarantined')
      expect(r.values).toEqual([])
    },
  )
  it('does not import a pulse from an unidentified device', () => {
    const p = payload()
    delete p.body.measuregrps[0].model
    p.body.measuregrps[0].measures.push({ type: 11, value: 60, unit: 0 })
    const r = mapWithings(p, 0, now).records[0]
    expect(r.issues).toContain('unknown_device')
    expect(r.values.some((v) => v.metric_code === 'scale_heart_rate')).toBe(false)
  })
  it('rejects missing timezone, invalid API status, duplicate group identity and looping pagination', () => {
    const p = payload()
    p.body.timezone = ''
    expect(() => mapWithings(p, 0, now)).toThrow()
    p.body.timezone = 'UTC'
    p.status = 401
    expect(() => mapWithings(p, 0, now)).toThrow()
    p.status = 0
    p.body.more = 1
    p.body.offset = 0
    expect(() => mapWithings(p, 0, now)).toThrow()
    p.body.more = 0
    p.body.measuregrps.push(p.body.measuregrps[0])
    expect(() => mapWithings(p, 0, now)).toThrow()
  })
  it.each([
    'https://wbsapi.withings.net',
    'https://127.0.0.1:8080',
    'http://localhost:80',
    'http://127.0.0.1.evil:80',
    'http://127.0.0.1:8080/path',
  ])('forbids external or ambiguous transport %s', (url) =>
    expect(() => createMockWithingsAdapter(url)).toThrow(),
  )
})
describe('bounded import worker', () => {
  function store(): ImportStore {
    return {
      claim: vi.fn().mockResolvedValue({
        provider: 'withings',
        environment: 'mock',
        offset: 0,
        since: 0,
        revision: 0,
        failures: 2,
      }),
      commit: vi.fn().mockResolvedValue(undefined),
      retry: vi.fn().mockResolvedValue(undefined),
    }
  }
  it('commits each page before advancing the request and yields a durable continuation', async () => {
    const db = store(),
      read = vi
        .fn()
        .mockResolvedValueOnce({ records: [], watermark: 1, nextOffset: 2 })
        .mockResolvedValue({ records: [], watermark: 1, nextOffset: 4 })
    expect(
      await runImport(db, { provider: 'withings', environment: 'mock', read }, 'job', {
        maxPages: 2,
      }),
    ).toEqual({ state: 'continued' })
    expect(read.mock.calls.map((x) => x[0].offset)).toEqual([0, 2])
    expect(db.commit).toHaveBeenCalledTimes(2)
    expect(db.retry).toHaveBeenCalledWith('job', expect.any(String), 'yield', 0)
  })
  it('backs off exponentially and respects Retry-After without committing the page', async () => {
    const db = store(),
      read = vi.fn().mockRejectedValue(new ImportFailure('rate_limit', 300))
    await runImport(db, { provider: 'withings', environment: 'mock', read }, 'job', {
      jitter: () => 0,
    })
    expect(db.retry).toHaveBeenCalledWith('job', expect.any(String), 'rate_limit', 300)
    expect(db.commit).not.toHaveBeenCalled()
  })
  it('does not fetch another page or move the checkpoint after an unknown commit outcome', async () => {
    const db = store()
    vi.mocked(db.commit).mockRejectedValue(Error('lost response'))
    const read = vi.fn().mockResolvedValue({ records: [], watermark: 1, nextOffset: 2 })
    await expect(
      runImport(db, { provider: 'withings', environment: 'mock', read }, 'job'),
    ).rejects.toThrow()
    expect(read).toHaveBeenCalledTimes(1)
    expect(db.retry).not.toHaveBeenCalled()
  })
})
