import { AppShell } from './AppShell'
import { Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Clock3, MessageSquareText } from 'lucide-react'

const navigationItems = [
  { to: '/app/student', label: 'Today’s meals', icon: LayoutDashboard, end: true },
  { to: '/app/student/history', label: 'Meal history', icon: Clock3, end: true },
  { to: '/app/student/feedback', label: 'Meal feedback', icon: MessageSquareText, end: true },
]

const sections = {
  '/app/student': 'Today’s meals',
  '/app/student/history': 'Meal history',
  '/app/student/feedback': 'Meal feedback',
}

export function StudentLayout() {
  const { pathname } = useLocation()
  return <AppShell role="STUDENT" home="/app/student" section={sections[pathname] || 'Student workspace'} navigationItems={navigationItems}><Outlet /></AppShell>
}
