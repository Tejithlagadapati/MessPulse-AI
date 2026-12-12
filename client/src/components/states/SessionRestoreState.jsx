import { AlertCircle, RefreshCw } from 'lucide-react'
import { useAuth } from '../../auth/useAuth'

export function SessionRestoreState() {
  const { restoreError, retrySessionRestore, signOut, status } = useAuth()
  return (
    <main className="full-state">
      <section className="state-card" role="alert">
        <span className="state-icon state-icon--coral"><AlertCircle size={22} aria-hidden="true" /></span>
        <p className="eyebrow">Session check</p>
        <h1>We couldn’t restore your session</h1>
        <p className="state-copy">{restoreError}</p>
        <div className="state-actions">
          <button className="button button--primary" type="button" onClick={retrySessionRestore} disabled={status === 'restoring'}>
            <RefreshCw size={16} aria-hidden="true" /> Try again
          </button>
          <button className="button button--quiet" type="button" onClick={signOut}>Sign out</button>
        </div>
      </section>
    </main>
  )
}
