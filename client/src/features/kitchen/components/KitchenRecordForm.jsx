import { useState } from 'react'
import { LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { kitchenRecordPayload } from '../kitchen.data.js'
import { PageEmpty } from '../../../components/states/PageState.jsx'

const blankRecord = (meal) => ({ mealId: meal?._id || '', preparedQuantityKg: '', leftoverQuantityKg: '', shortageOccurred: false, shortageDetails: '', notes: '', dishes: (meal?.dishes || []).map((dishName) => ({ dishName, preparedQuantityKg: '', leftoverQuantityKg: '' })) })

export function KitchenRecordForm({ meals, records, record, submitting, error, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => record ? { mealId: String(record.mealId), preparedQuantityKg: String(record.preparedQuantityKg), leftoverQuantityKg: String(record.leftoverQuantityKg), shortageOccurred: record.shortageOccurred, shortageDetails: record.shortageDetails || '', notes: record.notes || '', dishes: (record.dishes || []).map((dish) => ({ dishName: dish.dishName, preparedQuantityKg: String(dish.preparedQuantityKg), leftoverQuantityKg: String(dish.leftoverQuantityKg) })) } : blankRecord(meals[0]))
  const selectedMeal = meals.find((meal) => String(meal._id) === String(values.mealId))
  function set(name, value) { setValues((current) => ({ ...current, [name]: value })) }
  function selectMeal(id) {
    const meal = meals.find((entry) => String(entry._id) === String(id))
    setValues((current) => ({ ...current, ...blankRecord(meal), mealId: id }))
  }
  function setDish(index, key, value) {
    setValues((current) => ({ ...current, dishes: current.dishes.map((dish, i) => i === index ? { ...dish, [key]: value } : dish) }))
  }
  function addDish() { setValues((current) => ({ ...current, dishes: [...current.dishes, { dishName: '', preparedQuantityKg: '', leftoverQuantityKg: '' }] })) }
  function removeDish(index) { setValues((current) => ({ ...current, dishes: current.dishes.filter((_, i) => i !== index) })) }
  function submit(event) {
    event.preventDefault()
    try { onSubmit({ mealId: values.mealId, ...kitchenRecordPayload(values) }) }
    catch (validationError) { onSubmit(null, validationError.message) }
  }
  const availableMeals = record ? meals : meals.filter((meal) => !records.some((entry) => String(entry.mealId) === String(meal._id)))
  if (!record && availableMeals.length === 0) return <PageEmpty title="No meals available for a new record" message="Create a meal first, or edit its existing kitchen record." />
  return <form className="kitchen-form" onSubmit={submit} noValidate>
    <div className="kitchen-form-head"><div><p className="eyebrow">{record ? 'Update service record' : 'Record service quantities'}</p><h3>{record ? 'Edit kitchen record' : 'New kitchen record'}</h3></div></div>
    {error && <p className="form-alert" role="alert">{error}</p>}
    {!record && <label className="field-label">Meal<select className="form-control" value={values.mealId} onChange={(event) => selectMeal(event.target.value)} required><option value="">Select a meal</option>{availableMeals.map((meal) => <option value={meal._id} key={meal._id}>{meal.date} · {meal.mealType} · {meal.dishes?.join(', ')}</option>)}</select></label>}
    {record && <p className="record-meal-label">{selectedMeal ? `${selectedMeal.date} · ${selectedMeal.mealType}` : 'Meal details unavailable'}</p>}
    <div className="kitchen-form-grid"><label className="field-label">Total prepared (kg)<input className="form-control" type="number" min="0" step="0.001" value={values.preparedQuantityKg} onChange={(event) => set('preparedQuantityKg', event.target.value)} required /></label><label className="field-label">Total leftover (kg)<input className="form-control" type="number" min="0" step="0.001" value={values.leftoverQuantityKg} onChange={(event) => set('leftoverQuantityKg', event.target.value)} required /></label></div>
    <div className="dish-record-list"><div className="dish-record-heading"><div><strong>Dish quantities</strong><small>Optional, only enter quantities you recorded.</small></div><button className="button button--quiet" type="button" onClick={addDish}><Plus size={14} /> Add dish</button></div>{values.dishes.map((dish, index) => <div className="dish-record-row" key={`${dish.dishName}-${index}`}><label className="field-label">Dish name<input className="form-control" value={dish.dishName} onChange={(event) => setDish(index, 'dishName', event.target.value)} /></label><label className="field-label">Prepared kg<input className="form-control" type="number" min="0" step="0.001" value={dish.preparedQuantityKg} onChange={(event) => setDish(index, 'preparedQuantityKg', event.target.value)} /></label><label className="field-label">Leftover kg<input className="form-control" type="number" min="0" step="0.001" value={dish.leftoverQuantityKg} onChange={(event) => setDish(index, 'leftoverQuantityKg', event.target.value)} /></label><button className="icon-button" type="button" aria-label={`Remove ${dish.dishName || 'dish'} quantity`} onClick={() => removeDish(index)}><Trash2 size={15} /></button></div>)}</div>
    <label className="checkbox-line"><input type="checkbox" checked={values.shortageOccurred} onChange={(event) => set('shortageOccurred', event.target.checked)} /> A shortage occurred</label>
    {values.shortageOccurred && <label className="field-label">Shortage details<textarea className="feedback-comment" rows={2} maxLength={1000} value={values.shortageDetails} onChange={(event) => set('shortageDetails', event.target.value)} /></label>}
    <label className="field-label">Notes (optional)<textarea className="feedback-comment" rows={2} maxLength={2000} value={values.notes} onChange={(event) => set('notes', event.target.value)} /></label>
    <p className="record-estimate-note">Estimated served quantity is prepared minus leftover. Leftovers are reported as an estimated waste amount; they are not confirmed as discarded.</p>
    <div className="feedback-editor-actions"><button className="button button--quiet" type="button" onClick={onCancel} disabled={submitting}>Cancel</button><button className="button button--primary" type="submit" disabled={submitting || (!record && availableMeals.length === 0)}>{submitting ? <><LoaderCircle className="spin" size={15} /> Saving…</> : record ? 'Save record' : 'Create record'}</button></div>
  </form>
}
