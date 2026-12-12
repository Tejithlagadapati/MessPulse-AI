import { listMeals } from '../../api/meals.api.js'
import { listKitchenRecords } from '../../api/kitchen.api.js'
import { getPreparationRecommendation } from '../../api/preparation.api.js'
import { getMealFeedback } from '../../api/feedback.api.js'

const nextStatuses = { SCHEDULED: ['OPEN', 'CANCELLED'], OPEN: ['CLOSED', 'CANCELLED'], CLOSED: [], CANCELLED: [] }
export const allowedMealTransitions = (status) => nextStatuses[status] || []

export function localDayBounds(dateKey) {
  const start = new Date(`${dateKey}T00:00:00`)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  end.setMilliseconds(end.getMilliseconds() - 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

export async function loadKitchenDashboard(date, api = {}) {
  const getMeals = api.listMeals || listMeals
  const getRecommendation = api.getPreparationRecommendation || getPreparationRecommendation
  const meals = await getMeals({ date })
  const results = await Promise.all(meals.map(async (meal) => {
    try { return { mealId: String(meal._id), recommendation: await getRecommendation(meal._id), error: null } }
    catch (error) { return { mealId: String(meal._id), recommendation: null, error } }
  }))
  const byMeal = new Map(results.map((result) => [result.mealId, result]))
  return meals.map((meal) => ({ ...meal, preparation: byMeal.get(String(meal._id)) }))
}

export async function loadKitchenRecords(api = {}) {
  const getMeals = api.listMeals || listMeals
  const getRecords = api.listKitchenRecords || listKitchenRecords
  const [meals, records] = await Promise.all([getMeals(), getRecords()])
  const mealById = new Map(meals.map((meal) => [String(meal._id), meal]))
  return { meals, records: records.map((record) => ({ ...record, meal: mealById.get(String(record.mealId)) || null })) }
}

export async function loadFeedbackInsights(mealId, api = {}) {
  const getFeedback = api.getMealFeedback || getMealFeedback
  return getFeedback(mealId)
}

export function mealPayload(values) {
  const dishes = values.dishes.split('\n').map((dish) => dish.trim()).filter(Boolean)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) throw new Error('Choose a meal date.')
  if (dishes.length < 1 || dishes.length > 20 || dishes.some((dish) => dish.length > 120)) throw new Error('Add between 1 and 20 dish names, each no longer than 120 characters.')
  const cutoffTime = new Date(values.cutoffTime)
  if (Number.isNaN(cutoffTime.getTime())) throw new Error('Choose a valid check-in cutoff time.')
  return {
    date: values.date,
    mealType: values.mealType,
    dishes,
    cutoffTime: cutoffTime.toISOString(),
    ...(values.status ? { status: values.status } : {}),
  }
}

export function kitchenRecordPayload(values) {
  const numberOrInvalid = (value) => value === '' ? NaN : Number(value)
  const preparedQuantityKg = numberOrInvalid(values.preparedQuantityKg)
  const leftoverQuantityKg = numberOrInvalid(values.leftoverQuantityKg)
  if (!Number.isFinite(preparedQuantityKg) || preparedQuantityKg < 0) throw new Error('Enter a non-negative prepared quantity.')
  if (!Number.isFinite(leftoverQuantityKg) || leftoverQuantityKg < 0) throw new Error('Enter a non-negative leftover quantity.')
  if (leftoverQuantityKg > preparedQuantityKg) throw new Error('Leftovers cannot exceed the prepared quantity.')
  const dishes = (values.dishes || []).filter((dish) => dish.preparedQuantityKg !== '' || dish.leftoverQuantityKg !== '').map((dish) => {
    const prepared = numberOrInvalid(dish.preparedQuantityKg)
    const leftover = numberOrInvalid(dish.leftoverQuantityKg)
    if (!dish.dishName?.trim() || !Number.isFinite(prepared) || prepared < 0 || !Number.isFinite(leftover) || leftover < 0 || leftover > prepared) {
      throw new Error(`Enter valid non-negative quantities for ${dish.dishName || 'each selected dish'}; leftovers cannot exceed preparation.`)
    }
    return { dishName: dish.dishName.trim(), preparedQuantityKg: prepared, leftoverQuantityKg: leftover }
  })
  return {
    preparedQuantityKg,
    leftoverQuantityKg,
    shortageOccurred: Boolean(values.shortageOccurred),
    shortageDetails: values.shortageDetails.trim(),
    notes: values.notes.trim(),
    dishes,
  }
}

export function kitchenErrorMessage(error) {
  const code = error.response?.data?.error?.code || error.code
  const serverMessage = error.response?.data?.error?.message
  const messages = {
    FORBIDDEN: 'Your account is not authorized for this kitchen operation.',
    HOSTEL_REQUIRED: 'This staff account is not assigned to a hostel. Ask an administrator to update your assignment.',
    MEAL_NOT_FOUND: 'The meal could not be found in your assigned hostel.',
    DUPLICATE_MEAL: 'A meal already exists for this hostel, date and meal type.',
    DUPLICATE_KITCHEN_RECORD: 'A kitchen record already exists for this meal. Refresh the list to edit it.',
    INVALID_QUANTITY: 'Check the quantities. Values must be non-negative and leftovers cannot exceed preparation.',
    PREPARATION_CONFIG_ERROR: serverMessage || 'Preparation settings are unavailable. Contact an administrator.',
    VALIDATION_ERROR: serverMessage || 'Some values are invalid. Review the form and try again.',
  }
  return messages[code] || serverMessage || 'The request could not be completed. Check your connection and retry.'
}

export function getMealStatusLabel(status) {
  return ({ SCHEDULED: 'Scheduled', OPEN: 'Check-in open', CLOSED: 'Service closed', CANCELLED: 'Cancelled' })[status] || status || 'Status unavailable'
}

export function estimateFromRecord(record) {
  const prepared = Number(record.preparedQuantityKg || 0)
  const leftovers = Number(record.leftoverQuantityKg || 0)
  return {
    prepared,
    leftovers,
    estimatedServed: Math.max(0, prepared - leftovers),
    estimatedWaste: leftovers,
    wastePercentage: prepared > 0 ? Number((leftovers / prepared * 100).toFixed(2)) : 0,
  }
}

export function preparationDishView(dish) {
  return {
    dishName: dish.dishName,
    status: dish.status,
    quantity: dish.status === 'RECOMMENDED' && Number.isFinite(dish.recommendedQuantityKg) ? dish.recommendedQuantityKg : null,
    servingSize: dish.servingSizeKg,
    missingServingSize: dish.status === 'MISSING_SERVING_SIZE',
  }
}

export function feedbackInsightView(insight) {
  return {
    count: insight.count,
    overallAverage: insight.overallAverage,
    dishAverages: insight.dishAverages || [],
    comments: (insight.feedback || []).map((entry) => ({ overallRating: entry.overallRating, comment: entry.comment || '', dishRatings: entry.dishRatings || [] })),
    aiDigestAvailable: false,
  }
}

