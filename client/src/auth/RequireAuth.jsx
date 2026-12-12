import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth'
import { LoadingScreen } from '../components/states/LoadingScreen'
import { SessionRestoreState } from '../components/states/SessionRestoreState'
import { getAuthRouteDecision } from './access.js'

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  const decision = getAuthRouteDecision(status)
  if (decision === 'loading') return <LoadingScreen />
  if (decision === 'restore-error') return <SessionRestoreState />
  if (decision === 'sign-in') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
