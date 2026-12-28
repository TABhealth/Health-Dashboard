export function duration(minutes?: number | null) {
  if (minutes == null) return '—'
  const rounded = Math.round(minutes)
  return Math.floor(rounded / 60) + ' h ' + (rounded % 60) + ' min'
}
