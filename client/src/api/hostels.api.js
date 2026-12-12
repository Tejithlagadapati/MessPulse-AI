import { http, unwrap } from './http.js'

export async function listActiveHostels() {
  const result = unwrap(await http.get('/hostels'))
  return result.hostels
}
