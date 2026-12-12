import { useState } from 'react'
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getApiError } from '../../../api/http'
import { useAuth } from '../../../auth/useAuth'
import { AuthLayout } from './AuthLayout'
import { roleHome } from '../../../utils/roles'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = await signIn({ email: email.trim(), password })
      const requestedPath = location.state?.from
      navigate(requestedPath || roleHome[user.role] || '/app', { replace: true })
    } catch (requestError) {
      const apiError = getApiError(requestError)
      setError(apiError.status === 401 ? 'The email or password is incorrect. Check your details and try again.' : apiError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <div className="auth-heading">
        <p className="eyebrow">Welcome back</p>
        <h2>Sign in to MessPulse</h2>
        <p>Use your campus account to continue to your workspace.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <label className="field-label" htmlFor="email">Email address</label>
        <div className="input-wrap">
          <Mail size={17} aria-hidden="true" />
          <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} disabled={loading} />
        </div>
        <div className="field-row"><label className="field-label" htmlFor="password">Password</label></div>
        <div className="input-wrap">
          <LockKeyhole size={17} aria-hidden="true" />
          <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required maxLength={128} placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={loading} />
          <button className="input-action" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} disabled={loading}>
            {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        </div>
        <button className="button button--primary auth-submit" type="submit" disabled={loading || !email.trim() || !password}>
          {loading ? <><LoaderCircle className="spin" size={17} aria-hidden="true" /> Signing in…</> : 'Sign in'}
        </button>
      </form>
      <p className="auth-switch">New to MessPulse? <Link to="/register">Create a student account</Link></p>
      <p className="auth-note">Kitchen staff and administrators should use their provisioned campus credentials.</p>
    </AuthLayout>
  )
}
