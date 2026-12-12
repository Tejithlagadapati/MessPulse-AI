import { useCallback, useMemo, useState } from 'react'
import { MessageSquareHeart, Star } from 'lucide-react'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate, getFeedbackEligibleMeals, getStudentError, loadFeedbackData } from '../student.data.js'
import { FeedbackEditor } from '../components/FeedbackEditor.jsx'

export function StudentFeedbackPage() {
  const loader = useCallback(() => loadFeedbackData(), [])
  const { data, loading, error, retry } = useAsyncResource(loader)
  const [selected, setSelected] = useState(null)
  const [notice, setNotice] = useState('')

  const mealsById = useMemo(() => new Map((data?.meals || []).map((meal) => [String(meal._id), meal])), [data])
  const eligibleMeals = useMemo(() => data ? getFeedbackEligibleMeals(data.meals, data.feedback).slice().sort((a, b) => `${b.date}-${b.mealType}`.localeCompare(`${a.date}-${a.mealType}`)) : [], [data])

  function savedFeedback(feedback) {
    setSelected(null)
    setNotice(feedback ? 'Your feedback has been saved.' : 'Your feedback has been saved.')
    retry()
  }

  return (
    <>
      <div className="page-heading"><div><p className="eyebrow">Your voice matters</p><h1>Meal feedback</h1><p className="page-subtitle">Rate meals that have been served and update your previous feedback.</p></div></div>
      {notice && <p className="feedback-page-success" role="status"><Star size={15} fill="currentColor" aria-hidden="true" />{notice}</p>}
      {loading && <PageLoading label="Loading your meals and feedback" />}
      {error && <PageError message={getStudentError(error)} onRetry={retry} />}
      {!loading && !error && data && (
        <>
          <section className="student-section" aria-labelledby="eligible-title">
            <div className="section-heading"><div><h2 id="eligible-title">Ready for your feedback</h2><p>Feedback opens after the meal is marked served.</p></div><span className="count-pill">{eligibleMeals.length} pending</span></div>
            {eligibleMeals.length === 0 ? <PageEmpty title="You’re all caught up" message="When a meal is marked served, you can rate it here." icon={MessageSquareHeart} /> : (
              <div className="feedback-meal-list">
                {eligibleMeals.map((meal) => (
                  <article className="feedback-meal-card" key={meal._id}>
                    <div className="student-meal-icon student-meal-icon--meal"><MessageSquareHeart size={20} aria-hidden="true" /></div>
                    <div className="feedback-meal-copy"><h3>{meal.mealType?.[0] + meal.mealType?.slice(1).toLowerCase()} <span>· {formatMealDate(meal.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span></h3><p>{meal.dishes?.length ? meal.dishes.join(' · ') : 'Menu unavailable'}</p></div>
                    <button className="button button--primary" type="button" onClick={() => { setNotice(''); setSelected({ meal, feedback: null }) }}>Rate meal</button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {selected && <section className="student-section editor-section" aria-label="Feedback form"><FeedbackEditor key={`${selected.meal._id}-${selected.feedback?._id || 'new'}`} meal={selected.meal} feedback={selected.feedback} onCancel={() => setSelected(null)} onSaved={savedFeedback} onRefresh={retry} /></section>}

          <section className="student-section" aria-labelledby="submitted-feedback-title">
            <div className="section-heading"><div><h2 id="submitted-feedback-title">Your recent feedback</h2><p>Only you can see your submitted comments here.</p></div></div>
            {data.feedback.length === 0 ? <PageEmpty title="No feedback submitted yet" message="Your submitted ratings and comments will appear here." icon={Star} /> : (
              <div className="submitted-feedback-list">
                {data.feedback.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((feedback) => {
                  const meal = mealsById.get(String(feedback.mealId))
                  const editable = meal?.status === 'CLOSED'
                  return (
                    <article className="submitted-feedback-card" key={feedback._id}>
                      <div className="submitted-feedback-top"><div><div className="stars-display" aria-label={`${feedback.overallRating} out of 5 stars`}>{'★'.repeat(feedback.overallRating)}<span>{'★'.repeat(5 - feedback.overallRating)}</span></div><h3>{meal ? `${meal.mealType?.[0] + meal.mealType?.slice(1).toLowerCase()} · ${formatMealDate(meal.date, { weekday: 'short', day: 'numeric', month: 'short' })}` : 'Meal details unavailable'}</h3></div><button type="button" className="button button--quiet" onClick={() => meal && setSelected({ meal, feedback })} disabled={!editable}>Edit feedback</button></div>
                      {feedback.comment && <p className="submitted-comment">“{feedback.comment}”</p>}
                      {feedback.dishRatings?.length > 0 && <p className="dish-feedback-summary">{feedback.dishRatings.map((rating) => `${rating.dishName}: ${rating.rating}/5`).join(' · ')}</p>}
                      {!editable && <p className="edit-unavailable">This meal is no longer available for editing.</p>}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
