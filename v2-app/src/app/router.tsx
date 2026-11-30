import { createBrowserRouter } from 'react-router-dom'
import { RootLayout } from '../layouts/RootLayout'
import { AppErrorPage } from '../pages/AppErrorPage'
import { HomePage } from '../pages/HomePage'
import { StatusPage } from '../pages/StatusPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <AppErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'status', element: <StatusPage /> },
    ],
  },
])
