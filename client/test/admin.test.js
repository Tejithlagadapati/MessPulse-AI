import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { AxiosError } from 'axios'
import { http } from '../src/api/http.js'
import { createMeal, updateMeal } from '../src/api/meals.api.js'
import { getKitchenDashboard, listKitchenRecords } from '../src/api/kitchen.api.js'
import { getMealFeedback } from '../src/api/feedback.api.js'
import { hasRequiredRole } from '../src/auth/access.js'
import {
  aggregateOperationalSeries,
  filterAdminMeals,
  loadAdminAnalytics,
  loadAdminMeals,
  loadAdminOverview,
  mealSummary,
} from '../src/features/admin/admin.data.js'
import { kitchenErrorMessage, mealPayload } from '../src/features/kitchen/kitchen.data.js'

const hostels = [{ _id: 'hostel-a', name: 'Maple House' }, { _id: 'hostel-b', name: 'Cedar House' }]
const meals = [
  { _id: 'meal-a', hostelId: 'hostel-a', date: '2026-12-11', mealType: 'LUNCH', status: 'OPEN', dishes: ['Rice'], cutoffTime: '2026-12-11T07:00:00.000Z' },
  { _id: 'meal-b', hostelId: 'hostel-b', date: '2026-12-11', mealType: 'DINNER', status: 'SCHEDULED', dishes: ['Stew'], cutoffTime: '2026-12-11T16:00:00.000Z' },
]
const record = { _id: 'record-a', mealId: 'meal-a', hostelId: 'hostel-a', preparedQuantityKg: 10, leftoverQuantityKg: 2, shortageOccurred: false, createdAt: '2026-12-11T14:00:00.000Z' }
let requests = []
let mode = 'normal'

globalThis.window = { sessionStorage: { getItem: () => 'admin-token', setItem() {}, removeItem() {} }, dispatchEvent: () => true }

before(() => {
  http.defaults.adapter = async (config) => {
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    requests.push({ url: config.url, method: config.method, body, authorization: config.headers.Authorization })
    let status = config.method === 'post' ? 201 : 200
    let responseData
    if (mode === 'forbidden') {
      status = 403
      responseData = { success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } }
    } else if (config.url === '/hostels') {
      responseData = { success: true, data: { hostels } }
    } else if (config.url.startsWith('/meals')) {
      responseData = { success: true, data: { meals: meals.map((meal) => ({ ...meal, ...(body || {}) })) } }
      if (config.method === 'post') responseData = { success: true, data: { meal: { _id: 'meal-new', ...body } } }
      if (config.method === 'patch') responseData = { success: true, data: { meal: { _id: 'meal-a', ...body } } }
    } else if (config.url.startsWith('/kitchen/records/dashboard')) {
      responseData = { success: true, data: { preparedQuantityKg: 10, leftoverQuantityKg: 2, servedQuantityKg: 8, wasteQuantityKg: 2, wastePercentage: 20, mealWiseBreakdown: [] } }
    } else if (config.url.startsWith('/kitchen/records')) {
      responseData = { success: true, data: { records: [record] } }
    } else if (config.url === '/preparation/recommendations/meal-a') {
      responseData = { success: true, data: { recommendations: { mealId: 'meal-a', currentEatCount: 8 } } }
    } else if (config.url === '/feedback/meal/meal-a') {
      responseData = { success: true, data: { mealId: 'meal-a', count: 1, overallAverage: 5, dishAverages: [], feedback: [{ _id: 'fb-a', overallRating: 5, comment: 'Excellent lunch.' }] } }
    } else {
      status = 404
      responseData = { success: false, error: { code: 'NOT_FOUND', message: 'Unknown test URL' } }
    }
    const response = { data: responseData, status, statusText: 'OK', headers: {}, config }
    if (status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, undefined, response)
    return response
  }
})

after(() => { delete globalThis.window })

test('only authenticated ADMIN identity passes the admin role guard decision', () => {
  assert.equal(hasRequiredRole({ role: 'ADMIN' }, ['ADMIN']), true)
  assert.equal(hasRequiredRole({ role: 'KITCHEN_STAFF' }, ['ADMIN']), false)
  assert.equal(hasRequiredRole({ role: 'STUDENT' }, ['ADMIN']), false)
  assert.equal(hasRequiredRole(null, ['ADMIN']), false)
})

test('admin meal filters query the selected hostel and locally filter supported status and type fields', async () => {
  requests = []
  const result = await loadAdminMeals({ from: '2026-12-11', to: '2026-12-12', hostelId: 'hostel-b', mealType: 'DINNER', status: 'SCHEDULED' })
  assert.deepEqual(result.meals.map((meal) => meal._id), ['meal-b'])
  assert.deepEqual(result.hostels, hostels)
  assert.match(requests[0].url, /hostelId=hostel-b/)
  assert.match(requests[0].url, /from=2026-12-11/)
  assert.equal(requests[1].url, '/hostels')
  assert.deepEqual(filterAdminMeals(meals, { hostelId: 'hostel-a', mealType: 'LUNCH', status: 'OPEN' }).map((meal) => meal._id), ['meal-a'])
})

test('admin dashboard joins real meals with current planned EAT counts and operations summary', async () => {
  const overview = await loadAdminOverview('2026-12-11', {
    listMeals: async ({ date }) => { assert.equal(date, '2026-12-11'); return [meals[0]] },
    listHostels: async () => hostels,
    getKitchenDashboard: async () => ({ preparedQuantityKg: 10, leftoverQuantityKg: 2 }),
    getPreparationRecommendation: async (mealId) => ({ mealId, currentEatCount: 8 }),
  })
  const summary = mealSummary(overview.meals)
  assert.equal(summary.total, 1)
  assert.equal(summary.status.OPEN, 1)
  assert.equal(summary.eatResponses, 8)
  assert.equal(summary.missingEatCounts, 0)
  assert.equal(overview.operations.preparedQuantityKg, 10)
})

test('dashboard does not show false zero EAT totals when a recommendation count failed', () => {
  const summary = mealSummary([{ ...meals[0], preparation: { error: new Error('unavailable'), data: null } }])
  assert.equal(summary.missingEatCounts, 1)
  assert.equal(summary.eatResponses, 0)
})

test('admin meal create/edit calls existing endpoints and attaches the selected real hostel ID', async () => {
  requests = []
  const input = { ...mealPayload({ date: '2026-12-12', mealType: 'BREAKFAST', dishes: 'Oats\nFruit', cutoffTime: '2026-12-12T01:30' }), hostelId: hostels[0]._id }
  await createMeal(input)
  await updateMeal('meal-a', { date: input.date, mealType: input.mealType, dishes: input.dishes, cutoffTime: input.cutoffTime, status: 'OPEN' })
  assert.deepEqual(requests.map(({ url, method }) => [url, method]), [['/meals', 'post'], ['/meals/meal-a', 'patch']])
  assert.equal(requests[0].body.hostelId, 'hostel-a')
  assert.equal(requests[1].body.hostelId, undefined)
})

test('analytics uses real date and hostel filters and aggregates record metrics by date and hostel', async () => {
  requests = []
  const analytics = await loadAdminAnalytics({ from: '2026-12-11', to: '2026-12-11', hostelId: 'hostel-a' })
  assert.equal(analytics.records[0].meal._id, 'meal-a')
  assert.equal(analytics.records[0].estimatedServed, 8)
  const series = aggregateOperationalSeries(analytics.records, analytics.hostels)
  assert.equal(series.dateWise[0].prepared, 10)
  assert.equal(series.hostelWise[0].hostel, 'Maple House')
  assert.ok(requests.some(({ url }) => url.startsWith('/kitchen/records?from=') && url.includes('hostelId=hostel-a')))
  assert.ok(requests.some(({ url }) => url.startsWith('/meals?from=') && url.includes('hostelId=hostel-a')))
})

test('admin records, dashboard and feedback integrations use actual routes and API envelopes', async () => {
  requests = []
  assert.equal((await listKitchenRecords({ from: '2026-12-11T00:00:00.000Z', to: '2026-12-11T23:59:59.999Z', hostelId: 'hostel-a' }))[0]._id, 'record-a')
  assert.equal((await getKitchenDashboard({ from: '2026-12-11T00:00:00.000Z', to: '2026-12-11T23:59:59.999Z', hostelId: 'hostel-a' })).wastePercentage, 20)
  assert.equal((await getMealFeedback('meal-a')).feedback[0].comment, 'Excellent lunch.')
  assert.match(requests[0].url, /hostelId=hostel-a/)
  assert.equal(requests[2].url, '/feedback/meal/meal-a')
})

test('admin authorization failures are preserved as authorization errors', async () => {
  mode = 'forbidden'
  await assert.rejects(getMealFeedback('meal-a'), (error) => {
    assert.equal(kitchenErrorMessage(error), 'Your account is not authorized for this kitchen operation.')
    return true
  })
  mode = 'normal'
})
