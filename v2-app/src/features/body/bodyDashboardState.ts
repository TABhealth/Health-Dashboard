import { createContext, useContext } from 'react'
import type { Observation, Period } from './analytics/prepare'
export type BodyDashboardState = {
  period?: Period
  measurements: Observation[]
  status: 'loading' | 'ready' | 'error' | 'empty'
  refresh: () => void
}
export const BodyDashboardContext = createContext<BodyDashboardState>({
  status: 'empty',
  measurements: [],
  refresh: () => {},
})
export const useBodyDashboard = () => useContext(BodyDashboardContext)
