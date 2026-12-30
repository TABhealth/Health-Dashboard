import './plot.css'
import { SlidersHorizontal } from 'lucide-react'
import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react'
import { Button, EmptyState, ErrorState, LoadingState } from '../../../components/ui'
import { dayNumber, displayDay, sourceLabel, type Period } from './prepare'
import { formatNumber } from '../model'
import { BodyInfo } from '../BodyInfo'

export type ChartPoint = {
  x: number
  value: number
  day: string
  source: string
  kind?: string
  measuredAt?: string
  segment?: string
}
export type ChartSeries = {
  id: string
  label: string
  color: string
  points: ChartPoint[]
  connectPoints?: boolean | 'consecutive'
  dots?: boolean
  initiallyVisible?: boolean
  dash?: string
  width?: number
  explanation?: string
}
export function BodyChart({
  series,
  period,
  formatValue,
  unit,
  title,
  hasMeasurements = true,
  state = 'ready',
  compact = false,
  compactCaption = 'Tageswerte · 7-Tage-Trend',
  collapseControls = false,
  floatingTooltip = false,
  settings,
  validation,
}: {
  series: ChartSeries[]
  period: Period
  formatValue?: (value: number) => string
  unit: string
  title: string
  hasMeasurements?: boolean
  state?: 'ready' | 'loading' | 'error'
  compact?: boolean
  compactCaption?: string | null
  collapseControls?: boolean
  floatingTooltip?: boolean
  settings?: ReactNode
  validation?: string
}) {
  const expanded = !!settings
  const floating = expanded || floatingTooltip
  const descriptionId = useId()
  const [hidden, setHidden] = useState<Record<string, boolean>>({})
  const [selection, setSelection] = useState<number | null>(null)
  const [page, setPage] = useState(0)
  const figure = useRef<HTMLElement>(null)
  useEffect(() => {
    const dismiss = (event: globalThis.PointerEvent) => {
      if (!figure.current?.contains(event.target as Node)) setSelection(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelection(null)
    }
    document.addEventListener('pointerdown', dismiss)
    if (floating) document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [floating])
  const svg = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(720)
  const shown = useMemo(
    () =>
      series.filter((s) =>
        hidden[s.id] === undefined ? s.initiallyVisible !== false : !hidden[s.id],
      ),
    [series, hidden],
  )
  const points = useMemo(
    () =>
      shown
        .flatMap((s) => s.points.map((p) => ({ ...p, series: s.label, color: s.color })))
        .sort((a, b) => a.x - b.x || a.series.localeCompare(b.series)),
    [shown],
  )
  const start = dayNumber(period.start),
    end = dayNumber(period.end) + 1,
    height = expanded ? (width < 520 ? 285 : 335) : 260,
    left = formatValue ? 88 : 55,
    right = width - 20,
    top = 18,
    bottom = height - 38
  const hasPoints = points.length > 0
  useEffect(() => {
    if (!svg.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width > 0) setWidth(Math.max(260, width))
    })
    observer.observe(svg.current)
    return () => observer.disconnect()
  }, [hasMeasurements, hasPoints, state, validation])
  const [min, max] = points.reduce(
    ([min, max], p) => [Math.min(min, p.value), Math.max(max, p.value)],
    [Infinity, -Infinity],
  )
  const weightPlot = floating && unit === 'kg'
  const pad = Number.isFinite(min)
    ? Math.max((max - min) * 0.1, weightPlot && max > min ? 0.05 : 0.5)
    : 1
  const x = (value: number) => left + ((value - start) / Math.max(end - start, 1)) * (right - left)
  const y = (value: number) =>
    bottom - ((value - (min - pad)) / (max - min + pad * 2)) * (bottom - top)
  // Reserve a label width per sample even on a narrow phone.
  const primary = shown.find(
    (s) => s.points.length && !s.id.startsWith('reference') && s.id !== 'target',
  )
  const labels: { cx: number; cy: number; label: string }[] = []
  let boundary = right + 1
  for (const p of [...(primary?.points ?? [])].sort((a, b) => b.x - a.x)) {
    const label = formatValue ? formatValue(p.value) : formatNumber(p.value) + ' ' + unit
    const half = expanded ? label.length * 4.3 + 8 : label.length * 3.8 + 5
    const cx = Math.max(left + half, Math.min(right - half, x(p.x)))
    if (cx + half > boundary || Math.abs(cx - x(p.x)) > half) continue
    labels.push({ cx, cy: Math.max(top + 9, y(p.value) - 10), label })
    boundary = cx - half - 4
  }
  const selected = selection !== null ? points[Math.min(selection, points.length - 1)] : undefined
  const Plot = floating ? 'div' : Fragment
  const Caption = floating ? 'div' : 'figcaption'
  const caption = (
    <Caption
      id={descriptionId}
      role={floating && selected ? 'tooltip' : undefined}
      style={
        floating && selected
          ? {
              left:
                'clamp(0px, calc(' +
                x(selected.x) +
                'px - var(--tip-width) / 2), 100% - var(--tip-width))',
              top: y(selected.value) + (y(selected.value) > height / 2 ? -12 : 12),
              transform: y(selected.value) > height / 2 ? 'translateY(-100%)' : undefined,
            }
          : undefined
      }
      className={
        floating && selected
          ? 'body-tooltip'
          : selected
            ? 'break-words text-sm text-muted'
            : 'sr-only'
      }
      aria-live="polite"
      aria-atomic="true"
    >
      {selected ? (
        <span>
          {selected.series} · {displayDay(selected.day)}
          {selected.measuredAt &&
            ` · ${new Date(selected.measuredAt).toISOString().slice(11, 16)} UTC`}{' '}
          · {formatValue ? formatValue(selected.value) : formatNumber(selected.value) + ' ' + unit}{' '}
          · {sourceLabel(selected.source)}
          {selected.kind &&
            ` · ${selected.kind === 'estimated' ? 'Geschätzt' : selected.kind === 'calculated' ? 'Berechnet' : 'Gemessen'}`}
        </span>
      ) : (
        'Messpunkt mit Maus, Touch oder Pfeiltasten auswählen. Ohne passende Daten bleiben Lücken; keine Interpolation.'
      )}
    </Caption>
  )
  function path(s: ChartSeries) {
    let previous: ChartPoint | undefined
    return [...s.points]
      .sort((a, b) => a.x - b.x)
      .map((p) => {
        const currentX = x(p.x),
          currentY = y(p.value)
        if (s.dots && !s.connectPoints)
          return `M${currentX - 2},${currentY}a2,2 0 1,0 4,0a2,2 0 1,0 -4,0`
        const move =
          !previous ||
          (s.connectPoints !== true && dayNumber(p.day) - dayNumber(previous.day) > 1) ||
          p.segment !== previous.segment
        previous = p
        return `${move ? 'M' : 'L'}${currentX},${currentY}`
      })
      .join(' ')
  }
  function isolated(s: ChartSeries) {
    return s.points.filter((p, i) => {
      const previous = s.points[i - 1],
        next = s.points[i + 1]
      return (
        (!previous ||
          dayNumber(p.day) - dayNumber(previous.day) > 1 ||
          previous.segment !== p.segment) &&
        (!next || dayNumber(next.day) - dayNumber(p.day) > 1 || next.segment !== p.segment)
      )
    })
  }
  function selectAt(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * width,
      py = ((event.clientY - rect.top) / rect.height) * height
    let selected = 0,
      distance = Infinity
    points.forEach((p, i) => {
      const d = (x(p.x) - px) ** 2 + (y(p.value) - py) ** 2
      if (d < distance) {
        distance = d
        selected = i
      }
    })
    setSelection(selected)
  }

  if (state === 'loading') return <LoadingState>Diagramm wird geladen …</LoadingState>
  if (state === 'error') return <ErrorState>Diagramm konnte nicht geladen werden.</ErrorState>
  if (!hasMeasurements && !expanded)
    return <EmptyState>Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.</EmptyState>
  const controls = (
    <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
      <legend className="sr-only">Datenreihen auswählen</legend>
      {series.map((s) => (
        <label key={s.id} className="inline-flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            aria-label={s.label}
            disabled={!s.points.length}
            checked={s.points.length > 0 && shown.some((v) => v.id === s.id)}
            onChange={() => {
              setHidden({ ...hidden, [s.id]: shown.some((v) => v.id === s.id) })
              setSelection(null)
              setPage(0)
            }}
          />
          <span
            aria-hidden="true"
            style={{ backgroundColor: s.color }}
            className="inline-block h-2 w-2 rounded-full"
          />
          {s.label}
          <span className="text-xs text-muted">
            {s.points.length === 0
              ? 'Keine Daten'
              : s.dots
                ? `${s.points.length} Punkte`
                : s.points.length === 1
                  ? '1 Punkt, noch keine Linie'
                  : s.dash
                    ? 'gestrichelte Linie'
                    : 'durchgezogene Linie'}
          </span>
        </label>
      ))}
      {series.some((s) => s.explanation) && (
        <ul className="w-full space-y-1 text-xs text-muted">
          {series
            .filter((s) => s.explanation)
            .map((s) => (
              <li key={s.id}>
                {s.label}: {s.explanation}
              </li>
            ))}
        </ul>
      )}
      <BodyInfo label="Diagramm lesen">
        Messpunkt mit Maus, Touch oder Pfeiltasten auswählen. Ohne passende Daten bleiben Lücken;
        keine Interpolation. Die Skala umfasst alle sichtbaren Reihen. Ziele bei Bedarf ausschalten,
        um kleine Messschwankungen genauer zu betrachten.
      </BodyInfo>
    </fieldset>
  )
  return (
    <figure ref={figure} className="min-w-0 space-y-3" aria-label={title}>
      {expanded ? (
        <details className="body-options">
          <summary title="Diagrammeinstellungen">
            <SlidersHorizontal size={18} />
            <span className="sr-only">Diagrammeinstellungen</span>
          </summary>
          {settings}
          {hasMeasurements && !validation && controls}
        </details>
      ) : compact ? (
        compactCaption && <p className="text-xs text-muted">{compactCaption}</p>
      ) : collapseControls ? (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
            Datenreihen & Erläuterungen
          </summary>
          {controls}
        </details>
      ) : (
        controls
      )}
      {validation ? (
        <ErrorState>{validation}</ErrorState>
      ) : !hasMeasurements ? (
        <EmptyState>Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.</EmptyState>
      ) : !points.length ? (
        <EmptyState>Keine sichtbaren Datenreihen mit ausreichender Datenbasis.</EmptyState>
      ) : (
        <>
          <Plot {...(floating ? { className: 'body-plot' } : {})}>
            <svg
              ref={svg}
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              tabIndex={0}
              aria-label={`${title} (${unit}). Mit Pfeiltasten Messpunkte auswählen.`}
              aria-describedby={descriptionId}
              className="h-[260px] w-full rounded-lg bg-surface"
              style={{ height: expanded ? height : undefined, touchAction: 'pan-y' }}
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                event.preventDefault()
                setSelection(
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? points.length - 1
                      : Math.max(
                          0,
                          Math.min(
                            points.length - 1,
                            (selection ?? (event.key === 'ArrowRight' ? -1 : points.length)) +
                              (event.key === 'ArrowRight' ? 1 : -1),
                          ),
                        ),
                )
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== 'touch') setSelection(null)
              }}
              onBlur={() => setSelection(null)}
              onPointerMove={selectAt}
              onPointerDown={(event) => {
                event.currentTarget.focus({ preventScroll: true })
                selectAt(event)
              }}
            >
              <title>{title}</title>
              <desc>
                Kalendertage auf der horizontalen Achse, {unit} auf der vertikalen Achse. Lücken
                {series.some((s) => s.connectPoints)
                  ? 'werden bei Umfangsmessungen chronologisch verbunden.'
                  : 'werden nicht verbunden.'}
              </desc>
              {(expanded ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]).map((f) => {
                const value = min - pad + (max - min + 2 * pad) * f
                return (
                  <g key={f}>
                    <line
                      x1={left}
                      x2={right}
                      y1={y(value)}
                      y2={y(value)}
                      stroke="var(--line)"
                      opacity={expanded ? 0.65 : 1}
                    />
                    <text
                      x={left - 6}
                      y={y(value) + 4}
                      textAnchor="end"
                      fontSize="12"
                      fill="currentColor"
                    >
                      {formatValue ? formatValue(value) : formatNumber(value)}
                    </text>
                  </g>
                )
              })}
              <text x={left} y={height - 10} fontSize="12" fill="currentColor">
                {displayDay(period.start)}
              </text>
              {expanded &&
                width >= 500 &&
                end - start >= 5 &&
                Array.from({ length: width >= 850 ? 3 : 1 }, (_, i) => {
                  const f = (i + 1) / (width >= 850 ? 4 : 2)
                  const offset = Math.round((end - start - 1) * f)
                  return (
                    <text
                      key={i}
                      x={x(start + offset)}
                      y={height - 10}
                      textAnchor="middle"
                      fontSize="12"
                      fill="currentColor"
                    >
                      {displayDay(new Date((start + offset) * 86400000).toISOString().slice(0, 10))}
                    </text>
                  )
                })}
              {(!expanded || period.start !== period.end) && (
                <text x={right} y={height - 10} textAnchor="end" fontSize="12" fill="currentColor">
                  {displayDay(period.end)}
                </text>
              )}
              <text x={left} y={12} fontSize="12" fill="currentColor">
                {unit}
              </text>
              {shown.map((s) => (
                <g key={s.id} data-series-group={s.id} aria-label={s.label}>
                  <path
                    data-series={s.id}
                    d={path(s)}
                    fill={s.dots && !s.connectPoints ? s.color : 'none'}
                    stroke={s.color}
                    strokeWidth={s.dots && !s.connectPoints ? 0 : (s.width ?? 2.5)}
                    strokeDasharray={s.dash ?? (s.id === 'target' ? '5 5' : undefined)}
                  />
                  {s.connectPoints &&
                    s.points.map((p, i) => (
                      <circle key={i} cx={x(p.x)} cy={y(p.value)} r={4} fill={s.color} />
                    ))}
                  {!s.dots &&
                    !s.connectPoints &&
                    isolated(s).map((p, i) =>
                      s.id === 'target' ? (
                        <path
                          key={i}
                          d={`M${x(p.x)},${y(p.value) - 6}l6,6l-6,6l-6,-6Z`}
                          fill={s.color}
                          stroke="var(--card)"
                          strokeWidth={1}
                        />
                      ) : (
                        <circle
                          key={i}
                          cx={x(p.x)}
                          cy={y(p.value)}
                          r={4.5}
                          fill={s.color}
                          stroke="var(--card)"
                          strokeWidth={1}
                        />
                      ),
                    )}
                </g>
              ))}
              {labels.map((l) => (
                <text
                  key={l.cx}
                  x={l.cx}
                  y={l.cy}
                  fontSize={11}
                  pointerEvents="none"
                  textAnchor="middle"
                  fill="currentColor"
                  stroke="var(--card)"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {l.label}
                </text>
              ))}
              {selected && (
                <circle
                  cx={x(selected.x)}
                  cy={y(selected.value)}
                  r={5}
                  fill={selected.color}
                  stroke="var(--ink)"
                />
              )}
            </svg>
            {floating && caption}
          </Plot>
          {expanded && (
            <ul className="body-legend">
              {shown
                .filter((s) => s.points.length)
                .map((s) => (
                  <li key={s.id}>
                    <span
                      style={{
                        borderColor: s.color,
                        borderStyle: s.dash || s.id === 'target' ? 'dashed' : 'solid',
                      }}
                    />
                    {s.label}
                  </li>
                ))}
            </ul>
          )}
          {!floating && caption}
          {!compact && !floating && (
            <details>
              <summary className="min-h-11 cursor-pointer py-3 text-sm">
                Diagrammdaten als Text
              </summary>
              <ul className="space-y-2 text-sm">
                {points.slice(page * 50, (page + 1) * 50).map((p, i) => (
                  <li key={`${page}-${i}`}>
                    {displayDay(p.day)} · {p.series}:{' '}
                    {formatValue ? formatValue(p.value) : formatNumber(p.value) + ' ' + unit} ·{' '}
                    {sourceLabel(p.source)}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Vorherige Daten
                </Button>
                <Button
                  variant="secondary"
                  disabled={(page + 1) * 50 >= points.length}
                  onClick={() => setPage(page + 1)}
                >
                  Weitere Daten
                </Button>
              </div>
            </details>
          )}
        </>
      )}
    </figure>
  )
}
