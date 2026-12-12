import { useState } from 'react'
import { LoaderCircle, X } from 'lucide-react'
import { createFeedback, updateFeedback } from '../../../api/feedback.api.js'
import { getStudentError } from '../student.data.js'
import { RatingInput } from './RatingInput.jsx'

export function FeedbackEditor({ meal, feedback, onCancel, onSaved, onRefresh }) {
  const [overallRating, setOverallRating] = useState(feedback?.overallRating || 0)
  const [comment, setComment] = useState(feedback?.comment || '')
  const initialDishRatings = Object.fromEntries((feedback?.dishRatings || []).map((entry) => [entry.dishName.toLowerCase(), entry.rating]))
  const [dishRatings, setDishRatings] = useState(initialDishRatings)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (overallRating < 1 || overallRating > 5) {
      setError('Choose an overall rating from 1 to 5.')
      return
    }
    const dishValues = (meal.dishes || []).filter((dishName) => dishRatings[dishName.toLowerCase()]).map((dishName) => ({ dishName, rating: dishRatings[dishName.toLowerCase()] }))
    setSubmitting(true)
    try {
      const values = { overallRating, comment, dishRatings: dishValues }
      const result = feedback
        ? await updateFeedback(feedback._id, values)
        : await createFeedback({ mealId: meal._id, ...values })
      onSaved(result)
    } catch (requestError) {
      const code = requestError.response?.data?.error?.code
      setError(getStudentError(requestError))
      if (['DUPLICATE_FEEDBACK', 'MEAL_NOT_SERVED', 'INVALID_DISH_RATING'].includes(code)) onRefresh()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="feedback-editor" onSubmit={submit}>
      <div className="feedback-editor-head"><div><p className="eyebrow">{feedback ? 'Update your feedback' : 'Your voice matters'}</p><h3>{meal.mealType?.[0] + meal.mealType?.slice(1).toLowerCase()} · {meal.date}</h3></div><button type="button" className="close-editor" aria-label="Close feedback form" onClick={onCancel} disabled={submitting}><X size={17} aria-hidden="true" /></button></div>
      {error && <div className="form-alert" role="alert">{error}</div>}
      <RatingInput label="Overall meal rating" value={overallRating} onChange={setOverallRating} disabled={submitting} />
      {meal.dishes?.length > 0 && <div className="dish-rating-list"><span className="rating-label">Rate individual dishes (optional)</span>{meal.dishes.map((dishName) => <div className="dish-rating-row" key={dishName}><span>{dishName}</span><RatingInput compact value={dishRatings[dishName.toLowerCase()] || 0} onChange={(rating) => setDishRatings((current) => ({ ...current, [dishName.toLowerCase()]: rating }))} disabled={submitting} /></div>)}</div>}
      <label className="field-label" htmlFor="meal-comment">Comment (optional)</label>
      <textarea id="meal-comment" className="feedback-comment" maxLength={1000} rows={3} placeholder="What did you enjoy? What could be better?" value={comment} onChange={(event) => setComment(event.target.value)} disabled={submitting} />
      <div className="feedback-editor-actions"><button type="button" className="button button--quiet" onClick={onCancel} disabled={submitting}>Cancel</button><button type="submit" className="button button--primary" disabled={submitting || overallRating < 1}>{submitting ? <><LoaderCircle className="spin" size={15} aria-hidden="true" /> Saving…</> : feedback ? 'Save changes' : 'Submit feedback'}</button></div>
    </form>
  )
}
