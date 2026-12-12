import { useCallback, useState } from 'react'
import { CalendarDays, Plus, Utensils } from 'lucide-react'
import { createMeal, listMeals, updateMeal } from '../../../api/meals.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate } from '../../student/student.data.js'
import { getMealStatusLabel, kitchenErrorMessage } from '../kitchen.data.js'
import { MealForm } from '../components/MealForm.jsx'

export function KitchenMealsPage() {
  const [date, setDate] = useState('')
  const [editing, setEditing] = useState(null)
  const [showCreate, setShowCreate] = useState(false)
  const [notice, setNotice] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const loader = useCallback(() => listMeals(date ? { date } : {}), [date])
  const { data: meals, loading, error, retry } = useAsyncResource(loader)

  async function save(values, validationError) {
    if (validationError) { setSubmitError(validationError); return }
    setSubmitError('')
    setSubmitting(true)
    try {
      if (editing) await updateMeal(editing._id, values)
      else await createMeal(values)
      setNotice(editing ? 'Meal changes saved.' : 'Meal created successfully.')
      setEditing(null)
      setShowCreate(false)
      retry()
    } catch (requestError) { setSubmitError(kitchenErrorMessage(requestError)) }
    finally { setSubmitting(false) }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Kitchen operations</p><h1>Meal management</h1><p className="page-subtitle">Plan and update meals for your assigned hostel.</p></div><button className="button button--primary" type="button" onClick={() => { setSubmitError(''); setNotice(''); setEditing(null); setShowCreate((visible) => !visible) }}><Plus size={15} aria-hidden="true" /> New meal</button></div>
    {notice && <p className="feedback-page-success" role="status">{notice}</p>}
    {showCreate && <section className="student-section"><MealForm key="create" submitting={submitting} error={submitError} onSubmit={save} onCancel={() => setShowCreate(false)} /></section>}
    {editing && <section className="student-section"><MealForm key={editing._id} meal={editing} submitting={submitting} error={submitError} onSubmit={save} onCancel={() => { setEditing(null); setSubmitError('') }} /></section>}
    <section className="student-section"><div className="section-heading section-heading--controls"><div><h2>Scheduled meals</h2><p>Meal status transitions follow the server’s lifecycle rules.</p></div><label className="range-control"><span>Filter date</span><input className="form-control kitchen-date-filter" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label></div>
      {loading && <PageLoading label="Loading meals for your hostel" />}
      {error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
      {!loading && !error && meals?.length === 0 && <PageEmpty title="No meals found" message={date ? 'There are no meals for the selected date.' : 'Create a meal to publish your hostel’s service plan.'} icon={CalendarDays} />}
      {!loading && !error && meals?.length > 0 && <div className="kitchen-meal-list">{meals.map((meal) => <article className="kitchen-meal-row" key={meal._id}><span className={`student-meal-icon student-meal-icon--${meal.mealType?.toLowerCase()}`}><Utensils size={18} aria-hidden="true" /></span><div className="kitchen-meal-info"><div className="kitchen-meal-title"><h3>{meal.mealType?.[0]}{meal.mealType?.slice(1).toLowerCase()}</h3><span className={`status-pill meal-status meal-status--${meal.status?.toLowerCase()}`}>{getMealStatusLabel(meal.status)}</span></div><p>{formatMealDate(meal.date)} · {meal.dishes?.join(' · ') || 'Menu unavailable'}</p><small>Check-in cutoff · {meal.cutoffTime ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(meal.cutoffTime)) : 'Unavailable'}</small></div><button className="button button--quiet" type="button" onClick={() => { setSubmitError(''); setNotice(''); setShowCreate(false); setEditing(meal) }}>Edit meal</button></article>)}</div>}
    </section>
  </>
}
