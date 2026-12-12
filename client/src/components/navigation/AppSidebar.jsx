import { Clock3, LayoutDashboard, MessageSquareText, Utensils, UtensilsCrossed } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { roleLabels } from '../../utils/roles'

const studentNavigation = [
  { to: '/app/student', label: 'Today’s meals', icon: LayoutDashboard, end: true },
  { to: '/app/student/history', label: 'Meal history', icon: Clock3 },
  { to: '/app/student/feedback', label: 'Meal feedback', icon: MessageSquareText },
]

export function AppSidebar({ role, home, navigationItems }) {
  const items = navigationItems || (role === 'STUDENT'
    ? studentNavigation
    : [{ to: home, label: 'Workspace home', icon: LayoutDashboard, end: true }])
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <Link className="brand" to={home} aria-label="MessPulse workspace home">
        <span className="brand-mark"><UtensilsCrossed size={20} strokeWidth={2.2} aria-hidden="true" /></span>
        <span className="brand-copy"><strong>messpulse</strong><small>campus food intelligence</small></span>
      </Link>
      <div className="sidebar-workspace">
        <span className="overline">Workspace</span>
        <div className="workspace-label"><Utensils size={15} aria-hidden="true" />{roleLabels[role]}</div>
      </div>
      <div className="navgroup">
        <span className="nav-label">Overview</span>
        <nav className="side-nav">
          {items.map(({ to, label, icon: Icon, end = false }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="sidebar-foot">
        <span className="online-dot" aria-hidden="true" />
        <span><strong>Session active</strong><small>Signed in securely</small></span>
      </div>
    </aside>
  )
}
