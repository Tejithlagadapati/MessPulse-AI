import { http, unwrap } from './http.js'

export async function listMeals(filters = {}) {
  const params = new URLSearchParams()
  for (const key of ['date', 'from', 'to', 'hostelId']) {
    if (filters[key]) params.set(key, filters[key])
  }
  const query = params.toString()
  const response = await http.get(`/meals${query ? `?${query}` : ''}`)
  return unwrap(response).meals
}

export async function createMeal(values) {
  return unwrap(await http.post('/meals', values)).meal
}

export async function updateMeal(id, values) {
  return unwrap(await http.patch(`/meals/${encodeURIComponent(id)}`, values)).meal
}
