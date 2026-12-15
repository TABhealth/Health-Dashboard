import { MobilityPage } from '../features/mobility/MobilityPage'
import { SupplementsPage } from '../pages/SupplementsPage'
import { ApplePage } from '../features/apple-health/ApplePage'
import { createBrowserRouter } from 'react-router-dom'
import { RootLayout } from '../layouts/RootLayout'
import { AppErrorPage } from '../pages/AppErrorPage'
import { HomePage } from '../pages/HomePage'
import { StatusPage } from '../pages/StatusPage'
import { LoginPage } from '../pages/LoginPage'
import { PasswordPage } from '../pages/PasswordPage'
import { SettingsPage } from '../pages/SettingsPage'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'
import { navigationGroups } from '../config/navigation'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { RoutinesPage } from '../pages/RoutinesPage'
import { BodyPage } from '../pages/BodyPage'
import { StrengthPage } from '../pages/StrengthPage'
import { NutritionPage } from '../pages/NutritionPage'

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
          { index: true, element: <HomePage /> },
          { path: 'status', element: <StatusPage /> },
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
          ...navigationGroups.flatMap((group) =>
            group.items
              .filter(
                ([, path]) =>
                  ![
                    '/',
                    '/einstellungen',
                    '/mein-tag',
                    '/wochenplan',
                    '/routinen',
                    '/koerper',
                    '/ernaehrung',
                    '/krafttraining',
                    '/mobilitaet',
                    '/supplements',
                    '/vitalwerte',
                    '/schlaf',
                    '/aktivitaet',
                  ].includes(path),
              )
              .map(([title, path]) => ({
                path: path.slice(1),
                element: <PlaceholderPage title={title} />,
              })),
          ),
        ],
      },
    ],
  },
])
