import { MfaGate } from './Mfa'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function ProtectedRoute() {
  const { session, loading } = useAuth()
  if (loading) return <p role="status">Sitzung wird geprüft …</p>
  if (!session) return <Navigate to="/login" replace />
  return (
    <MfaGate key={session.user.id}>
      <Outlet />
    </MfaGate>
  )
}
