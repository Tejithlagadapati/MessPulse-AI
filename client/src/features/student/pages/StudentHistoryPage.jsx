import { useCallback, useMemo, useState } from 'react'
import { CalendarClock, MessageSquareText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate, isHistoryMeal, localDateKey, loadHistoryData } from '../student.data.js'

function dateDaysAgo(days, todayKey) {
  const date = new Date(`${todayKey}T12:00:00`)
  date.setDate(date.getDate() - days)
  return localDateKey(date)
}

export function StudentHistoryPage() {
  const today = localDateKey()
  const loader = useCallback(() => loadHistoryData(), [])
  const { data, loading, error, retry } = useAsyncResource(loader)
  const [range, setRange] = useState('30')
  const records = useMemo(() => {
    if (!data) return []
    const floor = range === 'all' ? null : dateDaysAgo(Number(range), today)
    return data.filter((meal) => isHistoryMeal(meal, today) && (!floor || meal.date >= floor)).slice().sort((a, b) => `${b.date}-${b.mealType}`.localeCompare(`${a.date}-${a.mealType}`))
  }, [data, range, today])

  return (
    <>
      <div className="page-heading"><div><p className="eyebrow">Your dining activity</p><h1>Meal history</h1><p className="page-subtitle">Your past meal schedules and planned check-in responses.</p></div></div>
      <section className="student-section" aria-labelledby="history-title">
        <div className="section-heading section-heading--controls">
          <div><h2 id="history-title">Previous meals</h2><p>Responses show what you planned, not verified attendance.</p></div>
          <label className="range-control"><span>Show</span><select value={range} onChange={(event) => setRange(event.target.value)}><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All available</option></select></label>
        </div>
        {loading && <PageLoading label="Loading your meal history" />}
        {error && <PageError message="Your meal history could not be loaded. Check your connection and retry." onRetry={retry} />}
        {!loading && !error && records.length === 0 && <PageEmpty title="No previous meals in this range" message="Meals and responses will appear here after they have passed their check-in window." icon={CalendarClock} />}
        {!loading && !error && records.length > 0 && (
          <div className="history-list">
            {records.map((meal) => (
              <article className="history-row" key={meal._id}>
                <div className="history-date"><strong>{formatMealDate(meal.date, { day: 'numeric', month: 'short' })}</strong><span>{formatMealDate(meal.date, { weekday: 'short' })}</span></div>
                <div className="history-meal"><h3>{meal.mealType?.[0] + meal.mealType?.slice(1).toLowerCase()}</h3><p>{meal.dishes?.length ? meal.dishes.join(' · ') : 'Menu unavailable'}</p></div>
                <div className="history-response"><span className="meal-detail-label">Planned response</span>{meal.checkIn ? <span className={`response-pill response-pill--${meal.checkIn.status.toLowerCase()}`}>{meal.checkIn.status}</span> : <span className="no-response">No response</span>}</div>
                <div className="history-rating"><span className="meal-detail-label">Your rating</span>{meal.feedback ? <span className="history-rating-value">★ {meal.feedback.overallRating}/5</span> : meal.status === 'CLOSED' ? <Link to="/app/student/feedback" className="history-feedback-link"><MessageSquareText size={14} aria-hidden="true" /> Leave feedback</Link> : <span className="no-response">—</span>}</div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
