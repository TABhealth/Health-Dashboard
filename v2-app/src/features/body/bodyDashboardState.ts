import { createContext, useContext } from 'react'
import type { BodySnapshot } from './model'
import type { analyzeBody } from './analytics/analyze'
export type BodyDashboardState = {
  snapshot?: BodySnapshot
  analysis?: ReturnType<typeof analyzeBody>
  change: number | null
  changeLabel: string
  status: 'loading' | 'ready' | 'error' | 'empty'
  refresh: () => void
}
export const BodyDashboardContext = createContext<BodyDashboardState>({
  status: 'empty',
  change: null,
  changeLabel: '',
  refresh: () => {},
})
export const useBodyDashboard = () => useContext(BodyDashboardContext)
