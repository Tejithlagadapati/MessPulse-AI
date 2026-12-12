import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Building2, CheckCircle2, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getApiError } from '../../../api/http'
import { listActiveHostels } from '../../../api/hostels.api'
import { registerStudent } from '../../../api/auth.api'
import { AuthLayout } from './AuthLayout'

export function RegisterPage() {
  const [hostels, setHostels] = useState([])
  const [loadingHostels, setLoadingHostels] = useState(true)
  const [hostelError, setHostelError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [hostelId, setHostelId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [registered, setRegistered] = useState(false)

  const loadHostels = useCallback(async () => {
    setLoadingHostels(true)
    setHostelError('')
    try {
      const activeHostels = await listActiveHostels()
      setHostels(activeHostels)
      setHostelId((current) => activeHostels.some((hostel) => hostel._id === current) ? current : '')
    } catch (error) {
      setHostels([])
      setHostelError(getApiError(error).message || 'Unable to load active hostels.')
    } finally {
      setLoadingHostels(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => active && loadHostels())
    return () => { active = false }
  }, [loadHostels, reloadKey])

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitError('')
    if (!name.trim()) {
      setSubmitError('Enter your name to continue.')
      return
    }
    if (!hostels.some((hostel) => hostel._id === hostelId)) {
      setSubmitError('Choose an active hostel from the list before creating your account.')
      return
    }

    setSubmitting(true)
    try {
      await registerStudent({ name: name.trim(), email: email.trim(), password, hostelId })
      setRegistered(true)
    } catch (error) {
      const apiError = getApiError(error)
      setSubmitError(apiError.code === 'DUPLICATE_EMAIL'
        ? 'An account with this email already exists. Try signing in instead.'
        : apiError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit = !submitting && !loadingHostels && !hostelError && hostels.length > 0 && Boolean(hostelId)

  return (
    <AuthLayout eyebrow="Student account setup">
      {registered ? (
        <div className="registration-success" role="status">
          <span className="success-icon"><CheckCircle2 size={23} aria-hidden="true" /></span>
          <p className="eyebrow">Account created</p>
          <h2>Your student account is ready</h2>
          <p>Sign in with your new campus credentials to continue.</p>
          <Link className="button button--primary auth-submit link-button" to="/login">Continue to sign in</Link>
        </div>
      ) : (
        <>
          <div className="auth-heading">
            <p className="eyebrow">Join your campus</p>
            <h2>Create a student account</h2>
            <p>Choose your hostel and use your campus email to get started.</p>
          </div>
          <form className="auth-form registration-form" onSubmit={handleSubmit}>
            {submitError && <div className="form-alert" role="alert">{submitError}</div>}

            <label className="field-label" htmlFor="student-name">Full name</label>
            <input className="form-control" id="student-name" name="name" type="text" autoComplete="name" required minLength={1} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} disabled={submitting} />

            <label className="field-label" htmlFor="student-email">Campus email</label>
            <input className="form-control" id="student-email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@campus.edu" value={email} onChange={(event) => setEmail(event.target.value)} disabled={submitting} />

            <label className="field-label" htmlFor="student-password">Password</label>
            <input className="form-control" id="student-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} disabled={submitting} />

            <label className="field-label" htmlFor="student-hostel">Hostel</label>
            <div className="select-wrap">
              <Building2 size={17} aria-hidden="true" />
              <select id="student-hostel" name="hostelId" required value={hostelId} onChange={(event) => setHostelId(event.target.value)} disabled={loadingHostels || Boolean(hostelError) || hostels.length === 0 || submitting}>
                <option value="">{loadingHostels ? 'Loading active hostels…' : 'Select your hostel'}</option>
                {hostels.map((hostel) => <option key={hostel._id} value={hostel._id}>{hostel.name}</option>)}
              </select>
              {loadingHostels && <LoaderCircle className="spin select-spinner" size={16} aria-hidden="true" />}
            </div>
            {hostelError && (
              <div className="load-error" role="alert">
                <span>Hostels could not be loaded. {hostelError}</span>
                <button type="button" className="retry-link" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>
              </div>
            )}
            {!loadingHostels && !hostelError && hostels.length === 0 && (
              <p className="empty-hostels" role="status">No active hostels are available for registration right now.</p>
            )}

            <button className="button button--primary auth-submit" type="submit" disabled={!canSubmit}>
              {submitting ? <><LoaderCircle className="spin" size={17} aria-hidden="true" /> Creating account…</> : 'Create student account'}
            </button>
          </form>
          <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
        </>
      )}
      <p className="auth-note"><ArrowLeft size={12} aria-hidden="true" /> Student accounts only. Staff and admin accounts are provisioned by campus administrators.</p>
    </AuthLayout>
  )
}
