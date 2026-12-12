import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { AxiosError } from 'axios'
import { http } from '../src/api/http.js'
import { createMeal, updateMeal } from '../src/api/meals.api.js'
import { createKitchenRecord, getKitchenDashboard, updateKitchenRecord } from '../src/api/kitchen.api.js'
import { getMealFeedback } from '../src/api/feedback.api.js'
import { getPreparationRecommendation } from '../src/api/preparation.api.js'
import {
  allowedMealTransitions,
  estimateFromRecord,
  feedbackInsightView,
  kitchenErrorMessage,
  kitchenRecordPayload,
  loadFeedbackInsights,
  loadKitchenDashboard,
  localDayBounds,
  mealPayload,
  preparationDishView,
} from '../src/features/kitchen/kitchen.data.js'

let requests = []
let mode = 'normal'
const recommendation = {
  mealId: 'meal-1', expectedAttendance: 42, currentEatCount: 36, historicalTurnout: 51,
  appliedWeights: { currentCheckIns: 0.6, historicalTurnout: 0.4 }, safetyBuffer: 0.1,
  explanation: 'Actual API calculation explanation.',
  dishes: [
    { dishName: 'Rice', status: 'RECOMMENDED', servingSizeKg: 0.18, recommendedQuantityKg: 8.316 },
    { dishName: 'Stew', status: 'MISSING_SERVING_SIZE', servingSizeKg: null, recommendedQuantityKg: null },
  ],
}
const feedback = {
  mealId: 'meal-1', count: 1, overallAverage: 4,
  dishAverages: [{ dishName: 'Rice', average: 4, count: 1 }],
  feedback: [{ _id: 'feedback-1', overallRating: 4, comment: 'The rice was nicely cooked.', dishRatings: [{ dishName: 'Rice', rating: 4 }] }],
}

globalThis.window = { sessionStorage: { getItem: () => 'staff-token', setItem() {}, removeItem() {} }, dispatchEvent: () => true }

before(() => {
  http.defaults.adapter = async (config) => {
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    requests.push({ url: config.url, method: config.method, body, authorization: config.headers.Authorization })
    let status = 200
    let payload
    if (mode === 'forbidden') {
      status = 403
      payload = { success: false, error: { code: 'FORBIDDEN', message: 'You are not authorized' } }
    } else if (config.url === '/preparation/recommendations/meal-1') {
      payload = { success: true, data: { recommendations: recommendation } }
    } else if (config.url === '/feedback/meal/meal-1') {
      payload = { success: true, data: feedback }
    } else if (config.url.startsWith('/kitchen/records/dashboard')) {
      payload = { success: true, data: { preparedQuantityKg: 25, leftoverQuantityKg: 4, servedQuantityKg: 21, wasteQuantityKg: 4, wastePercentage: 16, mealWiseBreakdown: [] } }
    } else if (config.url === '/kitchen/records') {
      status = config.method === 'post' ? 201 : 200
      payload = { success: true, data: { record: { _id: 'record-1', ...body } } }
    } else if (config.url === '/kitchen/records/record-1') {
      payload = { success: true, data: { record: { _id: 'record-1', ...body } } }
    } else if (config.url === '/meals') {
      status = config.method === 'post' ? 201 : 200
      payload = { success: true, data: { meal: { _id: 'meal-1', ...body } } }
    } else if (config.url === '/meals/meal-1') {
      payload = { success: true, data: { meal: { _id: 'meal-1', ...body } } }
    } else {
      status = 404
      payload = { success: false, error: { code: 'NOT_FOUND', message: 'Unknown test route' } }
    }
    const response = { data: payload, status, statusText: 'OK', headers: {}, config }
    if (status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, undefined, response)
    return response
  }
})

after(() => { delete globalThis.window })

test('dashboard loads hostel meals and links each to its actual recommendation response', async () => {
  const meals = [{ _id: 'meal-1', mealType: 'LUNCH' }]
  const data = await loadKitchenDashboard('2026-12-11', {
    listMeals: async (filters) => { assert.deepEqual(filters, { date: '2026-12-11' }); return meals },
    getPreparationRecommendation: async (id) => { assert.equal(id, 'meal-1'); return recommendation },
  })
  assert.equal(data[0].preparation.recommendation.currentEatCount, 36)
  assert.equal(data[0].preparation.error, null)
})

test('daily operations totals use the existing scoped dashboard endpoint and local day interval', async () => {
  requests = []
  const bounds = localDayBounds('2026-12-11')
  assert.equal(new Date(bounds.to).getTime() - new Date(bounds.from).getTime(), 86_399_999)
  const dashboard = await getKitchenDashboard(bounds)
  assert.equal(dashboard.leftoverQuantityKg, 4)
  assert.match(requests[0].url, /^\/kitchen\/records\/dashboard\?from=/)
  assert.equal(requests[0].authorization, 'Bearer staff-token')
})

test('meal creation and editing use existing API payloads and enforce existing lifecycle transitions', async () => {
  requests = []
  const values = mealPayload({ date: '2026-12-12', mealType: 'DINNER', dishes: 'Rice\nStew', cutoffTime: '2026-12-12T16:00' })
  await createMeal(values)
  await updateMeal('meal-1', { ...values, status: 'OPEN' })
  assert.equal(requests[0].url, '/meals')
  assert.deepEqual(requests[0].body.dishes, ['Rice', 'Stew'])
  assert.equal(requests[1].url, '/meals/meal-1')
  assert.deepEqual(allowedMealTransitions('SCHEDULED'), ['OPEN', 'CANCELLED'])
  assert.deepEqual(allowedMealTransitions('OPEN'), ['CLOSED', 'CANCELLED'])
  assert.deepEqual(allowedMealTransitions('CLOSED'), [])
  assert.throws(() => mealPayload({ date: '', mealType: 'DINNER', dishes: '', cutoffTime: '' }), /meal date/i)
})

test('recommendation API and view data preserve exact quantities and flag missing serving sizes', async () => {
  requests = []
  const actual = await getPreparationRecommendation('meal-1')
  assert.equal(actual.currentEatCount, 36)
  assert.equal(requests[0].url, '/preparation/recommendations/meal-1')
  const rice = preparationDishView(recommendation.dishes[0])
  const stew = preparationDishView(recommendation.dishes[1])
  assert.equal(recommendation.expectedAttendance, 42)
  assert.equal(recommendation.currentEatCount, 36)
  assert.equal(rice.quantity, 8.316)
  assert.equal(stew.missingServingSize, true)
  assert.equal(stew.quantity, null)
  assert.equal(stew.servingSize, null)
})

test('kitchen record create and edit use existing record endpoints and support dish quantities', async () => {
  requests = []
  const values = kitchenRecordPayload({ preparedQuantityKg: '10', leftoverQuantityKg: '2', shortageOccurred: true, shortageDetails: 'Late replenishment', notes: 'Service note', dishes: [{ dishName: 'Rice', preparedQuantityKg: '6', leftoverQuantityKg: '1' }] })
  await createKitchenRecord({ mealId: 'meal-1', ...values })
  await updateKitchenRecord('record-1', { ...values, notes: 'Corrected note', dishes: [] })
  assert.equal(requests[0].url, '/kitchen/records')
  assert.equal(requests[0].body.dishes[0].preparedQuantityKg, 6)
  assert.equal(requests[1].url, '/kitchen/records/record-1')
  assert.deepEqual(requests[1].body.dishes, [])
  assert.throws(() => kitchenRecordPayload({ preparedQuantityKg: '1', leftoverQuantityKg: '2', shortageDetails: '', notes: '', dishes: [] }), /leftovers cannot exceed/i)
})

test('record math labels leftovers as estimated waste and never claims they were discarded', () => {
  const estimate = estimateFromRecord({ preparedQuantityKg: 12, leftoverQuantityKg: 3 })
  assert.deepEqual(estimate, { prepared: 12, leftovers: 3, estimatedServed: 9, estimatedWaste: 3, wastePercentage: 25 })
})

test('feedback insight uses the actual API response and preserves comments with no fabricated digest', async () => {
  requests = []
  const insight = await loadFeedbackInsights('meal-1')
  assert.deepEqual(insight, feedback)
  assert.equal(requests[0].url, '/feedback/meal/meal-1')
  const view = feedbackInsightView(insight)
  assert.equal(view.overallAverage, 4)
  assert.equal(view.comments[0].comment, 'The rice was nicely cooked.')
  assert.equal(view.aiDigestAvailable, false)
  assert.doesNotMatch(JSON.stringify(view), /Students loved/)
})

test('authorization errors are displayed as forbidden and do not become empty success states', async () => {
  requests = []
  mode = 'forbidden'
  await assert.rejects(getMealFeedback('meal-1'), (error) => {
    assert.equal(kitchenErrorMessage(error), 'Your account is not authorized for this kitchen operation.')
    return true
  })
  mode = 'normal'
})
