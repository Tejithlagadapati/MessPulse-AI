import { http, unwrap } from './http.js'

export async function getPreparationRecommendation(mealId) {
  return unwrap(await http.get(`/preparation/recommendations/${encodeURIComponent(mealId)}`)).recommendations
}
