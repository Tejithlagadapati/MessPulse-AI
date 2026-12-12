import { http, unwrap } from './http.js'

export async function listMyCheckIns() {
  return unwrap(await http.get('/checkins/my')).checkIns
}

export async function createCheckIn({ mealId, status }) {
  return unwrap(await http.post('/checkins', { mealId, status })).checkIn
}

export async function updateCheckIn(id, { status }) {
  return unwrap(await http.patch(`/checkins/${encodeURIComponent(id)}`, { status })).checkIn
}
