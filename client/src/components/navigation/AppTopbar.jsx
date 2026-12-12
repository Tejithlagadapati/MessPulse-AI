import { LogOut } from 'lucide-react'
import { useAuth } from '../../auth/useAuth'
import { getInitials, roleLabels } from '../../utils/roles'

export function AppTopbar({ section }) {
  const { user, signOut } = useAuth()
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())

  return (
    <header className="topbar">
      <div className="breadcrumb"><span>Workspace</span><span className="crumb-divider">/</span><strong>{section}</strong></div>
      <div className="top-actions">
        <time className="top-date" dateTime={new Date().toISOString().slice(0, 10)}>{today}</time>
        <div className="profile" title={user?.email || ''}>
          <span className="avatar" aria-hidden="true">{getInitials(user?.name)}</span>
          <span className="profile-copy"><strong>{user?.name}</strong><small>{roleLabels[user?.role] || 'Member'}</small></span>
        </div>
        <button className="sign-out-button" type="button" onClick={signOut} aria-label="Sign out">
          <LogOut size={16} aria-hidden="true" /><span>Sign out</span>
        </button>
      </div>
    </header>
  )
}
