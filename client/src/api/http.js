import axios from 'axios'

export const ACCESS_TOKEN_KEY = 'messpulse.accessToken'

export const http = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

export function getAccessToken() {
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY)
}

export function saveAccessToken(token) {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token)
}

export function clearAccessToken() {
  window.sessionStorage.removeItem(ACCESS_TOKEN_KEY)
}

http.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = /\/auth\/login\/?$/.test(error.config?.url || '')
    const hadSessionToken = Boolean(error.config?.headers?.Authorization)
    if (error.response?.status === 401 && hadSessionToken && !isLoginRequest) {
      clearAccessToken()
      window.dispatchEvent(new Event('messpulse:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function unwrap(response) {
  if (!response.data?.success) {
    const error = new Error(response.data?.error?.message || 'The server returned an unexpected response.')
    error.code = response.data?.error?.code || 'INVALID_RESPONSE'
    throw error
  }
  return response.data.data
}

export function getApiError(error) {
  return {
    code: error.response?.data?.error?.code || error.code || 'NETWORK_ERROR',
    message: error.response?.data?.error?.message || error.message || 'Unable to reach the service. Check your connection and try again.',
    status: error.response?.status,
  }
}
