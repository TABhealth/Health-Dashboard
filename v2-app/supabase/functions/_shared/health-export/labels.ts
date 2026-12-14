// Compare complete labels only. Never infer a stage from a quantity or a partial match.
const sleepLabels: Record<string, string[]> = {
  Awake: ['awake', 'wach', 'wachphase'],
  Asleep: [
    'asleep',
    'schlaf',
    'schlafend',
    'eingeschlafen',
    'asleep unspecified',
    'schlaf nicht spezifiziert',
    'schlafend nicht spezifiziert',
  ],
  'In Bed': ['in bed', 'im bett', 'bettzeit'],
  Core: ['core', 'asleep core', 'kern', 'kernschlaf', 'core sleep', 'schlafend kern'],
  Deep: ['deep', 'asleep deep', 'tief', 'tiefschlaf', 'deep sleep', 'schlafend tief'],
  REM: ['rem', 'asleep rem', 'rem schlaf', 'rem sleep', 'schlafend rem'],
  Unspecified: [
    'unspecified',
    'nicht spezifiziert',
    'unspezifiziert',
    'unbestimmt',
    'nicht angegeben',
  ],
}
function label(value: string) {
  return value
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[\s_()‐‑–-]+/gu, '')
}
const stages = new Map(
  Object.entries(sleepLabels).flatMap(([key, labels]) =>
    labels.map((v) => [label(v), key] as const),
  ),
)
export function sleepStage(value: unknown) {
  return typeof value === 'string' ? stages.get(label(value)) : undefined
}

// Explicit spelling variants for the same dimensions, no conversion of absolute oxygen uptake.
const oxygen = new Set([
  'ml/kg/min',
  'ml/min/kg',
  'ml/(kg·min)',
  'ml/(min·kg)',
  'ml/kg·min',
  'ml/min·kg',
  'ml·kg⁻¹·min⁻¹',
  'ml·min⁻¹·kg⁻¹',
  'mlkg⁻¹min⁻¹',
  'mlmin⁻¹kg⁻¹',
  'ml·kg-1·min-1',
  'ml·min-1·kg-1',
  'ml·kg^-1·min^-1',
  'ml·min^-1·kg^-1',
  'mlprokgundminute',
  'mlprominuteundkg',
  'milliliterprokilogrammundminute',
  'milliliterprominuteundkilogramm',
  'millilitersperkilogramperminute',
])
export function sampleUnit(metric: string, raw: string) {
  const unit = raw.normalize('NFC').trim()
  if (metric === 'vo2_max') {
    const key = unit
      .replace(/^([Mm]illiliters?|m[lL])\s+(pro|per)\s+.+$/u, (word) => word.toLowerCase())
      .replace(/kg\s+(?=Min\.|min\))/gu, 'kg·')
      .replace(/[\s\u200b]+/gu, '')
      .replaceAll('ℓ', 'l')
      .replace(/^mL/, 'ml')
      .replace(/[•⋅∙×*]/gu, '·')
      .replace(/[⁄∕]/gu, '/')
      .replaceAll('Min.', 'min')
      .replaceAll('min.', 'min')
      .replaceAll('−', '-')
    if (oxygen.has(key)) return 'mL/min·kg'
  }
  if (metric === 'weight' || metric === 'lean_body_mass') {
    if (['kg', 'Kilogramm', 'kilogram', 'kilograms', 'Kilogram'].includes(unit)) return 'kg'
    if (['lb', 'lbs', 'lb.', 'lbs.', 'pound', 'pounds'].includes(unit)) return 'lb'
  }
  if (
    metric === 'body_fat_percentage' &&
    ['%', 'Prozent', 'percent', 'Percent', '％'].includes(unit)
  )
    return '%'
  if (
    metric === 'sleep_analysis' &&
    ['hr', 'hrs', 'h', 'Std.', 'Std', 'Stunden', 'Stunde', 'hours', 'hour'].includes(unit)
  )
    return 'hr'
  return raw
}
export function workoutUnit(raw: unknown) {
  if (typeof raw !== 'string') return ''
  const unit = raw.trim()
  const labels: Record<string, string> = {
    'km/Std.': 'km/h',
    'km/Std': 'km/h',
    'km/h': 'km/h',
    'mi/h': 'mi/hr',
    'km/hr': 'km/hr',
    kcal: 'kcal',
    Kilokalorien: 'kcal',
    Kilometer: 'km',
    Meter: 'm',
    Meilen: 'mi',
    km: 'km',
    Kilojoule: 'kJ',
    Schritte: 'count',
    Anzahl: 'count',
    'Schläge/min': 'count/min',
    BPM: 'bpm',
    'km pro Stunde': 'km/h',
  }
  return Object.hasOwn(labels, unit) ? labels[unit] : unit
}
