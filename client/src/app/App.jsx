import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { GuestOnly } from '../auth/GuestOnly'
import { RequireAuth } from '../auth/RequireAuth'
import { RequireRole } from '../auth/RequireRole'
import { useAuth } from '../auth/useAuth'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { RegisterPage } from '../features/auth/pages/RegisterPage'
import { StudentLayout } from '../layouts/StudentLayout'
import { KitchenLayout } from '../layouts/KitchenLayout'
import { AdminLayout } from '../layouts/AdminLayout'
import { roleHome } from '../utils/roles'
import { LoadingScreen } from '../components/states/LoadingScreen'
import { SessionRestoreState } from '../components/states/SessionRestoreState'
import { StudentDashboardPage } from '../features/student/pages/StudentDashboardPage'
import { StudentHistoryPage } from '../features/student/pages/StudentHistoryPage'
import { StudentFeedbackPage } from '../features/student/pages/StudentFeedbackPage'
import { KitchenDashboardPage } from '../features/kitchen/pages/KitchenDashboardPage'
import { KitchenMealsPage } from '../features/kitchen/pages/KitchenMealsPage'
import { KitchenPreparationPage } from '../features/kitchen/pages/KitchenPreparationPage'
import { KitchenRecordsPage } from '../features/kitchen/pages/KitchenRecordsPage'
import { KitchenFeedbackPage } from '../features/kitchen/pages/KitchenFeedbackPage'

const AdminDashboardPage = lazy(() => import('../features/admin/pages/AdminDashboardPage').then((module) => ({ default: module.AdminDashboardPage })))
const AdminMealsPage = lazy(() => import('../features/admin/pages/AdminMealsPage').then((module) => ({ default: module.AdminMealsPage })))
const AdminHostelsPage = lazy(() => import('../features/admin/pages/AdminHostelsPage').then((module) => ({ default: module.AdminHostelsPage })))
const AdminAnalyticsPage = lazy(() => import('../features/admin/pages/AdminAnalyticsPage').then((module) => ({ default: module.AdminAnalyticsPage })))
const AdminFeedbackPage = lazy(() => import('../features/admin/pages/AdminFeedbackPage').then((module) => ({ default: module.AdminFeedbackPage })))

function EntryRoute() {
  const { status, user } = useAuth()
  if (status === 'checking' || status === 'restoring') return <LoadingScreen />
  if (status === 'restore-error') return <SessionRestoreState />
  return <Navigate to={user ? roleHome[user.role] || '/login' : '/login'} replace />
}

function RoleHome() {
  const { user } = useAuth()
  return <Navigate to={roleHome[user?.role] || '/login'} replace />
}

function NotFoundRoute() {
  const { status, user } = useAuth()
  if (status === 'checking' || status === 'restoring') return <LoadingScreen />
  if (status === 'restore-error') return <SessionRestoreState />
  return <Navigate to={user ? roleHome[user.role] || '/login' : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<EntryRoute />} />
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
      <Route element={<RequireAuth />}>
        <Route path="/app" element={<RoleHome />} />
        <Route element={<RequireRole roles={['STUDENT']} />}>
          <Route path="/app/student" element={<StudentLayout />}>
            <Route index element={<StudentDashboardPage />} />
            <Route path="history" element={<StudentHistoryPage />} />
            <Route path="feedback" element={<StudentFeedbackPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={['KITCHEN_STAFF']} />}>
          <Route path="/app/kitchen" element={<KitchenLayout />}>
            <Route index element={<KitchenDashboardPage />} />
            <Route path="meals" element={<KitchenMealsPage />} />
            <Route path="preparation" element={<KitchenPreparationPage />} />
            <Route path="preparation/:mealId" element={<KitchenPreparationPage />} />
            <Route path="records" element={<KitchenRecordsPage />} />
            <Route path="feedback" element={<KitchenFeedbackPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={['ADMIN']} />}>
          <Route path="/app/admin" element={<AdminLayout />}>
            <Route index element={<Suspense fallback={<LoadingScreen />}><AdminDashboardPage /></Suspense>} />
            <Route path="meals" element={<Suspense fallback={<LoadingScreen />}><AdminMealsPage /></Suspense>} />
            <Route path="hostels" element={<Suspense fallback={<LoadingScreen />}><AdminHostelsPage /></Suspense>} />
            <Route path="analytics" element={<Suspense fallback={<LoadingScreen />}><AdminAnalyticsPage /></Suspense>} />
            <Route path="feedback" element={<Suspense fallback={<LoadingScreen />}><AdminFeedbackPage /></Suspense>} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundRoute />} />
    </Routes>
  )
}
