import { createContext, useContext } from 'react'
export type ThemePreference = 'light' | 'dark' | 'system'
export const ThemeContext = createContext<{
  preference: ThemePreference
  setPreference: (value: ThemePreference) => void
}>({ preference: 'system', setPreference: () => {} })
export const useTheme = () => useContext(ThemeContext)
