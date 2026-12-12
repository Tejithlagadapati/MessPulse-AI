import { LoaderCircle } from 'lucide-react'

export function LoadingScreen({ label = 'Loading your workspace' }) {
  return (
    <main className="full-state" role="status" aria-live="polite">
      <span className="loading-mark"><LoaderCircle size={22} aria-hidden="true" /></span>
      <p>{label}</p>
    </main>
  )
}
