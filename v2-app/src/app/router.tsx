import { createBrowserRouter } from 'react-router-dom'
import { RootLayout } from '../layouts/RootLayout'
import { AppErrorPage } from '../pages/AppErrorPage'
import { HomePage } from '../pages/HomePage'
import { StatusPage } from '../pages/StatusPage'
import { LoginPage } from '../pages/LoginPage'
import { PasswordPage } from '../pages/PasswordPage'
import { SettingsPage } from '../pages/SettingsPage'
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
          { index: true, element: <HomePage /> },
          { path: 'status', element: <StatusPage /> },
          { path: 'einstellungen', element: <SettingsPage /> },
        ],
      },
    ],
  },
])
