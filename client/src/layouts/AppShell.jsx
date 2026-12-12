import { AppSidebar } from '../components/navigation/AppSidebar'
import { AppTopbar } from '../components/navigation/AppTopbar'

export function AppShell({ role, home, section, navigationItems, children }) {
  return (
    <div className="app-shell">
      <AppSidebar role={role} home={home} navigationItems={navigationItems} />
      <div className="main-column">
        <AppTopbar section={section} />
        <main className="content">{children}</main>
      </div>
    </div>
  )
}
