import type { Tables } from '../../lib/database.types'
import { portion, type Amounts } from './model'
type Row = Tables<'nutrition_records'>
export type Item = Amounts & {
  name: string
  quantity: number
  unit: 'g' | 'ml' | 'portion'
  externalCode?: string
  importedAt?: string
  preparation: string
}
export const itemsOf = (r: Row) => r.items as unknown as Item[]
export const valuesOf = (item: Item) => portion(item, item.unit === 'portion' ? 100 : item.quantity)
