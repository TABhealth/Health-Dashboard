export const nutrients = {
  kcal: 'Kalorien',
  protein: 'Protein',
  carbs: 'Kohlenhydrate',
  fat: 'Fett',
  sugar: 'Zucker',
  fibre: 'Ballaststoffe',
} as const

export type Nutrient = keyof typeof nutrients
export type Amounts = Record<Nutrient, number | null>
export const nutrientKeys = Object.keys(nutrients) as Nutrient[]

export function amounts(read: (key: Nutrient) => number | null): Amounts {
  return Object.fromEntries(nutrientKeys.map((key) => [key, read(key)])) as Amounts
}

export function portion(perHundred: Amounts, quantity: number): Amounts {
  if (!Number.isFinite(quantity) || quantity <= 0) throw Error('Bitte Menge prüfen.')
  return amounts((key) => {
    const value = perHundred[key]
    if (value === null) return null
    if (!Number.isFinite(value) || value < 0) throw Error('Bitte Nährwerte prüfen.')
    return (value * quantity) / 100
  })
}

export function summarize(rows: readonly Amounts[], key: Nutrient) {
  const known = rows.flatMap((row) => (row[key] === null ? [] : [row[key]]))
  return {
    value: known.length ? known.reduce((sum, value) => sum + value, 0) : null,
    complete: rows.length > 0 && known.length === rows.length,
  }
}
