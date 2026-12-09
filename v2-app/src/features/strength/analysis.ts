import type { Tables } from '../../lib/database.types'
type SetRow = Tables<'strength_sets'>
export function exerciseStats(rows: SetRow[], external: boolean) {
  const work = rows.filter((s) => s.done && s.kind !== 'warmup')
  const loads = work.flatMap((s) => (s.kg === null ? [] : [s.kg]))
  const estimates = work.flatMap((s) =>
    external &&
    s.side !== 'left' &&
    s.side !== 'right' &&
    s.kg !== null &&
    s.kg > 0 &&
    s.reps !== null &&
    s.reps >= 1 &&
    s.reps <= 10
      ? [s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30)]
      : [],
  )
  const volumes = work.flatMap((s) =>
    external && s.kg !== null && s.reps !== null ? [s.kg * s.reps] : [],
  )
  return {
    sets: work.length,
    reps:
      work.length && work.every((s) => s.reps !== null)
        ? work.reduce((a, s) => a + (s.reps ?? 0), 0)
        : null,
    volume:
      volumes.length && volumes.length === work.length ? volumes.reduce((a, b) => a + b, 0) : null,
    record: loads.length ? Math.max(...loads) : null,
    estimate: estimates.length ? Math.max(...estimates) : null,
  }
}

export function strengthTrend(estimates: (number | null)[]) {
  const last = estimates.slice(-3)
  if (
    last.length !== 3 ||
    !last.every((n): n is number => n !== null && Number.isFinite(n) && n > 0)
  )
    return null
  const [first, middle, end] = last
  const change = end / first - 1
  const spread = Math.max(...last) / Math.min(...last) - 1
  const status =
    spread <= 0.020000001
      ? 'Stabiler Verlauf'
      : change > 0.02 && end >= middle && middle >= first
        ? 'Kraftzuwachs'
        : change < -0.02 && end <= middle && middle <= first
          ? 'Rückgang'
          : 'Schwankender Verlauf'
  return { status, change }
}
