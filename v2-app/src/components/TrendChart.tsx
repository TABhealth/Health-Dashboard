import { EmptyState, ErrorState, LoadingState } from './ui'
export function TrendChart({
  values,
  state = 'ready',
}: {
  values: number[]
  state?: 'ready' | 'loading' | 'error'
}) {
  if (state === 'loading') return <LoadingState />
  if (state === 'error') return <ErrorState>Diagramm konnte nicht geladen werden.</ErrorState>
  if (values.length < 2 || values.some((value) => !Number.isFinite(value)))
    return <EmptyState>Noch keine Daten vorhanden.</EmptyState>
  const min = Math.min(...values),
    max = Math.max(...values),
    range = max - min || 1
  const points = values
    .map(
      (value, index) =>
        `${(index / (values.length - 1)) * 100},${35 - ((value - min) / range) * 30}`,
    )
    .join(' ')
  return (
    <svg
      viewBox="0 0 100 40"
      role="img"
      aria-label={`Synthetischer Beispielverlauf mit ${values.length} Werten`}
      className="h-40 w-full text-primary"
      preserveAspectRatio="none"
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
