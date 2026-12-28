import {
  TrackerPage,
  HomePage,
  MobilityPage,
  SupplementsPage,
  ApplePage,
  SettingsPage,
  RoutinesPage,
  BodyPage,
  StrengthPage,
  NutritionPage,
} from './screens'
import { createBrowserRouter } from 'react-router-dom'
import { RootLayout } from '../layouts/RootLayout'
import { AppErrorPage } from '../pages/AppErrorPage'

import { LoginPage } from '../pages/LoginPage'
import { PasswordPage } from '../pages/PasswordPage'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <AppErrorPage /> },
  { path: '/passwort', element: <PasswordPage />, errorElement: <AppErrorPage /> },
  {
    element: <ProtectedRoute />,
    errorElement: <AppErrorPage />,
    children: [
      {
        path: '/',
        element: <RootLayout />,
        errorElement: <AppErrorPage />,
        children: [
          { path: 'aktivitaetstracker', element: <TrackerPage /> },
          { index: true, element: <HomePage /> },
          { path: 'einstellungen', element: <SettingsPage /> },
          { path: 'mein-tag', element: <RoutinesPage /> },
          { path: 'wochenplan', element: <RoutinesPage mode="week" /> },
          { path: 'routinen', element: <RoutinesPage mode="manage" /> },
          { path: 'koerper', element: <BodyPage /> },
          { path: 'mobilitaet', element: <MobilityPage /> },
          { path: 'supplements', element: <SupplementsPage /> },
          { path: 'krafttraining', element: <StrengthPage /> },
          { path: 'ernaehrung', element: <NutritionPage /> },
          ...(['vitalwerte', 'schlaf', 'aktivitaet'] as const).map((section) => ({
            path: section,
            element: <ApplePage section={section} />,
          })),
        ],
      },
    ],
  },
])
