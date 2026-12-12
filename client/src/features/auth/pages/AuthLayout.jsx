import { UtensilsCrossed } from 'lucide-react'
import { Link } from 'react-router-dom'

export function AuthLayout({ children, eyebrow = 'Campus food intelligence' }) {
  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="MessPulse introduction">
        <Link className="brand brand--auth" to="/login" aria-label="MessPulse sign in">
          <span className="brand-mark"><UtensilsCrossed size={20} strokeWidth={2.2} aria-hidden="true" /></span>
          <span className="brand-copy"><strong>messpulse</strong><small>campus food intelligence</small></span>
        </Link>
        <div className="auth-story-copy">
          <span className="eyebrow eyebrow--light">{eyebrow}</span>
          <h1>Better meals.<br />Less waste.</h1>
          <p>A thoughtful way for campus communities and kitchen teams to plan each meal together.</p>
        </div>
        <div className="auth-story-foot"><span className="story-line" />Made for campus communities</div>
      </section>
      <section className="auth-panel">
        <div className="auth-panel-inner">{children}</div>
      </section>
    </main>
  )
}
