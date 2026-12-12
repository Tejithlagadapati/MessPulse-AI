import { AlertCircle, Inbox, LoaderCircle, RefreshCw } from 'lucide-react'

export function PageLoading({ label = 'Loading your meals' }) {
  return (
    <div className="page-state page-state--loading" role="status" aria-live="polite">
      <LoaderCircle size={20} className="spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function PageError({ message, onRetry }) {
  return (
    <section className="page-state page-state--error" role="alert">
      <span className="page-state-icon"><AlertCircle size={19} aria-hidden="true" /></span>
      <div className="page-state-copy"><strong>We couldn’t load this information</strong><p>{message}</p></div>
      <button className="button button--quiet page-retry" type="button" onClick={onRetry}><RefreshCw size={14} aria-hidden="true" /> Try again</button>
    </section>
  )
}

export function PageEmpty({ title, message, icon: Icon = Inbox }) {
  return (
    <section className="page-state page-state--empty">
      <span className="page-state-icon"><Icon size={19} aria-hidden="true" /></span>
      <div className="page-state-copy"><strong>{title}</strong><p>{message}</p></div>
    </section>
  )
}
