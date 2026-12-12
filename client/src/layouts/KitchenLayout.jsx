import { AppShell } from './AppShell'
import { Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Utensils, ClipboardList, CookingPot, MessageSquareText } from 'lucide-react'

const navigationItems = [
  { to: '/app/kitchen', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/app/kitchen/meals', label: 'Meals', icon: Utensils },
  { to: '/app/kitchen/preparation', label: 'Preparation', icon: CookingPot },
  { to: '/app/kitchen/records', label: 'Kitchen records', icon: ClipboardList },
  { to: '/app/kitchen/feedback', label: 'Feedback', icon: MessageSquareText },
]

const sections = {
  '/app/kitchen': 'Kitchen dashboard',
  '/app/kitchen/meals': 'Meal management',
  '/app/kitchen/preparation': 'Preparation plan',
  '/app/kitchen/records': 'Kitchen records',
  '/app/kitchen/feedback': 'Feedback insights',
}

export function KitchenLayout() {
  const { pathname } = useLocation()
  const section = sections[pathname] || (pathname.startsWith('/app/kitchen/preparation/') ? sections['/app/kitchen/preparation'] : pathname.startsWith('/app/kitchen/feedback') ? sections['/app/kitchen/feedback'] : 'Kitchen operations')
  return <AppShell role="KITCHEN_STAFF" home="/app/kitchen" section={section} navigationItems={navigationItems}><Outlet /></AppShell>
}
