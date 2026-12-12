import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, ClipboardList, UsersRound } from 'lucide-react'
import { createCheckIn, updateCheckIn } from '../../../api/checkins.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { getStudentError, loadDashboardData, localDateKey, formatMealDate } from '../student.data.js'
import { MealCard } from '../components/MealCard.jsx'

export function StudentDashboardPage() {
  const today = localDateKey()
  const loader = useCallback(() => loadDashboardData(today), [today])
  const { data: meals, loading, error, retry } = useAsyncResource(loader)
  const [now, setNow] = useState(() => new Date())
  const [pendingMealId, setPendingMealId] = useState(null)
  const [pendingStatus, setPendingStatus] = useState(null)
  const [notices, setNotices] = useState({})

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  async function respond(meal, status) {
    setNotices((current) => ({ ...current, [meal._id]: null }))
    setPendingMealId(String(meal._id))
    setPendingStatus(status)
    try {
      if (meal.checkIn) await updateCheckIn(meal.checkIn._id, { status })
      else await createCheckIn({ mealId: meal._id, status })
      setNotices((current) => ({ ...current, [meal._id]: { type: 'success', message: `Your ${status} response is saved.` } }))
      retry()
    } catch (requestError) {
      const code = requestError.response?.data?.error?.code
      setNotices((current) => ({ ...current, [meal._id]: { type: 'error', message: getStudentError(requestError) } }))
      if (['DUPLICATE_CHECKIN', 'CHECKIN_CUTOFF_PASSED', 'MEAL_NOT_AVAILABLE'].includes(code)) retry()
    } finally {
      setPendingMealId(null)
      setPendingStatus(null)
    }
  }

  const responseCount = meals?.filter((meal) => meal.checkIn).length || 0
  const eatCount = meals?.filter((meal) => meal.checkIn?.status === 'EAT').length || 0
  const noResponseCount = meals?.filter((meal) => !meal.checkIn).length || 0

  return (
    <>
      <div className="page-heading student-heading">
        <div><p className="eyebrow">Your campus dining</p><h1>Today’s meals</h1><p className="page-subtitle">Your menu and planned responses for {formatMealDate(today)}.</p></div>
        <span className="today-chip"><CalendarDays size={15} aria-hidden="true" />{formatMealDate(today, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      </div>

      {!loading && !error && meals && (
        <div className="student-stats" aria-label="Today’s meal summary">
          <article className="student-stat-card"><span className="student-stat-icon student-stat-icon--blue"><ClipboardList size={17} aria-hidden="true" /></span><div><strong>{meals.length}</strong><span>Meals scheduled</span></div></article>
          <article className="student-stat-card"><span className="student-stat-icon student-stat-icon--teal"><CheckCircle2 size={17} aria-hidden="true" /></span><div><strong>{eatCount}</strong><span>EAT responses today</span></div></article>
          <article className="student-stat-card"><span className="student-stat-icon student-stat-icon--gold"><UsersRound size={17} aria-hidden="true" /></span><div><strong>{noResponseCount}</strong><span>Awaiting your response</span></div></article>
          <span className="sr-only">{responseCount} of {meals.length} meals have a planned response.</span>
        </div>
      )}

      <section className="student-section" aria-labelledby="today-list-title">
        <div className="section-heading"><div><h2 id="today-list-title">Meal schedule</h2><p>Let your kitchen know if you plan to join.</p></div></div>
        {loading && <PageLoading label="Loading today’s meal schedule" />}
        {error && <PageError message={getStudentError(error)} onRetry={retry} />}
        {!loading && !error && meals?.length === 0 && <PageEmpty title="No meals on the schedule yet" message="There are no meals posted for today. Check back later for an updated menu." icon={CalendarDays} />}
        {!loading && !error && meals?.length > 0 && (
          <div className="student-meal-list">
            {meals.map((meal) => (
              <MealCard key={meal._id} meal={meal} checkIn={meal.checkIn} now={now} pending={pendingMealId === String(meal._id)} pendingStatus={pendingMealId === String(meal._id) ? pendingStatus : null} notice={notices[meal._id]} onRespond={respond} />
            ))}
          </div>
        )}
      </section>
      <p className="planned-response-note"><CheckCircle2 size={15} aria-hidden="true" /> EAT and SKIP are planned responses. They do not confirm actual attendance.</p>
    </>
  )
}
