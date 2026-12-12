import { useCallback, useMemo, useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { getMealFeedback } from '../../../api/feedback.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate } from '../../student/student.data.js'
import { kitchenErrorMessage } from '../../kitchen/kitchen.data.js'
import { loadAdminFeedbackMeals } from '../admin.data.js'
import { FeedbackInsightPanel } from '../../kitchen/components/FeedbackInsightPanel.jsx'

export function AdminFeedbackPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedMealId = searchParams.get('meal') || ''
  const [hostelId, setHostelId] = useState('')
  const mealsLoader = useCallback(() => loadAdminFeedbackMeals(), [])
  const { data, loading: mealsLoading, error: mealsError, retry: retryMeals } = useAsyncResource(mealsLoader)
  const feedbackLoader = useCallback(() => selectedMealId ? getMealFeedback(selectedMealId) : Promise.resolve(null), [selectedMealId])
  const { data: insight, loading, error, retry } = useAsyncResource(feedbackLoader)
  const meals = data?.meals
  const hostels = data?.hostels || []
  const filteredMeals = useMemo(() => (meals || []).filter((meal) => !hostelId || String(meal.hostelId) === hostelId), [meals, hostelId])
  const selectedMeal = filteredMeals.find((meal) => String(meal._id) === selectedMealId)

  return <>
    <div className="page-heading"><div><p className="eyebrow">Campus operations</p><h1>Feedback insights</h1><p className="page-subtitle">Inspect actual anonymized feedback across meals and active hostels.</p></div></div>
    <section className="student-section"><div className="section-heading"><div><h2>Select meal feedback</h2><p>The backend removes student identifiers from these feedback results.</p></div></div>
      {mealsLoading && <PageLoading label="Loading campus meals and hostels" />}{mealsError && <PageError message={kitchenErrorMessage(mealsError)} onRetry={retryMeals} />}
      {!mealsLoading && !mealsError && meals?.length === 0 && <PageEmpty title="No meals available" message="Feedback can be inspected here after meals exist." icon={MessageSquareText} />}
      {!mealsLoading && !mealsError && meals?.length > 0 && <div className="admin-feedback-filters"><label className="field-label">Hostel<select className="form-control" value={hostelId} onChange={(event) => { setHostelId(event.target.value); setSearchParams({}) }}><option value="">All hostels</option>{hostels.map((hostel) => <option key={hostel._id} value={hostel._id}>{hostel.name}</option>)}</select></label><label className="field-label">Meal<select className="form-control" value={selectedMealId} onChange={(event) => setSearchParams(event.target.value ? { meal: event.target.value } : {})}><option value="">Select a meal</option>{filteredMeals.map((meal) => <option key={meal._id} value={meal._id}>{formatMealDate(meal.date, { day: 'numeric', month: 'short', year: 'numeric' })} · {meal.mealType} · {meal.hostelName} · {meal.status}</option>)}</select></label></div>}
    </section>
    {selectedMealId && <section className="student-section"><div className="section-heading"><div><h2>{selectedMeal ? `${selectedMeal.mealType} · ${selectedMeal.hostelName}` : 'Meal feedback'}</h2><p>{selectedMeal ? formatMealDate(selectedMeal.date) : 'Meal information unavailable'}</p></div><button type="button" className="button button--quiet" onClick={retry}>Refresh</button></div>{loading && <PageLoading label="Loading meal ratings and comments" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}{!loading && !error && insight && <FeedbackInsightPanel insight={insight} />}</section>}
  </>
}
