import { http, unwrap } from './http.js'

export async function listMyFeedback() {
  return unwrap(await http.get('/feedback/my')).feedback
}

export async function getMealFeedback(mealId) {
  return unwrap(await http.get(`/feedback/meal/${encodeURIComponent(mealId)}`))
}

export async function createFeedback({ mealId, overallRating, comment, dishRatings }) {
  const body = { mealId, overallRating }
  if (comment?.trim()) body.comment = comment.trim()
  if (dishRatings?.length) body.dishRatings = dishRatings
  return unwrap(await http.post('/feedback', body)).feedback
}

export async function updateFeedback(id, { overallRating, comment, dishRatings }) {
  const body = { overallRating }
  body.comment = comment?.trim() || ''
  body.dishRatings = dishRatings || []
  return unwrap(await http.patch(`/feedback/${encodeURIComponent(id)}`, body)).feedback
}
