import { listMeals } from '../../api/meals.api.js'
import { listActiveHostels } from '../../api/hostels.api.js'
import { getKitchenDashboard, listKitchenRecords } from '../../api/kitchen.api.js'
import { getPreparationRecommendation } from '../../api/preparation.api.js'
import { estimateFromRecord, localDayBounds } from '../kitchen/kitchen.data.js'
import { localDateKey } from '../student/student.data.js'

export async function loadAdminOverview(today, api = {}) {
  const getMeals = api.listMeals || listMeals
  const getHostels = api.listHostels || listActiveHostels
  const getKitchenSummary = api.getKitchenDashboard || getKitchenDashboard
  const getRecommendation = api.getPreparationRecommendation || getPreparationRecommendation
  const [meals, hostels] = await Promise.all([getMeals({ date: today }), getHostels()])
  const [operationsResult, ...recommendationResults] = await Promise.all([
    getKitchenSummary(localDayBounds(today)).then((data) => ({ data, error: null })).catch((error) => ({ data: null, error })),
    ...meals.map((meal) => getRecommendation(meal._id).then((data) => ({ mealId: String(meal._id), data, error: null })).catch((error) => ({ mealId: String(meal._id), data: null, error }))),
  ])
  const recommendations = new Map(recommendationResults.map((result) => [result.mealId, result]))
  return {
    meals: meals.map((meal) => ({ ...meal, preparation: recommendations.get(String(meal._id)) })),
    hostels,
    operations: operationsResult.data,
    operationsError: operationsResult.error,
  }
}

export function filterAdminMeals(meals, filters = {}) {
  return meals.filter((meal) => (!filters.mealType || meal.mealType === filters.mealType)
    && (!filters.status || meal.status === filters.status)
    && (!filters.hostelId || String(meal.hostelId) === String(filters.hostelId))
    && (!filters.from || meal.date >= filters.from)
    && (!filters.to || meal.date <= filters.to))
}

export async function loadAdminMeals(filters = {}, api = {}) {
  const getMeals = api.listMeals || listMeals
  const getHostels = api.listHostels || listActiveHostels
  const query = { ...(filters.from ? { from: filters.from } : {}), ...(filters.to ? { to: filters.to } : {}), ...(filters.hostelId ? { hostelId: filters.hostelId } : {}) }
  const [meals, hostels] = await Promise.all([getMeals(query), getHostels()])
  return { meals: filterAdminMeals(meals, filters), hostels }
}

export async function loadAdminAnalytics(filters, api = {}) {
  const getRecords = api.listKitchenRecords || listKitchenRecords
  const getDashboard = api.getKitchenDashboard || getKitchenDashboard
  const getMeals = api.listMeals || listMeals
  const getHostels = api.listHostels || listActiveHostels
  const recordFilters = { from: localDayBounds(filters.from).from, to: localDayBounds(filters.to).to, ...(filters.hostelId ? { hostelId: filters.hostelId } : {}) }
  const mealFilters = { from: filters.from, to: filters.to, ...(filters.hostelId ? { hostelId: filters.hostelId } : {}) }
  const [records, summary, meals, hostels] = await Promise.all([
    getRecords(recordFilters),
    getDashboard(recordFilters),
    getMeals(mealFilters),
    getHostels(),
  ])
  const mealById = new Map(meals.map((meal) => [String(meal._id), meal]))
  return {
    summary,
    hostels,
    records: records.map((record) => ({ ...record, meal: mealById.get(String(record.mealId)) || null, ...estimateFromRecord(record) })),
  }
}

export async function loadAdminFeedbackMeals(api = {}) {
  const getMeals = api.listMeals || listMeals
  const getHostels = api.listHostels || listActiveHostels
  const [meals, hostels] = await Promise.all([getMeals(), getHostels()])
  const hostelNames = new Map(hostels.map((hostel) => [String(hostel._id), hostel.name]))
  return {
    hostels,
    meals: meals.map((meal) => ({ ...meal, hostelName: hostelNames.get(String(meal.hostelId)) || 'Hostel unavailable or inactive' })),
  }
}

export function aggregateOperationalSeries(records, hostels) {
  const byDate = new Map()
  const byHostel = new Map()
  const hostelNames = new Map(hostels.map((hostel) => [String(hostel._id), hostel.name]))
  for (const record of records) {
    const recordDate = record.createdAt ? localDateKey(new Date(record.createdAt)) : null
    if (recordDate) {
      const daily = byDate.get(recordDate) || { date: recordDate, prepared: 0, leftovers: 0 }
      daily.prepared += record.preparedQuantityKg
      daily.leftovers += record.leftoverQuantityKg
      byDate.set(recordDate, daily)
    }
    const id = String(record.hostelId)
    const hostel = byHostel.get(id) || { hostelId: id, hostel: hostelNames.get(id) || 'Hostel unavailable or inactive', prepared: 0, leftovers: 0 }
    hostel.prepared += record.preparedQuantityKg
    hostel.leftovers += record.leftoverQuantityKg
    byHostel.set(id, hostel)
  }
  return {
    dateWise: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
    hostelWise: [...byHostel.values()].sort((a, b) => b.prepared - a.prepared),
  }
}

export function mealSummary(meals) {
  return {
    total: meals.length,
    status: Object.fromEntries(['SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED'].map((status) => [status, meals.filter((meal) => meal.status === status).length])),
    type: Object.fromEntries(['BREAKFAST', 'LUNCH', 'DINNER'].map((mealType) => [mealType, meals.filter((meal) => meal.mealType === mealType).length])),
    eatResponses: meals.reduce((total, meal) => total + (meal.preparation?.data?.currentEatCount || 0), 0),
    missingEatCounts: meals.filter((meal) => meal.preparation?.error).length,
  }
}

export function currentAttendanceLabel() {
  return 'Actual attendance is not available through the current admin APIs.'
}
