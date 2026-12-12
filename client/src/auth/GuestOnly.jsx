import { Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'
import { LoadingScreen } from '../components/states/LoadingScreen'

export function GuestOnly({ children }) {
  const { status, user } = useAuth()
  if (status === 'checking' || status === 'restoring') return <LoadingScreen />
  if (status === 'restore-error') return <Navigate to="/app" replace />
  if (status === 'authenticated' && user) return <Navigate to="/app" replace />
  return children
}
