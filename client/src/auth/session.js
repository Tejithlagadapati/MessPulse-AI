import * as authApi from '../api/auth.api.js'
import { clearAccessToken, getAccessToken, saveAccessToken } from '../api/http.js'

export async function signInWithCredentials(credentials) {
  const result = await authApi.login(credentials)
  saveAccessToken(result.token)
  return result.user
}

export async function restoreStoredSession() {
  if (!getAccessToken()) return { status: 'anonymous' }
  try {
    const result = await authApi.getCurrentUser()
    return { status: 'authenticated', user: result.user }
  } catch (error) {
    if (error.response?.status === 401) {
      clearAccessToken()
      return { status: 'anonymous' }
    }
    return { status: 'restore-error' }
  }
}

export async function endCurrentSession() {
  try {
    if (getAccessToken()) await authApi.logout()
  } catch {
    // Stateless logout is client-side: clearing the tab's token ends this session here.
  } finally {
    clearAccessToken()
  }
}
