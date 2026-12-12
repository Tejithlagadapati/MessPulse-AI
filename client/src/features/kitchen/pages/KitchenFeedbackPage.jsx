import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MessageSquareText } from 'lucide-react'
import { listMeals } from '../../../api/meals.api.js'
import { getMealFeedback } from '../../../api/feedback.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate } from '../../student/student.data.js'
import { kitchenErrorMessage } from '../kitchen.data.js'
import { FeedbackInsightPanel } from '../components/FeedbackInsightPanel.jsx'

export function KitchenFeedbackPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const mealId = searchParams.get('meal') || ''
  const mealsLoader = useCallback(() => listMeals(), [])
  const { data: meals, loading: mealsLoading, error: mealsError, retry: retryMeals } = useAsyncResource(mealsLoader)
  const feedbackLoader = useCallback(() => mealId ? getMealFeedback(mealId) : Promise.resolve(null), [mealId])
  const { data: insight, loading, error, retry } = useAsyncResource(feedbackLoader)
  const meal = useMemo(() => meals?.find((entry) => String(entry._id) === mealId), [meals, mealId])

  return <>
    <div className="page-heading"><div><p className="eyebrow">Kitchen operations</p><h1>Feedback insights</h1><p className="page-subtitle">Review the actual ratings and comments students submitted for a meal.</p></div></div>
    <section className="student-section"><div className="section-heading"><div><h2>Choose a meal</h2><p>Feedback is anonymous in this view and scoped by the backend to your hostel.</p></div></div>
      {mealsLoading && <PageLoading label="Loading hostel meals" />}{mealsError && <PageError message={kitchenErrorMessage(mealsError)} onRetry={retryMeals} />}
      {!mealsLoading && !mealsError && meals?.length === 0 && <PageEmpty title="No meals to review" message="Feedback insights will be available after students submit feedback for a meal." icon={MessageSquareText} />}
      {!mealsLoading && !mealsError && meals?.length > 0 && <label className="field-label">Meal<select className="form-control" value={mealId} onChange={(event) => setSearchParams(event.target.value ? { meal: event.target.value } : {})}><option value="">Select meal feedback</option>{meals.map((entry) => <option value={entry._id} key={entry._id}>{entry.date} · {entry.mealType} · {entry.status}</option>)}</select></label>}
    </section>
    {mealId && <section className="student-section"><div className="section-heading"><div><h2>{meal ? `${meal.mealType} · ${formatMealDate(meal.date)}` : 'Meal feedback'}</h2><p>Summary values and comments are returned by the feedback API.</p></div><button type="button" className="button button--quiet" onClick={retry}>Refresh</button></div>
      {loading && <PageLoading label="Loading meal feedback" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
      {!loading && !error && insight && <FeedbackInsightPanel insight={insight} />}
    </section>}
  </>
}
