import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { AxiosError } from 'axios'
import { http } from '../src/api/http.js'
import { createCheckIn, listMyCheckIns, updateCheckIn } from '../src/api/checkins.api.js'
import { createFeedback, updateFeedback } from '../src/api/feedback.api.js'
import {
  canSubmitCheckIn,
  getFeedbackEligibleMeals,
  getStudentError,
  isHistoryMeal,
  loadDashboardData,
  loadFeedbackData,
} from '../src/features/student/student.data.js'

const meal = { _id: 'meal-a', date: '2026-12-11', mealType: 'LUNCH', status: 'OPEN', cutoffTime: '2026-12-11T07:00:00.000Z', dishes: ['Rice', 'Dal'] }
const checkIn = { _id: 'checkin-a', mealId: meal._id, status: 'EAT' }
const feedback = { _id: 'feedback-a', mealId: meal._id, overallRating: 4, comment: 'Good' }
let requests = []
let mode = 'normal'

globalThis.window = { sessionStorage: { getItem: () => 'test-token', setItem() {}, removeItem() {} }, dispatchEvent: () => true }

before(() => {
  http.defaults.adapter = async (config) => {
    const data = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    requests.push({ url: config.url, method: config.method, data })
    let status = 200
    let responseData
    if (mode === 'failure') {
      status = 409
      responseData = { success: false, error: { code: 'MEAL_NOT_SERVED', message: 'Meal is not served' } }
    } else if (config.url === '/checkins/my') {
      responseData = { success: true, data: { checkIns: [checkIn] } }
    } else if (config.url === '/checkins') {
      status = 201
      responseData = { success: true, data: { checkIn: { ...checkIn, status: data.status } } }
    } else if (config.url === '/checkins/checkin-a') {
      responseData = { success: true, data: { checkIn: { ...checkIn, status: data.status } } }
    } else if (config.url === '/feedback/my') {
      responseData = { success: true, data: { feedback: [feedback] } }
    } else if (config.url === '/feedback') {
      status = 201
      responseData = { success: true, data: { feedback: { ...feedback, ...data } } }
    } else if (config.url === '/feedback/feedback-a') {
      responseData = { success: true, data: { feedback: { ...feedback, ...data } } }
    } else {
      responseData = { success: true, data: { meals: [meal] } }
    }
    const response = { data: responseData, status, statusText: 'OK', headers: {}, config }
    if (status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, undefined, response)
    return response
  }
})

after(() => { delete globalThis.window })

test('dashboard loader joins today meal data with the student’s own check-in', async () => {
  const data = await loadDashboardData('2026-12-11', {
    listMeals: async (filters) => { assert.deepEqual(filters, { date: '2026-12-11' }); return [meal] },
    listMyCheckIns: async () => [checkIn],
  })
  assert.deepEqual(data[0].checkIn, checkIn)
})

test('check-in cutoff blocks submissions at the cutoff and for closed meals', () => {
  assert.equal(canSubmitCheckIn(meal, new Date('2026-12-11T06:59:59.999Z')).allowed, true)
  assert.equal(canSubmitCheckIn(meal, new Date(meal.cutoffTime)).allowed, false)
  assert.equal(canSubmitCheckIn({ ...meal, status: 'CANCELLED' }).allowed, false)
})

test('check-in API creates, lists and updates a single student response', async () => {
  requests = []
  assert.equal((await createCheckIn({ mealId: meal._id, status: 'SKIP' })).status, 'SKIP')
  assert.deepEqual(await listMyCheckIns(), [checkIn])
  assert.equal((await updateCheckIn(checkIn._id, { status: 'EAT' })).status, 'EAT')
  assert.deepEqual(requests.map(({ url, method }) => [url, method]), [['/checkins', 'post'], ['/checkins/my', 'get'], ['/checkins/checkin-a', 'patch']])
  assert.deepEqual(requests[0].data, { mealId: meal._id, status: 'SKIP' })
  assert.deepEqual(requests[2].data, { status: 'EAT' })
})

test('feedback data identifies only closed meals without an existing student submission', async () => {
  const served = { ...meal, status: 'CLOSED' }
  const data = await loadFeedbackData({ listMeals: async () => [served], listMyFeedback: async () => [] })
  assert.deepEqual(getFeedbackEligibleMeals(data.meals, data.feedback), [served])
  assert.deepEqual(getFeedbackEligibleMeals([served], [feedback]), [])
})

test('feedback API submits ratings and edits the student’s existing feedback', async () => {
  requests = []
  const values = { overallRating: 5, comment: ' Lovely ', dishRatings: [{ dishName: 'Rice', rating: 4 }] }
  const created = await createFeedback({ mealId: meal._id, ...values })
  const updated = await updateFeedback(feedback._id, values)
  assert.equal(created.overallRating, 5)
  assert.equal(updated.overallRating, 5)
  assert.deepEqual(requests.map(({ url, method }) => [url, method]), [['/feedback', 'post'], ['/feedback/feedback-a', 'patch']])
  assert.deepEqual(requests[0].data, { mealId: meal._id, overallRating: 5, comment: 'Lovely', dishRatings: values.dishRatings })
  assert.deepEqual(requests[1].data, { overallRating: 5, comment: 'Lovely', dishRatings: values.dishRatings })
})

test('feedback submission errors preserve backend validation details in a safe user message', async () => {
  requests = []
  mode = 'failure'
  await assert.rejects(createFeedback({ mealId: meal._id, overallRating: 5 }), (error) => {
    assert.equal(getStudentError(error), 'Feedback is available after the meal has been served.')
    return true
  })
  mode = 'normal'
})

test('history date rule separates current planned responses from prior meals', () => {
  assert.equal(isHistoryMeal(meal, '2026-12-11', new Date('2026-12-11T06:00:00Z')), false)
  assert.equal(isHistoryMeal(meal, '2026-12-11', new Date(meal.cutoffTime)), true)
  assert.equal(isHistoryMeal({ ...meal, date: '2026-12-10' }, '2026-12-11'), true)
})
