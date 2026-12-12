import { CheckCircle2, UtensilsCrossed } from 'lucide-react'
import { useAuth } from '../../auth/useAuth'
import { roleLabels } from '../../utils/roles'

const workspaceCopy = {
  STUDENT: {
    kicker: 'Your campus dining',
    title: 'Your dining workspace is ready',
    description: 'Your account is connected. Meal schedules, check-ins and feedback will be available here in the next implementation phase.',
  },
  KITCHEN_STAFF: {
    kicker: 'Kitchen operations',
    title: 'Your kitchen workspace is ready',
    description: 'Your account is connected. Meal management, preparation recommendations and service records will be available here in the next implementation phase.',
  },
  ADMIN: {
    kicker: 'Campus operations',
    title: 'Your campus workspace is ready',
    description: 'Your account is connected. Hostel management, campus meal operations and analytics will be available here in the next implementation phase.',
  },
}

export function WorkspacePage({ role }) {
  const { user } = useAuth()
  const copy = workspaceCopy[role]
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{copy.kicker}</p>
          <h1>{copy.title}</h1>
          <p className="page-subtitle">Welcome, {user?.name}. You are signed in as {roleLabels[role]}.</p>
        </div>
      </div>
      <section className="welcome-card" aria-labelledby="welcome-title">
        <div className="welcome-art" aria-hidden="true"><UtensilsCrossed size={28} strokeWidth={1.6} /></div>
        <div className="welcome-content">
          <span className="status-pill"><CheckCircle2 size={14} aria-hidden="true" /> Account connected</span>
          <h2 id="welcome-title">A clear view of campus dining starts here</h2>
          <p>{copy.description}</p>
        </div>
      </section>
    </>
  )
}
