import { listMeals } from '../../api/meals.api.js'
import { listMyCheckIns } from '../../api/checkins.api.js'
import { listMyFeedback } from '../../api/feedback.api.js'

export async function loadDashboardData(date, api = {}) {
  const getMeals = api.listMeals || listMeals
  const getCheckIns = api.listMyCheckIns || listMyCheckIns
  const [meals, checkIns] = await Promise.all([getMeals({ date }), getCheckIns()])
  const checkInsByMeal = new Map(checkIns.map((checkIn) => [String(checkIn.mealId), checkIn]))
  return meals.map((meal) => ({ ...meal, checkIn: checkInsByMeal.get(String(meal._id)) || null }))
}

export async function loadHistoryData(api = {}) {
  const getMeals = api.listMeals || listMeals
  const getCheckIns = api.listMyCheckIns || listMyCheckIns
  const getFeedback = api.listMyFeedback || listMyFeedback
  const [meals, checkIns, feedback] = await Promise.all([getMeals(), getCheckIns(), getFeedback()])
  const checkInsByMeal = new Map(checkIns.map((checkIn) => [String(checkIn.mealId), checkIn]))
  const feedbackByMeal = new Map(feedback.map((entry) => [String(entry.mealId), entry]))
  return meals.map((meal) => ({
    ...meal,
    checkIn: checkInsByMeal.get(String(meal._id)) || null,
    feedback: feedbackByMeal.get(String(meal._id)) || null,
  }))
}

export async function loadFeedbackData(api = {}) {
  const getMeals = api.listMeals || listMeals
  const getFeedback = api.listMyFeedback || listMyFeedback
  const [meals, feedback] = await Promise.all([getMeals(), getFeedback()])
  return { meals, feedback }
}

export function canSubmitCheckIn(meal, now = new Date()) {
  if (!meal || ['CLOSED', 'CANCELLED'].includes(meal.status)) return { allowed: false, reason: 'This meal is closed for check-ins.' }
  const cutoff = new Date(meal.cutoffTime)
  if (Number.isNaN(cutoff.getTime())) return { allowed: false, reason: 'A valid check-in cutoff is unavailable.' }
  if (now.getTime() >= cutoff.getTime()) return { allowed: false, reason: 'The check-in cutoff has passed.' }
  return { allowed: true, reason: '' }
}

export function getFeedbackEligibleMeals(meals, feedback) {
  const submitted = new Set(feedback.map((entry) => String(entry.mealId)))
  return meals.filter((meal) => meal.status === 'CLOSED' && !submitted.has(String(meal._id)))
}

export function isHistoryMeal(meal, today, now = new Date()) {
  if (meal.date < today) return true
  if (meal.date > today) return false
  if (['CLOSED', 'CANCELLED'].includes(meal.status)) return true
  const cutoff = new Date(meal.cutoffTime)
  return !Number.isNaN(cutoff.getTime()) && now.getTime() >= cutoff.getTime()
}

export function getStudentError(error) {
  const code = error.response?.data?.error?.code || error.code
  const serverMessage = error.response?.data?.error?.message
  const friendly = {
    CHECKIN_CUTOFF_PASSED: 'The cutoff just passed. Your response was not changed.',
    MEAL_NOT_AVAILABLE: 'This meal is closed or cancelled, so its response cannot be changed.',
    DUPLICATE_CHECKIN: 'A response already exists. The latest response has been refreshed.',
    MEAL_NOT_SERVED: 'Feedback is available after the meal has been served.',
    DUPLICATE_FEEDBACK: 'Feedback for this meal already exists. Your feedback list has been refreshed.',
    INVALID_DISH_RATING: 'One of the dish ratings no longer matches this meal menu. Review your ratings and try again.',
    VALIDATION_ERROR: serverMessage || 'Please check the information and try again.',
  }
  return friendly[code] || serverMessage || 'We could not save your changes. Check your connection and try again.'
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatMealDate(date, options = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }) {
  const parsed = new Date(`${date}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat(undefined, options).format(parsed)
}

export function formatCutoffTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
}
