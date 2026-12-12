import { http, unwrap } from './http.js'

export async function login(credentials) {
  return unwrap(await http.post('/auth/login', credentials))
}

export async function registerStudent(registration) {
  return unwrap(await http.post('/auth/register', registration))
}

export async function getCurrentUser() {
  return unwrap(await http.get('/auth/me'))
}

export async function logout() {
  return unwrap(await http.post('/auth/logout'))
}
