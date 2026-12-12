import { http, unwrap } from './http.js'

export async function listKitchenRecords(filters = {}) {
  const params = new URLSearchParams()
  for (const key of ['from', 'to', 'hostelId']) if (filters[key]) params.set(key, filters[key])
  const query = params.toString()
  return unwrap(await http.get(`/kitchen/records${query ? `?${query}` : ''}`)).records
}

export async function createKitchenRecord(values) {
  return unwrap(await http.post('/kitchen/records', values)).record
}

export async function updateKitchenRecord(id, values) {
  return unwrap(await http.patch(`/kitchen/records/${encodeURIComponent(id)}`, values)).record
}

export async function getKitchenDashboard(filters = {}) {
  const params = new URLSearchParams()
  for (const key of ['from', 'to', 'hostelId']) if (filters[key]) params.set(key, filters[key])
  const query = params.toString()
  return unwrap(await http.get(`/kitchen/records/dashboard${query ? `?${query}` : ''}`))
}
