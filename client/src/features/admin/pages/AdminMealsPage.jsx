import { useCallback, useMemo, useState } from 'react'
import { CalendarRange, Plus, Utensils } from 'lucide-react'
import { createMeal, updateMeal } from '../../../api/meals.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate } from '../../student/student.data.js'
import { getMealStatusLabel, kitchenErrorMessage } from '../../kitchen/kitchen.data.js'
import { loadAdminMeals } from '../admin.data.js'
import { MealForm } from '../../kitchen/components/MealForm.jsx'

export function AdminMealsPage() {
  const [filters, setFilters] = useState({ from: '', to: '', hostelId: '', mealType: '', status: '' })
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const queryFilters = useMemo(() => ({ from: filters.from, to: filters.to, hostelId: filters.hostelId }), [filters.from, filters.to, filters.hostelId])
  const loader = useCallback(() => loadAdminMeals(queryFilters), [queryFilters])
  const { data, loading, error, retry } = useAsyncResource(loader)
  const filteredMeals = (data?.meals || []).filter((meal) => (!filters.mealType || meal.mealType === filters.mealType) && (!filters.status || meal.status === filters.status))
  const hostelNames = useMemo(() => new Map((data?.hostels || []).map((hostel) => [String(hostel._id), hostel.name])), [data])

  async function save(values, validationError) {
    if (validationError) { setSubmitError(validationError); return }
    setSubmitError(''); setSubmitting(true)
    try {
      if (editing) await updateMeal(editing._id, values)
      else await createMeal(values)
      setNotice(editing ? 'Meal changes saved.' : 'Meal created successfully.')
      setEditing(null); setCreating(false); retry()
    } catch (requestError) { setSubmitError(kitchenErrorMessage(requestError)) }
    finally { setSubmitting(false) }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Campus operations</p><h1>Meal management</h1><p className="page-subtitle">Browse and manage meals across active hostels.</p></div><button className="button button--primary" type="button" onClick={() => { setSubmitError(''); setNotice(''); setEditing(null); setCreating((current) => !current) }}><Plus size={15} /> New meal</button></div>
    {notice && <p className="feedback-page-success" role="status">{notice}</p>}
    {creating && !loading && data && <section className="student-section"><MealForm key="new-admin-meal" requireHostel hostels={data.hostels} submitting={submitting} error={submitError} onSubmit={save} onCancel={() => setCreating(false)} /></section>}
    {editing && <section className="student-section"><MealForm key={editing._id} meal={editing} requireHostel hostels={data?.hostels || []} submitting={submitting} error={submitError} onSubmit={save} onCancel={() => { setEditing(null); setSubmitError('') }} /></section>}
    <section className="student-section"><div className="section-heading section-heading--controls"><div><h2>Campus meal schedule</h2><p>Date and hostel filters use backend query parameters. Meal type and status filter the returned records.</p></div></div>
      <div className="admin-filter-grid"><label className="field-label">From<input className="form-control" type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label><label className="field-label">To<input className="form-control" type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label><label className="field-label">Hostel<select className="form-control" value={filters.hostelId} onChange={(event) => setFilters((current) => ({ ...current, hostelId: event.target.value }))}><option value="">All hostels</option>{data?.hostels.map((hostel) => <option key={hostel._id} value={hostel._id}>{hostel.name}</option>)}</select></label><label className="field-label">Meal type<select className="form-control" value={filters.mealType} onChange={(event) => setFilters((current) => ({ ...current, mealType: event.target.value }))}><option value="">All meal types</option><option value="BREAKFAST">Breakfast</option><option value="LUNCH">Lunch</option><option value="DINNER">Dinner</option></select></label><label className="field-label">Status<select className="form-control" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option>{['SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED'].map((status) => <option key={status} value={status}>{getMealStatusLabel(status)}</option>)}</select></label><button className="button button--quiet filter-reset" type="button" onClick={() => setFilters({ from: '', to: '', hostelId: '', mealType: '', status: '' })}><CalendarRange size={14} /> Clear filters</button></div>
      {loading && <PageLoading label="Loading campus meals" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
      {!loading && !error && filteredMeals.length === 0 && <PageEmpty title="No meals match these filters" message="Clear one or more filters, or create a meal for an active hostel." icon={Utensils} />}
      {!loading && !error && filteredMeals.length > 0 && <div className="admin-meal-list">{filteredMeals.map((meal) => <article className="admin-meal-row" key={meal._id}><div className="admin-meal-main"><div className="kitchen-meal-title"><h3>{meal.mealType?.[0]}{meal.mealType?.slice(1).toLowerCase()}</h3><span className={`status-pill meal-status meal-status--${meal.status?.toLowerCase()}`}>{getMealStatusLabel(meal.status)}</span></div><p>{formatMealDate(meal.date)} · {meal.dishes?.join(' · ') || 'Menu unavailable'}</p><small>{hostelNames.get(String(meal.hostelId)) || 'Hostel unavailable or inactive'} · Cutoff {meal.cutoffTime ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(meal.cutoffTime)) : 'unavailable'}</small></div><button className="button button--quiet" type="button" onClick={() => { setSubmitError(''); setNotice(''); setCreating(false); setEditing(meal) }}>Edit meal</button></article>)}</div>}
    </section>
  </>
}
