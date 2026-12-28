import { lazy } from 'react'
export const HomePage = lazy(() =>
  import('../pages/HomePage').then((m) => ({ default: m.HomePage })),
)
export const MobilityPage = lazy(() =>
  import('../features/mobility/MobilityPage').then((m) => ({ default: m.MobilityPage })),
)
export const SupplementsPage = lazy(() =>
  import('../pages/SupplementsPage').then((m) => ({ default: m.SupplementsPage })),
)
export const ApplePage = lazy(() =>
  import('../features/apple-health/ApplePage').then((m) => ({ default: m.ApplePage })),
)
export const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
export const RoutinesPage = lazy(() =>
  import('../pages/RoutinesPage').then((m) => ({ default: m.RoutinesPage })),
)
export const BodyPage = lazy(() =>
  import('../pages/BodyPage').then((m) => ({ default: m.BodyPage })),
)
export const StrengthPage = lazy(() =>
  import('../pages/StrengthPage').then((m) => ({ default: m.StrengthPage })),
)
export const NutritionPage = lazy(() =>
  import('../pages/NutritionPage').then((m) => ({ default: m.NutritionPage })),
)

export const TrackerPage = lazy(() =>
  import('../pages/HomePage').then((m) => ({ default: m.TrackerPage })),
)
