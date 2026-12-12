export function getAuthRouteDecision(status) {
  if (status === 'checking' || status === 'restoring') return 'loading'
  if (status === 'restore-error') return 'restore-error'
  if (status !== 'authenticated') return 'sign-in'
  return 'allow'
}

export function hasRequiredRole(user, allowedRoles) {
  return Boolean(user && allowedRoles.includes(user.role))
}
