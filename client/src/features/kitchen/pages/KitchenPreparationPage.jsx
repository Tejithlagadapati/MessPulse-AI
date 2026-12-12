import { useCallback, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { listMeals } from '../../../api/meals.api.js'
import { getPreparationRecommendation } from '../../../api/preparation.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate } from '../../student/student.data.js'
import { kitchenErrorMessage } from '../kitchen.data.js'
import { RecommendationPanel } from '../components/RecommendationPanel.jsx'

export function KitchenPreparationPage() {
  const { mealId } = useParams()
  const navigate = useNavigate()
  const mealsLoader = useCallback(() => listMeals(), [])
  const { data: meals, loading: mealsLoading, error: mealsError, retry: retryMeals } = useAsyncResource(mealsLoader)
  const recommendationLoader = useCallback(() => mealId ? getPreparationRecommendation(mealId) : Promise.resolve(null), [mealId])
  const { data: recommendation, loading, error, retry } = useAsyncResource(recommendationLoader)
  const selectedMeal = useMemo(() => meals?.find((meal) => String(meal._id) === String(mealId)), [meals, mealId])

  return <>
    <div className="page-heading"><div><p className="eyebrow">Kitchen operations</p><h1>Preparation plan</h1><p className="page-subtitle">Deterministic quantities based on current EAT responses and comparable meal history.</p></div></div>
    <section className="student-section"><div className="section-heading"><div><h2>Select a meal</h2><p>Only meals available to your assigned hostel are returned.</p></div></div>
      {mealsLoading && <PageLoading label="Loading meals" />}{mealsError && <PageError message={kitchenErrorMessage(mealsError)} onRetry={retryMeals} />}
      {!mealsLoading && !mealsError && meals && meals.length === 0 && <PageEmpty title="No meals available" message="Create a meal before requesting a preparation plan." icon={ClipboardList} />}
      {!mealsLoading && !mealsError && meals?.length > 0 && <label className="field-label">Meal<select className="form-control" value={mealId || ''} onChange={(event) => navigate(event.target.value ? `/app/kitchen/preparation/${event.target.value}` : '/app/kitchen/preparation')}><option value="">Choose a meal</option>{meals.map((meal) => <option key={meal._id} value={meal._id}>{formatMealDate(meal.date, { day: 'numeric', month: 'short', year: 'numeric' })} · {meal.mealType} · {meal.status}</option>)}</select></label>}
    </section>
    {mealId && <section className="student-section"><div className="section-heading"><div><h2>{selectedMeal ? `${selectedMeal.mealType} · ${formatMealDate(selectedMeal.date)}` : 'Recommendation details'}</h2><p>Generated from the existing preparation recommendation API.</p></div><button className="button button--quiet" type="button" onClick={retry}>Refresh</button></div>
      {loading && <PageLoading label="Calculating the preparation recommendation" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}{!loading && !error && recommendation && <RecommendationPanel recommendation={recommendation} />}
    </section>}
  </>
}
