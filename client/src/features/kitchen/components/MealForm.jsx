import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { mealPayload, allowedMealTransitions } from '../kitchen.data.js'

const blankMeal = () => ({ date: '', mealType: 'BREAKFAST', dishes: '', cutoffTime: '', status: 'SCHEDULED' })
const dateInput = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function MealForm({ meal, hostels = [], requireHostel = false, submitting, error, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => meal ? { date: meal.date, mealType: meal.mealType, dishes: (meal.dishes || []).join('\n'), cutoffTime: dateInput(meal.cutoffTime), status: meal.status, hostelId: String(meal.hostelId || '') } : { ...blankMeal(), hostelId: '' })
  const transitions = meal ? allowedMealTransitions(meal.status) : []
  function set(name, value) { setValues((current) => ({ ...current, [name]: value })) }
  function submit(event) {
    event.preventDefault()
    try {
      if (requireHostel && !meal && !values.hostelId) throw new Error('Select a hostel for this meal.')
      onSubmit({ ...mealPayload(values), ...(requireHostel && !meal ? { hostelId: values.hostelId } : {}) })
    } catch (validationError) { onSubmit(null, validationError.message) }
  }

  return <form className="kitchen-form" onSubmit={submit} noValidate>
    <div className="kitchen-form-head"><div><p className="eyebrow">{meal ? 'Update service plan' : 'Schedule a service'}</p><h3>{meal ? 'Edit meal' : 'Create meal'}</h3></div></div>
    {error && <p className="form-alert" role="alert">{error}</p>}
    {requireHostel && !meal && <label className="field-label">Hostel<select className="form-control" value={values.hostelId} onChange={(event) => set('hostelId', event.target.value)} required><option value="">Select an active hostel</option>{hostels.map((hostel) => <option value={hostel._id} key={hostel._id}>{hostel.name}</option>)}</select></label>}
    {requireHostel && meal && <p className="record-meal-label">Hostel · {hostels.find((hostel) => String(hostel._id) === String(meal.hostelId))?.name || 'unavailable or inactive'} · Hostel assignment cannot be changed after meal creation.</p>}
    <div className="kitchen-form-grid"><label className="field-label">Date<input className="form-control" type="date" value={values.date} onChange={(event) => set('date', event.target.value)} required /></label><label className="field-label">Meal type<select className="form-control" value={values.mealType} onChange={(event) => set('mealType', event.target.value)}><option value="BREAKFAST">Breakfast</option><option value="LUNCH">Lunch</option><option value="DINNER">Dinner</option></select></label><label className="field-label">Check-in cutoff<input className="form-control" type="datetime-local" value={values.cutoffTime} onChange={(event) => set('cutoffTime', event.target.value)} required /></label>{meal && <label className="field-label">Status<select className="form-control" value={values.status} onChange={(event) => set('status', event.target.value)}><option value={meal.status}>{meal.status}</option>{transitions.map((status) => <option value={status} key={status}>{status}</option>)}</select></label>}</div>
    <label className="field-label">Menu <span className="field-help">One dish per line, up to 20 dishes.</span><textarea className="feedback-comment" rows={4} maxLength={2500} value={values.dishes} onChange={(event) => set('dishes', event.target.value)} placeholder={'Vegetable pulao\nDal tadka'} required /></label>
    <div className="feedback-editor-actions"><button className="button button--quiet" type="button" onClick={onCancel} disabled={submitting}>Cancel</button><button className="button button--primary" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle className="spin" size={15} /> Saving…</> : meal ? 'Save meal changes' : 'Create meal'}</button></div>
  </form>
}
