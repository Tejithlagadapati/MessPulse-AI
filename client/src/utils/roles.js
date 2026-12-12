export const roleLabels = {
  STUDENT: 'Student',
  KITCHEN_STAFF: 'Kitchen staff',
  ADMIN: 'Administrator',
}

export const roleHome = {
  STUDENT: '/app/student',
  KITCHEN_STAFF: '/app/kitchen',
  ADMIN: '/app/admin',
}

export function getInitials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'MP'
}
