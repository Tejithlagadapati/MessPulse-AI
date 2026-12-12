import { useCallback } from 'react'
import { Building2, CircleAlert } from 'lucide-react'
import { listActiveHostels } from '../../../api/hostels.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { kitchenErrorMessage } from '../../kitchen/kitchen.data.js'

export function AdminHostelsPage() {
  const loader = useCallback(() => listActiveHostels(), [])
  const { data: hostels, loading, error, retry } = useAsyncResource(loader)
  return <>
    <div className="page-heading"><div><p className="eyebrow">Campus operations</p><h1>Hostels</h1><p className="page-subtitle">Active hostel directory from the existing public hostel-list API.</p></div></div>
    <section className="student-section"><div className="section-heading"><div><h2>Active hostels</h2><p>The current endpoint returns only each active hostel’s ID and name.</p></div></div>
      {loading && <PageLoading label="Loading active hostels" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
      {!loading && !error && hostels?.length === 0 && <PageEmpty title="No active hostels returned" message="No hostel records are currently available through the list API." icon={Building2} />}
      {!loading && !error && hostels?.length > 0 && <div className="hostel-card-grid">{hostels.map((hostel) => <article className="hostel-directory-card" key={hostel._id}><span className="student-stat-icon student-stat-icon--blue"><Building2 size={18} /></span><div><h3>{hostel.name}</h3><span className="status-pill meal-status--open">Active</span></div></article>)}</div>}
    </section>
    <section className="hostel-api-gap"><CircleAlert size={19} aria-hidden="true" /><div><h2>Hostel changes are unavailable here</h2><p>The backend currently has no authorized hostel create, edit, activate, or deactivate operations. This page does not show controls for unsupported actions.</p><ul><li>Create: an admin-authorized <code>POST /api/hostels</code> with validated name and location.</li><li>Edit: an admin-authorized <code>PATCH /api/hostels/:id</code> for name and location.</li><li>Activation: the same admin-authorized update API must support status transitions between ACTIVE and INACTIVE.</li><li>Directory: an admin endpoint returning active and inactive hostels, including status and location, is needed for full management.</li></ul></div></section>
  </>
}
