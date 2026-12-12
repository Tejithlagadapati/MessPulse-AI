import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'
import { hasRequiredRole } from './access.js'

export function RequireRole({ roles }) {
  const { user } = useAuth()
  if (!hasRequiredRole(user, roles)) return <Navigate to="/app" replace />
  return <Outlet />
}
