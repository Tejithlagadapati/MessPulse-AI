import { useCallback, useEffect, useMemo, useState } from 'react'
import { endCurrentSession, restoreStoredSession, signInWithCredentials } from './session.js'
import { AuthContext } from './AuthContext.js'

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('checking')
  const [user, setUser] = useState(null)
  const [restoreError, setRestoreError] = useState('')

  const restoreSession = useCallback(async () => {
    setRestoreError('')
    setStatus('restoring')
    const result = await restoreStoredSession()
    if (result.status === 'anonymous') {
      setUser(null)
      setRestoreError('')
      setStatus('anonymous')
      return
    }
    if (result.status === 'authenticated') {
      setUser(result.user)
      setStatus('authenticated')
      setRestoreError('')
    } else {
      setRestoreError('We could not verify your saved session. Check the server connection and retry.')
      setStatus('restore-error')
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
      setRestoreError('')
      setStatus('anonymous')
    }
    window.addEventListener('messpulse:unauthorized', handleUnauthorized)
    let active = true
    Promise.resolve().then(() => {
      if (active) restoreSession()
    })
    return () => {
      active = false
      window.removeEventListener('messpulse:unauthorized', handleUnauthorized)
    }
  }, [restoreSession])

  const signIn = useCallback(async (credentials) => {
    const signedInUser = await signInWithCredentials(credentials)
    setUser(signedInUser)
    setRestoreError('')
    setStatus('authenticated')
    return signedInUser
  }, [])

  const signOut = useCallback(async () => {
    await endCurrentSession()
    setUser(null)
    setRestoreError('')
    setStatus('anonymous')
  }, [])

  const value = useMemo(() => ({
    status,
    user,
    restoreError,
    signIn,
    signOut,
    retrySessionRestore: restoreSession,
  }), [status, user, restoreError, signIn, signOut, restoreSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
