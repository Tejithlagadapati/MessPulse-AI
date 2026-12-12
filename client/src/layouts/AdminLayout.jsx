import { AppShell } from './AppShell'
import { Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Utensils, Building2, ChartNoAxesCombined, MessageSquareText } from 'lucide-react'

const navigationItems = [
  { to: '/app/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/admin/meals', label: 'Meals', icon: Utensils },
  { to: '/app/admin/hostels', label: 'Hostels', icon: Building2 },
  { to: '/app/admin/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/app/admin/feedback', label: 'Feedback', icon: MessageSquareText },
]

const sections = {
  '/app/admin': 'Campus overview',
  '/app/admin/meals': 'Meal management',
  '/app/admin/hostels': 'Hostel directory',
  '/app/admin/analytics': 'Operational analytics',
  '/app/admin/feedback': 'Feedback insights',
}

export function AdminLayout() {
  const { pathname } = useLocation()
  return <AppShell role="ADMIN" home="/app/admin" section={sections[pathname] || 'Campus operations'} navigationItems={navigationItems}><Outlet /></AppShell>
}
