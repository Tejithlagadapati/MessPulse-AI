import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { AxiosError } from 'axios'
import { endCurrentSession, restoreStoredSession, signInWithCredentials } from '../src/auth/session.js'
import { getAuthRouteDecision, hasRequiredRole } from '../src/auth/access.js'
import { ACCESS_TOKEN_KEY, http } from '../src/api/http.js'
import { listActiveHostels } from '../src/api/hostels.api.js'
import { registerStudent } from '../src/api/auth.api.js'

const token = 'signed-test-token'
const user = { name: 'Test Student', email: 'student@example.edu', role: 'STUDENT', hostelId: 'hostel-ref' }
const storage = new Map()
const handlers = new Map()
const dispatched = []
let backendMode = 'online'
let observedRequests = []

globalThis.window = {
  sessionStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  },
  addEventListener: (name, handler) => handlers.set(name, handler),
  removeEventListener: (name) => handlers.delete(name),
  dispatchEvent: (event) => {
    dispatched.push(event.type)
    handlers.get(event.type)?.(event)
    return true
  },
}

before(() => {
  http.defaults.adapter = async (config) => {
    const data = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    observedRequests.push({ url: config.url, method: config.method, data, authorization: config.headers.Authorization })
    let status = 200
    let responseData
    if (backendMode === 'offline') {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    }
    if (config.url === '/auth/login') {
      responseData = { success: true, data: { token, user } }
    } else if (config.url === '/auth/me') {
      if (backendMode === 'expired') {
        status = 401
        responseData = { success: false, error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' } }
      } else {
        responseData = { success: true, data: { user } }
      }
    } else if (config.url === '/auth/logout') {
      responseData = { success: true, message: 'Logged out. Discard the bearer token on the client.' }
    } else if (config.url === '/hostels') {
      responseData = { success: true, data: { hostels: [{ _id: 'hostel-real-id', name: 'Maple House' }] } }
    } else if (config.url === '/auth/register') {
      responseData = { success: true, data: { token: 'new-test-token', user: { ...user, name: data.name, email: data.email, hostelId: data.hostelId } } }
    } else {
      status = 404
      responseData = { success: false, error: { code: 'NOT_FOUND', message: 'Unknown test route' } }
    }
    const response = { data: responseData, status, statusText: status === 200 ? 'OK' : 'Unauthorized', headers: {}, config }
    if (status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, undefined, response)
    return response
  }
})

after(() => {
  delete globalThis.window
})

test('login posts credentials and stores the returned token only in sessionStorage', async () => {
  observedRequests = []
  const signedIn = await signInWithCredentials({ email: user.email, password: 'correct-password' })
  assert.deepEqual(signedIn, user)
  assert.equal(storage.get(ACCESS_TOKEN_KEY), token)
  assert.deepEqual(observedRequests[0].data, { email: user.email, password: 'correct-password' })
  assert.equal(observedRequests[0].authorization, undefined)
})

test('session restoration calls /auth/me with the bearer token and preserves the authenticated user', async () => {
  observedRequests = []
  const result = await restoreStoredSession()
  assert.deepEqual(result, { status: 'authenticated', user })
  assert.equal(observedRequests[0].url, '/auth/me')
  assert.equal(observedRequests[0].authorization, `Bearer ${token}`)
})

test('logout calls the existing endpoint and clears the tab token', async () => {
  observedRequests = []
  await endCurrentSession()
  assert.equal(observedRequests[0].url, '/auth/logout')
  assert.equal(observedRequests[0].authorization, `Bearer ${token}`)
  assert.equal(storage.has(ACCESS_TOKEN_KEY), false)
})

test('hostel selector data comes from the public hostels API', async () => {
  observedRequests = []
  const hostels = await listActiveHostels()
  assert.deepEqual(hostels, [{ _id: 'hostel-real-id', name: 'Maple House' }])
  assert.equal(observedRequests[0].url, '/hostels')
  assert.equal(observedRequests[0].authorization, undefined)
})

test('registration submits the selected real hostel ID with the validated student fields', async () => {
  observedRequests = []
  const payload = { name: 'New Student', email: 'new@example.edu', password: 'valid-pass-123', hostelId: 'hostel-real-id' }
  const result = await registerStudent(payload)
  assert.equal(observedRequests[0].url, '/auth/register')
  assert.deepEqual(observedRequests[0].data, payload)
  assert.equal(result.user.hostelId, 'hostel-real-id')
})

test('an expired token clears the session and dispatches unauthorized', async () => {
  storage.set(ACCESS_TOKEN_KEY, token)
  backendMode = 'expired'
  const result = await restoreStoredSession()
  assert.deepEqual(result, { status: 'anonymous' })
  assert.equal(storage.has(ACCESS_TOKEN_KEY), false)
  assert.ok(dispatched.includes('messpulse:unauthorized'))
  backendMode = 'online'
})

test('network failures preserve the token so session restoration can be retried', async () => {
  storage.set(ACCESS_TOKEN_KEY, token)
  backendMode = 'offline'
  const result = await restoreStoredSession()
  assert.deepEqual(result, { status: 'restore-error' })
  assert.equal(storage.get(ACCESS_TOKEN_KEY), token)
  backendMode = 'online'
})

test('route access decisions require a verified session and matching role', () => {
  assert.equal(getAuthRouteDecision('restoring'), 'loading')
  assert.equal(getAuthRouteDecision('anonymous'), 'sign-in')
  assert.equal(getAuthRouteDecision('restore-error'), 'restore-error')
  assert.equal(getAuthRouteDecision('authenticated'), 'allow')
  assert.equal(hasRequiredRole(user, ['STUDENT']), true)
  assert.equal(hasRequiredRole(user, ['ADMIN', 'KITCHEN_STAFF']), false)
  assert.equal(hasRequiredRole(null, ['STUDENT']), false)
})
